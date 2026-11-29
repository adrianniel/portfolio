import { useSyncExternalStore } from 'react'
import { realtime, rest, rpc } from './supabase'

/*
 * The pinboard's data: every note, kept live with Supabase Realtime.
 *  - Notes load once over REST, then INSERT/UPDATE/DELETE stream in.
 *  - While someone drags a note, its position is broadcast so everyone sees
 *    it move; the final spot is saved when they let go.
 *  - Posting returns a token that proves "this note is mine"; it is kept in
 *    this browser only (localStorage), never shown, never sent to others.
 *  - Admin mode keeps the admin code in this tab's memory (and sessionStorage,
 *    so a reload keeps it); the database checks it on every admin action.
 */

export type NoteColor = 'paper' | 'butter' | 'kraft' | 'ink'
export const NOTE_COLORS: NoteColor[] = ['paper', 'butter', 'kraft', 'ink']

export type Note = {
  id: string
  name: string
  message: string
  x: number
  y: number
  color: NoteColor
  tilt: number
  created_at: string
}

type State = {
  notes: Note[]
  status: 'idle' | 'loading' | 'ready' | 'error'
  /** Ids of notes this browser posted (it holds their tokens). */
  mine: Set<string>
  admin: boolean
}

const TOKENS_KEY = 'pinboard-tokens'
const ADMIN_KEY = 'pinboard-admin'
const COLUMNS = 'id,name,message,x,y,color,tilt,created_at'

let state: State = { notes: [], status: 'idle', mine: new Set(), admin: false }
const listeners = new Set<() => void>()
const set = (next: Partial<State>) => {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}

// --- tokens and admin code, kept in this browser -------------------------------------

function readTokens(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(TOKENS_KEY) || '{}')
  } catch {
    return {}
  }
}
let tokens = typeof window === 'undefined' ? {} : readTokens()
function saveTokens() {
  try {
    localStorage.setItem(TOKENS_KEY, JSON.stringify(tokens))
  } catch {
    /* storage blocked: the note is still yours for this visit */
  }
}

let adminCode: string | null = null
if (typeof window !== 'undefined') {
  try {
    adminCode = sessionStorage.getItem(ADMIN_KEY)
  } catch {
    adminCode = null
  }
}

// --- live connection -----------------------------------------------------------------

type Listener = { onNew?: (note: Note) => void }
const live = new Set<Listener>()
let send: ((event: string, payload: Record<string, unknown>) => void) | null = null

function upsert(note: Note) {
  const i = state.notes.findIndex((n) => n.id === note.id)
  const notes = [...state.notes]
  if (i >= 0) notes[i] = { ...notes[i], ...note }
  else notes.push(note)
  set({ notes })
}

function remove(id: string) {
  if (!state.notes.some((n) => n.id === id)) return
  set({ notes: state.notes.filter((n) => n.id !== id) })
}

let started = false
async function start() {
  if (started) return
  started = true
  set({
    status: 'loading',
    admin: adminCode !== null,
    mine: new Set(Object.keys(tokens)),
  })
  try {
    const client = await realtime()
    const channel = client.channel('portfolio:board', { config: { broadcast: { self: false } } })
    channel
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notes' }, (p) => {
        const note = p.new as Note
        const known = state.notes.some((n) => n.id === note.id)
        upsert(note)
        if (!known) live.forEach((l) => l.onNew?.(note))
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'notes' }, (p) => upsert(p.new as Note))
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'notes' }, (p) => remove((p.old as { id: string }).id))
      .on('broadcast', { event: 'move' }, ({ payload }) => {
        const { id, x, y } = payload as { id: string; x: number; y: number }
        const note = state.notes.find((n) => n.id === id)
        if (note && Number.isFinite(x) && Number.isFinite(y)) upsert({ ...note, x, y })
      })
      .subscribe()
    send = (event, payload) => void channel.send({ type: 'broadcast', event, payload })

    const notes = await rest<Note[]>(`notes?select=${COLUMNS}&order=created_at.asc`)
    // Forget tokens for notes that no longer exist.
    const ids = new Set(notes.map((n) => n.id))
    for (const id of Object.keys(tokens)) if (!ids.has(id)) delete tokens[id]
    saveTokens()
    set({ notes, status: 'ready', mine: new Set(Object.keys(tokens)) })
  } catch {
    started = false
    set({ status: 'error' })
  }
}

// --- actions -------------------------------------------------------------------------

/** Checks a code typed into the name field; true switches on admin mode. */
export async function tryAdmin(code: string): Promise<boolean> {
  const ok = await rpc<boolean>('board_admin_check', { p_code: code })
  if (ok) {
    adminCode = code
    try {
      sessionStorage.setItem(ADMIN_KEY, code)
    } catch {
      /* memory only */
    }
    set({ admin: true })
  }
  return ok
}

export function leaveAdmin() {
  adminCode = null
  try {
    sessionStorage.removeItem(ADMIN_KEY)
  } catch {
    /* nothing stored */
  }
  set({ admin: false })
}

export async function postNote(input: Omit<Note, 'id' | 'created_at'>): Promise<Note> {
  const { id, token } = await rpc<{ id: string; token: string }>('board_post', {
    p_name: input.name,
    p_message: input.message,
    p_x: input.x,
    p_y: input.y,
    p_color: input.color,
    p_tilt: input.tilt,
  })
  tokens[id] = token
  saveTokens()
  const note: Note = { ...input, name: input.name.trim(), message: input.message.trim(), id, created_at: new Date().toISOString() }
  set({ mine: new Set([...state.mine, id]) })
  upsert(note)
  return note
}

export const canChange = (id: string) => state.admin || state.mine.has(id)

/** While dragging: show everyone where the note is (not saved yet). */
export function nudgeNote(id: string, x: number, y: number) {
  const note = state.notes.find((n) => n.id === id)
  if (!note) return
  upsert({ ...note, x, y })
  send?.('move', { id, x: Math.round(x), y: Math.round(y) })
}

/** On drop: save the new spot. */
export async function moveNote(id: string, x: number, y: number, from: { x: number; y: number }) {
  try {
    await rpc('board_move', { p_id: id, p_x: x, p_y: y, p_token: tokens[id] ?? null, p_admin_code: adminCode })
  } catch (e) {
    // Put it back where it was.
    const note = state.notes.find((n) => n.id === id)
    if (note) upsert({ ...note, ...from })
    send?.('move', { id, ...from })
    throw e
  }
}

export async function deleteNote(id: string) {
  await rpc('board_delete', { p_id: id, p_token: tokens[id] ?? null, p_admin_code: adminCode })
  delete tokens[id]
  saveTokens()
  remove(id)
}

// --- React -----------------------------------------------------------------------------

function subscribe(listener: () => void) {
  listeners.add(listener)
  void start()
  return () => listeners.delete(listener)
}

const SERVER: State = { notes: [], status: 'idle', mine: new Set(), admin: false }

/** The board's state; connects on first use. */
export function useBoard(): State {
  return useSyncExternalStore(subscribe, () => state, () => SERVER)
}

/** Hears about notes other people post while the board is open. */
export function onNewNote(fn: (note: Note) => void) {
  const l: Listener = { onNew: fn }
  live.add(l)
  return () => {
    live.delete(l)
  }
}
