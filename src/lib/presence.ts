import { useEffect, useSyncExternalStore } from 'react'
import type { Section } from './router'
import { realtime } from './supabase'

/*
 * Live presence: who else has the portfolio open right now, which section
 * they are on, and whether they are writing a note on the pinboard. Runs on
 * Supabase Realtime Presence; nothing is stored. Each open tab is a random id
 * that disappears when the tab closes or goes to the background.
 */
const CHANNEL = 'portfolio:presence'

export type Visitor = {
  id: string
  section: Section
  self: boolean
  /** The name of someone writing a pinboard note right now. */
  typing?: string
}

type Meta = { section: Section; typing?: string }

let visitors: Visitor[] | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

let meta: Meta = { section: 'home' }
let started = false
let track: ((meta: Meta) => void) | null = null

const me =
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2)

async function connect() {
  const client = await realtime()
  const channel = client.channel(CHANNEL, { config: { presence: { key: me, enabled: true } } })

  channel.on('presence', { event: 'sync' }, () => {
    const state = channel.presenceState<Meta>()
    visitors = Object.entries(state).map(([id, metas]) => {
      const m = metas[metas.length - 1]
      return { id, section: m?.section ?? 'home', typing: m?.typing, self: id === me }
    })
    emit()
  })

  let joined = false
  track = (next) => {
    if (joined && !document.hidden) void channel.track(next)
  }

  channel.subscribe((status) => {
    if (status !== 'SUBSCRIBED') return
    joined = true
    track?.(meta)
  })

  // Only count people who are actually looking: a tab in the background leaves.
  document.addEventListener('visibilitychange', () => {
    if (!joined) return
    if (document.hidden) void channel.untrack()
    else void channel.track(meta)
  })
}

function start() {
  if (started || typeof window === 'undefined') return
  started = true
  // Wait until the page is idle, so presence never slows the first paint.
  const go = () => void connect().catch(() => undefined)
  if ('requestIdleCallback' in window) window.requestIdleCallback(go, { timeout: 3000 })
  else setTimeout(go, 1500)
}

function update(next: Partial<Meta>) {
  meta = { ...meta, ...next }
  track?.(meta)
}

/** Tells everyone else which section this visitor is on. Call once, high up. */
export function usePresenceReporter(current: Section) {
  useEffect(() => {
    start()
    update({ section: current, typing: current === 'board' ? meta.typing : undefined })
  }, [current])
}

/** Shows others that this visitor is writing a note (pass null when done). */
export function setTyping(name: string | null) {
  if ((meta.typing ?? null) === name) return
  update({ typing: name ?? undefined })
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Everyone here right now (including you), or null until connected. */
export function useVisitors(): Visitor[] | null {
  return useSyncExternalStore(
    subscribe,
    () => visitors,
    () => null,
  )
}
