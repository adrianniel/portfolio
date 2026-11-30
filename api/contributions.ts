/*
 * GET /api/contributions: Niel's GitHub contribution calendar for the last
 * year, as JSON, read from GitHub's own public calendar page (no token
 * needed). Cached on Vercel's CDN for an hour, so the graph stays in sync
 * without GitHub being asked on every visit.
 */

const USER = 'adrianniel'

export type Day = { date: string; count: number; level: 0 | 1 | 2 | 3 | 4 }
export type Contributions = { user: string; total: number; days: Day[] }

/** Pulls the days out of the calendar HTML. Exported for the dev server. */
export function parse(html: string): Contributions {
  const tips = new Map<string, string>()
  for (const m of html.matchAll(/<tool-tip\b[^>]*\bfor="(contribution-day-component-[\d-]+)"[^>]*>([^<]*)<\/tool-tip>/g))
    tips.set(m[1], m[2])

  const days: Day[] = []
  for (const m of html.matchAll(/<td\b[^>]*>/g)) {
    const tag = m[0]
    const date = tag.match(/data-date="(\d{4}-\d{2}-\d{2})"/)?.[1]
    const id = tag.match(/id="(contribution-day-component-[\d-]+)"/)?.[1]
    const level = Number(tag.match(/data-level="([0-4])"/)?.[1] ?? NaN)
    if (!date || !id || Number.isNaN(level)) continue
    // "3 contributions on March 4th." / "No contributions on March 4th."
    const count = Number((tips.get(id) ?? '').match(/^([\d,]+) contribution/)?.[1]?.replace(/,/g, '') ?? 0)
    days.push({ date, count, level: level as Day['level'] })
  }
  days.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
  const total = days.reduce((sum, d) => sum + d.count, 0)
  return { user: USER, total, days }
}

export async function GET() {
  try {
    const res = await fetch(`https://github.com/users/${USER}/contributions`, {
      headers: { 'User-Agent': 'portfolio-contributions', Accept: 'text/html' },
    })
    if (!res.ok) throw new Error(`GitHub answered ${res.status}`)
    const data = parse(await res.text())
    if (!data.days.length) throw new Error('No calendar in the page')
    return Response.json(data, {
      headers: {
        // Fresh for an hour on the CDN; an older copy is fine while it refreshes.
        'Cache-Control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400',
      },
    })
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : 'Could not read GitHub' },
      { status: 502, headers: { 'Cache-Control': 'public, s-maxage=300' } },
    )
  }
}
