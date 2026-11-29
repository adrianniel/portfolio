import type { RealtimeClient } from '@supabase/realtime-js'

/*
 * The site's one Supabase project: live presence and the pinboard. The
 * publishable key is meant to ship in client code; everything it can do is
 * limited by row-level security and the board_* functions in the database.
 * No SDK beyond realtime-js: REST calls are plain fetch.
 */
export const SUPABASE_URL = 'https://anwkbnpsutetbkpcbffl.supabase.co'
export const SUPABASE_KEY = 'sb_publishable_aLGZ8b77TLrgcFyBse-SZw_mxZTqIDj'

const headers = { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }

/** A readable error from a PostgREST response. */
async function failure(res: Response) {
  try {
    const body = await res.json()
    return new Error(body.message || `Request failed (${res.status})`)
  } catch {
    return new Error(`Request failed (${res.status})`)
  }
}

/** GET a table through PostgREST, e.g. rest('notes?select=*'). */
export async function rest<T>(path: string): Promise<T> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers })
  if (!res.ok) throw await failure(res)
  return res.json()
}

/** Calls a database function. */
export async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: 'POST', headers, body: JSON.stringify(args) })
  if (!res.ok) throw await failure(res)
  return res.json()
}

let client: Promise<RealtimeClient> | null = null

/** One shared realtime connection, loaded only when something needs it. */
export function realtime(): Promise<RealtimeClient> {
  client ??= import('@supabase/realtime-js').then(
    ({ RealtimeClient }) =>
      new RealtimeClient(`${SUPABASE_URL.replace('https', 'wss')}/realtime/v1`, {
        params: { apikey: SUPABASE_KEY, eventsPerSecond: 10 },
      }),
  )
  return client
}
