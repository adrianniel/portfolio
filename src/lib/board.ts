import { useSyncExternalStore } from 'react'
import { realtime, rest, rpc } from './supabase'

/*
 * The pinboard's data: every message (a sticky note), kept live with Supabase Realtime.
 *  - Notes load once over REST, then INSERT/UPDATE/DELETE stream in.
 *  - While someone drags a note, its position is broadcast so everyone sees
 *    it move; the final spot is saved when they let go.
 *  - Posting returns a token that proves "this note is mine"; it is kept in
 *    this browser only (localStorage), never shown, never sent to others.
 *  - A name check runs when a visitor submits their name; the database
 *    decides what it means, and the result stays in this tab only.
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
  /** May change any note (set quietly by the name check). */
  any: boolean
}

const TOKENS_KEY = 'pinboard-tokens'
const KEY_KEY = 'pb-k'
const COLUMNS = 'id,name,message,x,y,color,tilt,created_at'

let state: State = { notes: [], status: 'idle', mine: new Set(), any: false }
const listeners = new Set<() => void>()
const set = (next: Partial<State>) => {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}

// --- tokens and the name check, kept in this browser --------------------------------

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

let key: string | null = null
if (typeof window !== 'undefined') {
  try {
    key = sessionStorage.getItem(KEY_KEY)
  } catch {
    key = null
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

// The messages over REST. Fetched early when someone points at a Pinboard
// link; used by start() if still fresh (realtime covers changes after that).
let early: { at: number; notes: Promise<Note[]> } | null = null
const fetchNotes = () => rest<Note[]>(`notes?select=${COLUMNS}&order=created_at.asc`)
export function prefetchNotes() {
  if (started || (early && performance.now() - early.at < 15000)) return
  const notes = fetchNotes()
  notes.catch(() => (early = null))
  early = { at: performance.now(), notes }
}

let started = false
async function start() {
  if (started) return
  started = true
  set({
    status: 'loading',
    any: key !== null,
    mine: new Set(Object.keys(tokens)),
  })
  // The messages and the live connection load side by side.
  const fresh = early && performance.now() - early.at < 15000 ? early.notes : fetchNotes()
  early = null
  fresh.catch(() => undefined) // handled below; this only stops an early "unhandled" warning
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

    const loaded = await fresh
    // Keep anything the live connection already brought in.
    const known = new Set(loaded.map((n) => n.id))
    const notes = [...loaded, ...state.notes.filter((n) => !known.has(n.id))]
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

/**
 * Runs when a visitor submits their name. Returns true when the name was
 * consumed by the check (it toggles extra permissions for this tab, quietly)
 * and should not be used as a name.
 */
export async function checkName(name: string): Promise<boolean> {
  const hit = await rpc<boolean>('board_hello', { p_name: name })
  if (!hit) return false
  const on = key === null
  key = on ? name : null
  try {
    if (on) sessionStorage.setItem(KEY_KEY, name)
    else sessionStorage.removeItem(KEY_KEY)
  } catch {
    /* memory only */
  }
  set({ any: on })
  return true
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

export const canChange = (id: string) => state.any || state.mine.has(id)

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
    await rpc('board_shift', { p_id: id, p_x: x, p_y: y, p_token: tokens[id] ?? null, p_key: key })
  } catch (e) {
    // Put it back where it was.
    const note = state.notes.find((n) => n.id === id)
    if (note) upsert({ ...note, ...from })
    send?.('move', { id, ...from })
    throw e
  }
}

export async function deleteNote(id: string) {
  await rpc('board_unpin', { p_id: id, p_token: tokens[id] ?? null, p_key: key })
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

const SERVER: State = { notes: [], status: 'idle', mine: new Set(), any: false }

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
