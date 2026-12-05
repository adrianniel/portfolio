/*
 * GET /api/typing: Niel's typing speed from his public Monkeytype profile
 * (best time-mode results in English, and how much he has typed). Cached on
 * Vercel's CDN for an hour, like the GitHub graph.
 */

const USER = 'adrianniel'

type Result = { wpm: number; acc: number; language?: string; timestamp?: number; punctuation?: boolean; numbers?: boolean }
export type Typing = {
  user: string
  url: string
  best: { seconds: number; wpm: number; acc: number; date: string | null }[]
  testsCompleted: number
  secondsTyping: number
}

/** Keeps only what the page shows (never the account id). Exported for the dev server. */
export function shape(data: {
  personalBests?: { time?: Record<string, Result[]> }
  typingStats?: { completedTests?: number; timeTyping?: number }
}): Typing {
  const time = data.personalBests?.time ?? {}
  const best = Object.entries(time)
    .map(([seconds, results]) => {
      // Plain English (no punctuation or numbers), best first.
      const plain = results.filter((r) => (r.language ?? 'english') === 'english' && !r.punctuation && !r.numbers)
      const top = [...(plain.length ? plain : results)].sort((a, b) => b.wpm - a.wpm)[0]
      if (!top) return null
      return {
        seconds: Number(seconds),
        wpm: Math.round(top.wpm),
        acc: Math.round(top.acc),
        date: top.timestamp ? new Date(top.timestamp).toISOString().slice(0, 10) : null,
      }
    })
    .filter((b): b is NonNullable<typeof b> => b !== null)
    .sort((a, b) => a.seconds - b.seconds)
  return {
    user: USER,
    url: `https://monkeytype.com/profile/${USER}`,
    best,
    testsCompleted: data.typingStats?.completedTests ?? 0,
    secondsTyping: Math.round(data.typingStats?.timeTyping ?? 0),
  }
}

export async function GET() {
  try {
    const res = await fetch(`https://api.monkeytype.com/users/${USER}/profile`, {
      headers: { 'User-Agent': 'portfolio-typing', Accept: 'application/json' },
    })
    if (!res.ok) throw new Error(`Monkeytype answered ${res.status}`)
    const body = (await res.json()) as { data?: Parameters<typeof shape>[0] }
    const data = shape(body.data ?? {})
    if (!data.best.length) throw new Error('No results on the profile')
    return Response.json(data, {
      headers: { 'Cache-Control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400' },
    })
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : 'Could not read Monkeytype' },
      { status: 502, headers: { 'Cache-Control': 'public, s-maxage=300' } },
    )
  }
}
