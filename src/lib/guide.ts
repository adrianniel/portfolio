import type { Section } from './router'
import { gust } from './wind'

/*
 * Pako's brain. She perches on things marked with data-say (the line she
 * says there) and optional data-perch:
 *   "text"   stands on top of an actual letter near the end of the first line
 *   "center" stands on the middle of the element's top edge
 *   "start"  stands on the top edge, towards the left (default)
 *
 * She flies like a hummingbird: a quick, smooth dart, a short hover in front
 * of the perch with a little bob, then a soft settle. Perched, she breathes, blinks, looks
 * around, preens, flicks her tail and now and then buzzes round to face the
 * other way. Whenever Niel's pinned photo is on screen she likes to fly over
 * it on her way somewhere, and the photo swings in the wind she makes.
 * On a page switch she first hops onto the sidebar, so she is
 * never swept away with the old view.
 *
 * She keeps close to the reader: while the mouse is moving she only perches
 * within a radius of the cursor (and flies over if it wanders off). Once the
 * cursor has rested for 7 seconds she is free to explore the rest of the page. Plain DOM and requestAnimationFrame:
 * React never re-renders for her.
 */

type Point = { x: number; y: number }
type Spot = HTMLElement | Point
/**
 * A measured perch. Points in the page are kept in document coordinates, so
 * following a scroll is just subtracting scrollY; nothing is re-measured.
 * Points in the sidebar or on her branch stay put on screen (fixed).
 */
type Fix = { x: number; y: number; fixed: boolean }

// Where her feet are inside the 40×40 sprite.
const FOOT_X = 18.5
const FOOT_Y = 31
const TOP_SAFE = 64
/** How long the cursor must rest before she may wander beyond it. */
const CURSOR_REST_MS = 7000

/** The circle around the cursor she keeps to: about 300px on a laptop. */
const cursorRadius = () => clamp(window.innerWidth * 0.22, 220, 340)
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
/** Text she may sit on when keeping up with a reader on a phone. */
const PLAIN_TEXT = '#view h1, #view h2, #view h3, #view p, #view li > span, #view dt, #view dd, #view figcaption span'

/** Hello, by the visitor's own clock. */
function greeting() {
  const h = new Date().getHours()
  if (h >= 5 && h < 12) return 'Good morning!'
  if (h >= 12 && h < 18) return 'Good afternoon!'
  if (h >= 18 && h < 22) return 'Good evening!'
  return 'Up late, huh?'
}

const intro = () => `${greeting()} I'm Pako. I'll show you around. Follow me.`
const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]

const ON_SWITCH: Record<Section, string> = {
  home: 'Back to the start!',
  about: 'About Niel, coming up.',
  work: 'To the projects! The good part.',
  certificates: 'Certificates. He did his homework.',
  contact: 'Contact! Good choice.',
  board: 'The Pinboard! What do people say about Niel?',
}

const SLEEP_TALK = ['Zzz… five more minutes.', 'Mmh… it is night. Flip the moon to wake me.', 'Zzz…']

/*
 * Clicking Pako. The first few clicks are a polite introduction; keep going
 * and she gets more and more dramatic about it. She calms down after a while.
 */
const INTRODUCTIONS = [
  "Hi! I'm Pako, Niel's pet. I'm the tour guide here.",
  'My nest comes out when you switch on night mode. Rent is free.',
  'My wings beat about 50 times a second. Show-off, I know.',
  "Psst. The orange button is the one he's hoping you click.",
]
const ANNOYED = [
  'Ouch! That hurts!',
  'Hey! Personal space, please.',
  "I know I'm cute, but please don't touch me.",
  'Excuse me?! I have feathers, you know.',
  'Okay, I felt that one.',
]
const FURIOUS = [
  "That's it. I'm telling Niel.",
  'I am a professional. Professionals do not get poked.',
  "Do you click everything you see? Don't answer that.",
  'Fine. FINE. Click me all you want. See if I care. (I care.)',
]
/* Picked up by the reader: she is not having it. */
const GRABBED = ['HEY! Put me down!', "Don't touch me! I'm just doing my job!", 'Unhand me, human!', 'This is bird-napping!']
const WOKEN = ['I WAS SLEEPING!', "It's the middle of the night! Put me down!"]
const STRUGGLE = [
  'Let go! LET GO!',
  "I'm calling my lawyer. He's a pelican.",
  'Do you know who I am?!',
  'Help! Niel! NIEL!',
  'I bite! Well… I peck.',
  "My feathers! You're crushing my feathers!",
  'I have a tour to run here!',
]
const PECKS = ['*peck!*', 'Take that!', '*peck peck*']
const RELEASED = ['Hmph. Rude.', "Finally! I'm telling everyone about this.", 'Never do that again. …Okay, maybe once.', "I'm fine. I'm FINE."]

/*
 * On the About page and the Pinboard, while she sits around, Pako shares facts
 * about Niel, one every so often, each once before any comes round again.
 */
const FACTS = [
  'Niel plays the guitar.',
  'Niel loves to sing. Ask him for a song!',
  'People keep spelling it "Neil". It\'s Niel!',
  'Niel is the middle child of three siblings.',
  'Niel is an ambivert: a bit of a people person, a bit of a quiet one.',
  'Niel used to love making digital art.',
  "Niel's favorite singer? Bruno Mars.",
  'Niel loves plain shirts. No logos needed.',
  'Niel is a full state scholar.',
  'Niel is a night owl. I am not.',
  "Niel's dream country to visit is Switzerland.",
  'Niel graduated valedictorian in elementary school.',
  'Niel loves editing videos.',
  'Niel loves photography too.',
  'Niel started coding on his phone in high school.',
  "Niel is a consistent dean's lister.",
  'Niel graduated with high honors in high school.',
  "Niel's favorite fruit is durian. Yes, durian.",
  'Niel was born in Mandaue City, Cebu.',
]
const FACT_OPENERS = ['Fun fact: ', 'Did you know? ', '']

/*
 * On those pages a click squeezes a fact out of her, and the more you poke
 * the more desperately she talks. Picked up, she bargains for her freedom,
 * and once let go she keeps her promise.
 */
const SQUEEZED = [
  // A poke or two: she gives in easily.
  ['Okay, okay! ', 'You want a fact? Here: ', 'Alright, one fact: ', 'Psst, between us: '],
  // Keeps poking: she talks faster.
  ['Fine! ', "Again?! Okay: ", "Stop poking, I'll talk! ", 'Ugh, fine: ', 'Ow! Okay, okay: '],
  // Pestering: she spills everything.
  ["OKAY OKAY I'LL TALK! ", 'Mercy! ', "I'll tell you everything! ", 'No more pokes, please! ', 'I CRACKED. '],
] as const
const BARGAIN_GRABBED = [
  "HEY! Put me down and I'll tell you something about Niel!",
  "Let go! I promise I'll tell you more about Niel!",
  "Okay, deal: you put me down, I tell you a secret.",
]
const BARGAIN = [
  "I'll spill everything! Just put me down!",
  'Put me down and you get another fact. Promise!',
  "I know things about Niel! Let me go and I'll talk!",
  "Deal? Deal! Now let go!",
  'I promise, pinky promise! …I have no pinky. Still!',
]
/** The pages where she tells them. */
const FACT_SECTIONS: readonly Section[] = ['about', 'board']
/** The first fact comes this soon after arriving on one of those pages, then one every FACT_EVERY ms or so. */
const FACT_FIRST = 6000
const FACT_EVERY = 11000

/** Clicks closer together than this count as pestering. */
const PESTER_WINDOW_MS = 9000


type Act = 'blink' | 'look' | 'preen' | 'tail' | 'buzz' | 'turn' | 'ruffle'
const ACTS: [Act, number, number][] = [
  // [behavior, weight, duration in ms]
  ['blink', 5, 160],
  ['look', 4, 1400],
  ['tail', 3, 500],
  ['preen', 2, 1500],
  ['buzz', 1, 650],
  ['turn', 1, 700],
]
const ACT_CLASSES = ['act-blink', 'act-look', 'act-preen', 'act-tail', 'act-buzz', 'act-turn', 'act-ruffle']

const isPoint = (s: Spot): s is Point => !(s instanceof HTMLElement)
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))
// Cubic, not quintic: a sharper curve sits still at the start and reads as lag.
const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)
const easeOut = (t: number) => 1 - (1 - t) ** 3
const isShown = (el: Element) => {
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0
}

// --- standing on real letters --------------------------------------------------

let ctx: CanvasRenderingContext2D | null = null
const glyphCache = new Map<string, { x: number; top: number } | null>()
const ascentCache = new Map<string, number>()

function fontOf(el: Element) {
  const cs = getComputedStyle(el)
  return {
    font: `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`,
    size: parseFloat(cs.fontSize),
    upper: cs.textTransform === 'uppercase',
  }
}

function canvas() {
  ctx ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  return ctx
}

/** The font's ascent: how far the baseline sits below the top of a text box. */
function ascentOf(font: string) {
  let a = ascentCache.get(font)
  const c = canvas()
  if (a === undefined && c) {
    c.font = font
    a = c.measureText('H').fontBoundingBoxAscent
    ascentCache.set(font, a)
  }
  return a ?? 0
}

/**
 * Draws one character and finds the top of its ink: how high it reaches above
 * the baseline, and where across the glyph that highest stroke is (the stem
 * of a "d", the bar of a "T", the dot-matrix top of Doto's "l").
 */
function glyphTop(font: string, size: number, ch: string) {
  const key = `${font}|${ch}`
  if (glyphCache.has(key)) return glyphCache.get(key)!
  const c = canvas()
  if (!c) return null
  const w = Math.ceil(size * 2)
  const h = Math.ceil(size * 2)
  const base = Math.round(size * 1.4)
  const pad = Math.round(size * 0.4)
  c.canvas.width = w
  c.canvas.height = h
  c.font = font
  c.textBaseline = 'alphabetic'
  c.fillStyle = '#000'
  c.fillText(ch, pad, base)
  const data = c.getImageData(0, 0, w, h).data

  let result: { x: number; top: number } | null = null
  for (let y = 0; y < h && !result; y++) {
    let best: [number, number] | null = null
    let runStart = -1
    for (let x = 0; x <= w; x++) {
      const ink = x < w && data[(y * w + x) * 4 + 3] > 140
      if (ink && runStart < 0) runStart = x
      if (!ink && runStart >= 0) {
        if (!best || x - runStart > best[1] - best[0]) best = [runStart, x]
        runStart = -1
      }
    }
    // Skip stray anti-aliased pixels; want a real stroke at least 2px wide.
    if (best && best[1] - best[0] >= 2) result = { x: (best[0] + best[1]) / 2 - pad, top: base - y }
  }
  glyphCache.set(key, result)
  return result
}

const SKIP = /[\s.,:;!?'"’“”()\-–—·…]/

/** A point on top of a letter near the end of the element's first line. */
function letterPerch(el: HTMLElement): Point | null {
  const { font, size, upper } = fontOf(el)
  const chars: { ch: string; rect: DOMRect }[] = []
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    for (let i = 0; i < node.length; i++) {
      if (SKIP.test(node.data[i])) continue
      range.setStart(node, i)
      range.setEnd(node, i + 1)
      const rect = range.getBoundingClientRect()
      // Measure the glyph as drawn: labels are uppercased by CSS.
      if (rect.width > 0) chars.push({ ch: upper ? node.data[i].toUpperCase() : node.data[i], rect })
    }
  }
  if (!chars.length) return null

  const firstTop = Math.min(...chars.map((c) => c.rect.top))
  const line = chars.filter((c) => c.rect.top < firstTop + size * 0.5)
  // From the end of the line, prefer a tall letter among the last few.
  const measured = line
    .slice(-6)
    .reverse()
    .flatMap((c) => {
      const g = glyphTop(font, size, c.ch)
      return g ? [{ c, g }] : []
    })
  if (!measured.length) return null
  const tallest = Math.max(...measured.map((m) => m.g.top))
  const pick = measured.find((m) => m.g.top >= tallest * 0.92) ?? measured[0]

  const baseline = pick.c.rect.top + ascentOf(font)
  return { x: pick.c.rect.left + pick.g.x, y: baseline - pick.g.top }
}

// -------------------------------------------------------------------------------

export class GuideController {
  private pos: Point
  private spot: Spot | null = null
  private section: Section | null = null
  private seen = new Set<Element>()
  private face = 1
  private tilt = 0
  private perch: Fix | null = null
  private bubbleSize = { w: 0, h: 0 }
  private flight = 0
  private settleTimer = 0
  private nextTimer = 0
  private hideTimer = 0
  private startTimer = 0
  private idleTimer = 0
  private actTimer = 0
  private readonly reduce: boolean
  private readonly bird: HTMLElement
  private readonly bubble: HTMLElement
  private readonly homes: HTMLElement[]
  private readonly home: HTMLElement
  /** Just off the lower-left edge: where she goes while her nest is put away (daytime). */
  private readonly away: HTMLElement
  private nestOut = false
  private readonly zzz: HTMLElement
  private night = false
  private asleep = false
  private introduced = false
  /** True until her first flight: the page has only just opened. */
  private fresh = true
  private sleepTimer = 0
  private factTimer = 0
  /** Facts not said yet this round, in a shuffled order. */
  private facts: string[] = []
  private pokes = 0
  private lastPoke = -Infinity
  private introIndex = 0
  /** The pointer holding her: a press becomes a drag after a short hold or a small move. */
  private held: { id: number; x: number; y: number; sx: number; sy: number; dx: number; dy: number; dragging: boolean } | null = null
  private holdTimer = 0
  private holdFrame = 0
  private talkTimer = 0
  private peckTimer = 0
  private peckAt = -Infinity
  private returnTo: Spot | null = null
  private peckMark: HTMLElement | null = null
  /** The mouse (never touch), and when it last moved. Null until it moves. */
  private cursor: Point | null = null
  private lastMove = 0
  private followTimer = 0
  private restTimer = 0
  private landedAt = 0
  /** The page scroll, kept from scroll events: reading it mid-frame forces a layout. */
  private sx = window.scrollX
  private sy = window.scrollY
  /** Set on a page switch: her next stop is in the new view. */
  private entering = false

  constructor(bird: HTMLElement, bubble: HTMLElement, homes: HTMLElement[], zzz: HTMLElement) {
    this.bird = bird
    this.bubble = bubble
    this.homes = homes
    this.zzz = zzz
    this.home = homes[0].querySelector<HTMLElement>('[data-home-perch]') ?? homes[0]
    this.away = document.querySelector<HTMLElement>('[data-away-perch]') ?? this.home
    this.reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // She starts the visit at home, in her nest on the branch.
    this.spot = this.home
    this.perch = this.measure(this.home)
    this.pos = this.onScreen(this.perch)
    this.setFace(1)
    this.bird.classList.add('is-nesting')
    this.place(this.pos)
    this.bird.classList.add('is-ready')
    window.addEventListener('scroll', this.onScroll, { passive: true })
    window.addEventListener('resize', this.onScroll)
    window.addEventListener('pointermove', this.onPointerMove, { passive: true })
    window.addEventListener('pointerdown', this.onTap, { passive: true })
    // The pinboard pans and zooms without scrolling: re-measure when it moves.
    window.addEventListener('pako:reflow', this.onReflow)
    // "Look at this!": fly to an element and say something (a new note).
    window.addEventListener('pako:announce', this.onAnnounce)
    this.bird.addEventListener('pointerdown', this.onDown)
    this.bird.addEventListener('pointermove', this.onHoldMove)
    this.bird.addEventListener('pointerup', this.onUp)
    this.bird.addEventListener('pointercancel', this.onUp)
    this.bird.addEventListener('contextmenu', (e) => e.preventDefault())
    this.peckMark = document.querySelector<HTMLElement>('.guide-peck')
  }

  destroy() {
    clearTimeout(this.factTimer)
    window.removeEventListener('scroll', this.onScroll)
    window.removeEventListener('resize', this.onScroll)
    window.removeEventListener('pointermove', this.onPointerMove)
    window.removeEventListener('pointerdown', this.onTap)
    window.removeEventListener('pako:reflow', this.onReflow)
    window.removeEventListener('pako:announce', this.onAnnounce)
    cancelAnimationFrame(this.flight)
    cancelAnimationFrame(this.holdFrame)
    clearInterval(this.talkTimer)
    for (const t of [this.settleTimer, this.nextTimer, this.hideTimer, this.startTimer, this.idleTimer, this.actTimer, this.sleepTimer, this.followTimer, this.restTimer, this.holdTimer, this.peckTimer])
      clearTimeout(t)
  }

  /** Called on first load and on every route change. */
  routeChanged(section: Section) {
    const first = this.section === null
    this.section = section
    this.seen.clear()
    clearTimeout(this.nextTimer)
    clearTimeout(this.startTimer)
    this.scheduleFact(FACT_FIRST)
    if (this.night) return // asleep in the nest; the page can change without her

    if (first) {
      this.startTimer = window.setTimeout(() => this.tour(intro(), true), 1200)
      return
    }
    const nav = this.navSpot()
    this.entering = true
    // Hop onto the sidebar while the view changes, then go explore it.
    if (nav) this.fly(nav, ON_SWITCH[section], 1000)
    else this.fly({ x: window.innerWidth - 40, y: TOP_SAFE + 44 }, ON_SWITCH[section], 900)
  }

  /** A click on Pako: a buzz of the wings and a random line. */
  poke() {
    if (this.flight) return
    if (this.asleep) {
      // A sleepy mumble; she does not get up.
      this.act('tail', 500)
      this.say(pick(SLEEP_TALK))
      return
    }
    // Her reaction plays out before any idle fidgeting resumes.
    this.startIdle()
    const now = performance.now()
    this.pokes = now - this.lastPoke < PESTER_WINDOW_MS ? this.pokes + 1 : 0
    this.lastPoke = now
    if (this.tellsFacts) {
      const level = this.pokes < 2 ? 0 : this.pokes < 5 ? 1 : 2
      this.act(level === 0 ? 'buzz' : 'ruffle', level === 0 ? 650 : 600)
      this.say(pick(SQUEEZED[level]) + this.nextFact())
      // The next one on her own waits a while: she just told one.
      this.scheduleFact(FACT_EVERY + Math.random() * 4000)
      this.scheduleNext(9000)
      return
    }
    if (this.pokes < 2) {
      // Polite: a little buzz and something about herself.
      this.act('buzz', 650)
      this.say(INTRODUCTIONS[this.introIndex++ % INTRODUCTIONS.length])
    } else if (this.pokes < 6) {
      this.act('ruffle', 600)
      this.say(pick(ANNOYED))
    } else {
      this.act('ruffle', 600)
      this.say(pick(FURIOUS))
      // Had enough: off she goes for a bit.
      if (this.pokes >= 8) {
        this.pokes = 0
        this.scheduleNext(1400)
        return
      }
    }
    this.scheduleNext(9000)
  }

  /**
   * Night and day. At night she flies home, says goodnight and sleeps in her
   * nest (quietly, if the page simply opened at night); at sunrise she wakes,
   * stretches her wings and carries on with the tour.
   */
  /** Where she rests: her nest while it is out, otherwise just out of sight. */
  private get rest(): HTMLElement {
    return this.nestOut ? this.home : this.away
  }

  /**
   * Her nest comes out in dark mode (she sleeps in it) and is put away otherwise.
   * If it goes while she is sitting in it, she leaves too.
   */
  setNest(out: boolean) {
    if (out === this.nestOut) return
    this.nestOut = out
    for (const el of this.homes) el.classList.toggle('is-out', out)
    if (out || this.spot !== this.home || this.flight) return
    if (this.fresh) {
      // The page just opened in daylight: she starts out of sight.
      this.spot = this.away
      this.perch = this.measure(this.away)
      this.bird.classList.remove('is-nesting')
      this.place(this.onScreen(this.perch))
      return
    }
    this.fly(this.away, '', 9000)
  }

  setNight(night: boolean) {
    // Opening the page at night: she is already asleep, no goodnight.
    const quiet = this.fresh
    if (night === this.night) return
    this.night = night
    clearTimeout(this.nextTimer)
    clearTimeout(this.startTimer)
    clearTimeout(this.sleepTimer)

    if (night) {
      this.stopIdle()
      const home = this.spot === this.home && !this.flight
      if (home) {
        if (quiet) this.fallAsleep()
        else {
          this.say('Goodnight!')
          this.sleepTimer = window.setTimeout(() => this.fallAsleep(), 1600)
        }
      } else {
        this.setNest(true)
        this.fly(this.home, 'Time to sleep. Goodnight!', 0)
      }
      return
    }
    this.wake()
  }

  private fallAsleep() {
    if (!this.night) return
    this.asleep = true
    this.hideBubble()
    this.stopIdle()
    this.bird.classList.add('is-sleeping')
    // The Zzz drift up from just above her head.
    const p = this.pos
    this.zzz.style.transform = `translate3d(${p.x + this.face * 4}px, ${p.y - 34}px, 0)`
    this.zzz.classList.add('is-shown')
  }

  private wake() {
    this.asleep = false
    this.bird.classList.remove('is-sleeping')
    this.zzz.classList.remove('is-shown')
    this.act('buzz', 650)
    this.say(this.introduced ? 'Good morning! I slept like a log.' : intro())
    this.introduced = true
    this.startIdle()
    this.scheduleNext(2600)
  }

  // --- choosing where to go --------------------------------------------------------

  private navSpot(): HTMLElement | null {
    const label = document.querySelector<HTMLElement>('aside a[aria-current="page"] [data-guide-nav]')
    return label && isShown(label) ? label : null
  }

  /**
   * Perches on screen right now (the open view first, then the sidebar), measured.
   * On touch screens (no mouse to stay near) any line of text in the view counts
   * too, so wherever the reader has scrolled she can land close by. Those plain
   * lines are `plain`: she only goes to them to keep up with the reader, never
   * to tour them one by one.
   */
  private candidates(): { el: HTMLElement; p: Point; plain?: boolean }[] {
    const inView = [...document.querySelectorAll<HTMLElement>('#view [data-say]')]
    const aside = [...document.querySelectorAll<HTMLElement>('aside [data-say]')]
    const said = [...inView, ...aside].flatMap((el) => {
      if (!isShown(el)) return []
      const p = this.anchor(el)
      return this.visible(p) ? [{ el, p }] : []
    })
    if (this.cursor) return said
    const plain = [...document.querySelectorAll<HTMLElement>(PLAIN_TEXT)].flatMap((el) => {
      if (el.closest('[data-say], .board-shell, dialog, button, .guide-bubble') || !el.textContent?.trim() || !isShown(el)) return []
      el.dataset.perch ??= 'text'
      const p = this.anchor(el)
      return this.visible(p) ? [{ el, p, plain: true }] : []
    })
    return [...said, ...plain]
  }

  private cursorActive() {
    return this.cursor !== null && performance.now() - this.lastMove < CURSOR_REST_MS
  }

  /**
   * Picks her next perch.
   *  - Just switched pages: the new view, nearest the cursor first.
   *  - Mouse moving: only inside the radius around the cursor. Something new
   *    there first; if she is outside the radius, the nearest perch inside it.
   *  - Mouse resting 7 s: something new beyond the radius, then anywhere.
   *  - No mouse (touch): something new, in page order.
   * With mustMove she always goes somewhere (her perch scrolled away, or the intro).
   */
  private choose(mustMove: boolean): HTMLElement | null {
    let all = this.candidates().filter((c) => c.el !== this.spot)
    // Plain lines are never "new things to see"; they only keep her near the reader.
    const fresh = (list: typeof all) => list.find((c) => !c.plain && !this.seen.has(c.el))?.el
    const cursor = this.cursor
    const byCursor = (list: typeof all) => (cursor ? [...list].sort((x, y) => dist(x.p, cursor) - dist(y.p, cursor)) : list)

    if (this.entering) {
      this.entering = false
      const inView = all.filter((c) => c.el.closest('#view'))
      if (inView.length) all = byCursor(inView)
      return fresh(all) ?? all[0]?.el ?? null
    }

    // The projects list: one project at a time, top to bottom, each with its story.
    const rows = all.filter((c) => c.el.hasAttribute('data-project-row'))
    const nextRow = fresh(rows)
    if (nextRow) return nextRow

    if (cursor && this.cursorActive()) {
      const sorted = byCursor(all)
      const r = cursorRadius()
      const inside = sorted.filter((c) => dist(c.p, cursor) <= r)
      const away = dist(this.pos, cursor) > r
      return fresh(inside) ?? (away ? inside[0]?.el : undefined) ?? (mustMove ? (fresh(sorted) ?? sorted[0]?.el) : null) ?? null
    }

    if (cursor) {
      const r = cursorRadius()
      const beyond = all.filter((c) => dist(c.p, cursor) > r)
      return fresh(beyond) ?? fresh(all) ?? (mustMove ? all[0]?.el : null) ?? null
    }

    // Touch: something new first; if she must move (the reader scrolled away
    // from her), the text nearest the middle of the screen, so she stays in view.
    if (mustMove) {
      const middle = { x: window.innerWidth / 2, y: window.innerHeight * 0.45 }
      const near = [...all].sort((x, y) => dist(x.p, middle) - dist(y.p, middle))
      return fresh(all.filter((c) => Math.abs(c.p.y - middle.y) < window.innerHeight * 0.4)) ?? near[0]?.el ?? null
    }
    return fresh(all) ?? null
  }

  /** Flies to the next thing worth seeing, or rests if there is nothing new. */
  private tour(line?: string, mustMove = false) {
    if (this.night || this.held?.dragging) return
    if (mustMove && line) this.introduced = true
    // Already sitting on a project whose story she has not told yet: tell it here first.
    const here = this.spot
    if (!line && !mustMove && here instanceof HTMLElement && here.hasAttribute('data-project-row') && !this.seen.has(here) && !this.flight) {
      this.seen.add(here)
      this.say(here.dataset.say ?? '')
      this.scheduleNext(8500)
      return
    }
    const next = this.choose(mustMove)
    if (next) {
      // Something new gets her line; a hop back to the reader is quiet.
      const says = line ?? (this.seen.has(next) ? '' : (next.dataset.say ?? ''))
      // Only count it as seen once its own line was said (not when she landed there with a greeting).
      if (!line) this.seen.add(next)
      this.fly(next, says)
      return
    }
    if (this.spot && !this.flight && this.visible(this.pos)) {
      this.scheduleNext(9000)
      return
    }
    // Nothing on screen to sit on: go home to the nest (or, by day, out of
    // sight) and wait there.
    if (this.spot === this.away && !this.flight) {
      this.scheduleNext(9000)
      return
    }
    this.fly(this.rest, '', 9000)
  }

  // --- being picked up ------------------------------------------------------------

  private onDown = (e: PointerEvent) => {
    if (e.button !== 0) return
    e.preventDefault()
    this.bird.setPointerCapture(e.pointerId)
    const { clientX: x, clientY: y } = e
    this.held = { id: e.pointerId, x, y, sx: x, sy: y, dx: this.pos.x - x, dy: this.pos.y - y, dragging: false }
    clearTimeout(this.holdTimer)
    this.holdTimer = window.setTimeout(() => this.grab(), 280)
  }

  private onHoldMove = (e: PointerEvent) => {
    const h = this.held
    if (!h || e.pointerId !== h.id) return
    h.x = e.clientX
    h.y = e.clientY
    if (!h.dragging && Math.hypot(h.x - h.sx, h.y - h.sy) > 6) this.grab()
  }

  private onUp = (e: PointerEvent) => {
    const h = this.held
    if (!h || e.pointerId !== h.id) return
    clearTimeout(this.holdTimer)
    this.held = null
    if (this.bird.hasPointerCapture(e.pointerId)) this.bird.releasePointerCapture(e.pointerId)
    if (h.dragging) this.letGo()
    else if (e.type === 'pointerup') this.poke()
  }

  /** Caught! She flaps, wriggles, complains and pecks at the hand holding her. */
  private grab() {
    const h = this.held
    if (!h || h.dragging) return
    h.dragging = true
    cancelAnimationFrame(this.flight)
    this.flight = 0
    for (const t of [this.nextTimer, this.sleepTimer, this.startTimer]) clearTimeout(t)
    this.stopIdle()

    const wasAsleep = this.asleep
    this.asleep = false
    this.bird.classList.remove('is-sleeping', 'is-landing', 'is-nesting', 'is-flying')
    this.zzz.classList.remove('is-shown')
    this.bird.classList.add('is-held')
    document.documentElement.classList.add('pako-held')
    this.returnTo = this.spot
    this.spot = null
    this.perch = null
    // Dangle from the grab point by her back, not her feet.
    h.dx = clamp(this.pos.x - h.x, -14, 14)
    h.dy = clamp(this.pos.y - h.y, 6, 26)

    const bargaining = this.tellsFacts && !wasAsleep
    this.say(pick(wasAsleep ? WOKEN : bargaining ? BARGAIN_GRABBED : GRABBED))
    clearInterval(this.talkTimer)
    this.talkTimer = window.setInterval(() => this.say(pick(bargaining ? BARGAIN : STRUGGLE)), 2100)
    this.schedulePeck()

    const loop = () => {
      const hold = this.held
      if (!hold?.dragging) return
      const t = performance.now()
      const base = { x: hold.x + hold.dx, y: hold.y + hold.dy }
      // Wriggling: a fast, uneven shake and a body that keeps twisting.
      const shake = { x: Math.sin(t / 37) * 2.4 + Math.sin(t / 13) * 0.8, y: Math.cos(t / 29) * 1.8 }
      let pos = { x: base.x + shake.x, y: base.y + shake.y }

      // A peck: lunge beak-first at the pointer and back.
      const p = (t - this.peckAt) / 240
      if (p >= 0 && p <= 1) {
        const k = Math.sin(Math.PI * p)
        const tip = { x: hold.x - this.face * 21, y: hold.y + 19 }
        pos = { x: pos.x + (tip.x - pos.x) * k, y: pos.y + (tip.y - pos.y) * k }
        this.setTilt(16)
      } else this.setTilt(Math.sin(t / 55) * 16)
      this.place(pos)
      this.holdFrame = requestAnimationFrame(loop)
    }
    cancelAnimationFrame(this.holdFrame)
    this.holdFrame = requestAnimationFrame(loop)
  }

  private schedulePeck() {
    clearTimeout(this.peckTimer)
    this.peckTimer = window.setTimeout(() => {
      const h = this.held
      if (!h?.dragging) return
      // Turn to face the hand, then jab.
      this.setFace(h.x >= this.pos.x ? 1 : -1)
      this.peckAt = performance.now()
      window.setTimeout(() => {
        if (!this.held?.dragging || !this.peckMark) return
        this.peckMark.style.transform = `translate3d(${h.x}px, ${h.y}px, 0)`
        this.peckMark.classList.remove('is-on')
        void this.peckMark.offsetWidth
        this.peckMark.classList.add('is-on')
        if (Math.random() < 0.4) this.say(pick(PECKS))
      }, 120)
      this.schedulePeck()
    }, 700 + Math.random() * 1300)
  }

  /** Let go: she shakes herself off, says her piece, and flies back. */
  private letGo() {
    cancelAnimationFrame(this.holdFrame)
    clearInterval(this.talkTimer)
    clearTimeout(this.peckTimer)
    document.documentElement.classList.remove('pako-held')
    this.bird.classList.remove('is-held')
    this.bird.classList.add('is-flying')
    this.setTilt(-6)
    this.say(this.tellsFacts && !this.night ? `A deal's a deal: ${this.nextFact()}` : pick(RELEASED))
    if (this.tellsFacts) this.scheduleFact(FACT_EVERY + Math.random() * 4000)
    this.act('ruffle', 600)

    const back = this.night ? this.home : this.returnTo
    clearTimeout(this.nextTimer)
    this.nextTimer = window.setTimeout(() => {
      if (this.held) return
      if (back && (back === this.home || back === this.away || !(back instanceof HTMLElement) || back.isConnected))
        this.fly(back === this.home ? this.rest : back, '', 8500)
      else this.tour(undefined, true)
    }, 1300)
  }

  // --- keeping close to the cursor -------------------------------------------------

  private onPointerMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return
    this.cursor = { x: e.clientX, y: e.clientY }
    this.markActive()
  }

  private reflowFrame = 0
  private onReflow = () => {
    if (this.reflowFrame) return
    this.reflowFrame = requestAnimationFrame(() => {
      this.reflowFrame = 0
      this.refresh()
    })
  }

  private onAnnounce = (e: Event) => {
    const { el, line } = (e as CustomEvent<{ el: HTMLElement; line: string }>).detail
    if (this.night || this.held || !el?.isConnected) return
    this.seen.add(el)
    this.fly(el, line, 9000)
  }

  /** On touch screens a tap is where the reader is looking. */
  private onTap = (e: PointerEvent) => {
    if (e.pointerType !== 'touch' || this.bird.contains(e.target as Node)) return
    this.cursor = { x: e.clientX, y: e.clientY }
    this.markActive()
  }

  private markActive() {
    this.lastMove = performance.now()
    clearTimeout(this.restTimer)
    clearTimeout(this.followTimer)
    // Act once the cursor pauses, not on every pixel it moves.
    this.followTimer = window.setTimeout(this.cursorPaused, 450)
  }

  private cursorPaused = () => {
    this.follow()
    this.restTimer = window.setTimeout(this.cursorRested, CURSOR_REST_MS - 450)
  }

  /** If the cursor has wandered off, fly over to something near it. */
  private follow() {
    if (this.flight || this.held || this.night || this.section === null || !this.cursor) return
    if (dist(this.pos, this.cursor) <= cursorRadius()) return
    const since = performance.now() - this.landedAt
    if (since < 1200) {
      // Let her finish landing first.
      clearTimeout(this.followTimer)
      this.followTimer = window.setTimeout(() => this.follow(), 1200 - since)
      return
    }
    this.tour()
  }

  /** The cursor has rested 7 s: she may go and look at the rest of the page. */
  private cursorRested = () => {
    if (this.flight || this.night) return
    this.scheduleNext(this.bubble.classList.contains('is-shown') ? 2500 : 400)
  }

  private scheduleNext(ms: number) {
    clearTimeout(this.nextTimer)
    this.nextTimer = window.setTimeout(() => this.tour(), ms)
  }

  // --- geometry --------------------------------------------------------------------

  private anchor(spot: Spot): Point {
    if (isPoint(spot)) return { x: Math.min(spot.x, window.innerWidth - 30), y: Math.min(spot.y, window.innerHeight - 8) }
    const mode = spot.dataset.perch ?? 'start'
    if (mode === 'text') {
      const p = letterPerch(spot)
      if (p) return { x: clamp(p.x, 20, window.innerWidth - 24), y: p.y }
    }
    const r = spot.getBoundingClientRect()
    // data-perch-x picks the spot along the top edge (a cut-out's head, say).
    // data-perch-y (a share of the width) drops her onto a head that starts
    // a little below the image's edge.
    if (mode === 'center')
      return {
        x: r.left + r.width * (Number(spot.dataset.perchX) || 0.5),
        // +2px on a head: the outermost strands are soft, so settle into the hair.
        y: r.top + (spot.dataset.perchY ? r.width * Number(spot.dataset.perchY) + 2 : 0),
      }
    return { x: r.left + Math.min(r.width * 0.7, 150), y: r.top }
  }

  /** Measures a perch once (layout reads happen here, not every frame). */
  private measure(spot: Spot): Fix {
    const p = this.anchor(spot)
    const fixed = isPoint(spot) || spot.closest('aside, .guide-home, [data-away-perch]') !== null
    // Measuring reads layout anyway, so refresh the cached scroll here too.
    this.sx = window.scrollX
    this.sy = window.scrollY
    return fixed ? { ...p, fixed } : { x: p.x + this.sx, y: p.y + this.sy, fixed }
  }

  /** Where a measured perch is on screen right now. Cheap: no layout. */
  private onScreen(f: Fix): Point {
    return f.fixed ? { x: f.x, y: f.y } : { x: f.x - this.sx, y: f.y - this.sy }
  }

  private visible(p: Point) {
    const inSidebar = p.x < 280 && window.innerWidth >= 1024
    const top = inSidebar ? 40 : TOP_SAFE + 24
    return p.y > top && p.y < window.innerHeight - 6 && p.x > 10 && p.x < window.innerWidth - 10
  }

  // --- moving ------------------------------------------------------------------------

  private place(p: Point) {
    this.pos = p
    this.bird.style.transform = `translate3d(${p.x - FOOT_X}px, ${p.y - FOOT_Y}px, 0)`
    if (this.bubble.classList.contains('is-shown')) this.placeBubble()
  }

  private setFace(face: number) {
    this.face = face
    this.bird.style.setProperty('--face', String(face))
  }

  private setTilt(deg: number) {
    const rounded = Math.round(deg)
    if (rounded === this.tilt) return
    this.tilt = rounded
    this.bird.style.setProperty('--tilt', `${rounded}deg`)
  }

  /**
   * Hummingbird flight: lift off, dart, hover in front of the perch with a
   * little bob, then settle onto it.
   */
  private fly(spot: Spot, line: string, then = 8500) {
    cancelAnimationFrame(this.flight)
    this.flight = 0
    this.fresh = false
    this.spot = spot
    this.hideBubble()
    this.stopIdle()
    clearTimeout(this.nextTimer)

    this.bird.classList.remove('is-nesting')

    const from = { ...this.pos }
    let target = this.measure(spot)
    let measuredAt = 0
    const first = this.onScreen(target)
    const dist = Math.hypot(first.x - from.x, first.y - from.y)

    if (this.reduce || dist < 4) {
      this.perch = target
      this.place(first)
      this.land(line, then)
      return
    }

    const face = first.x >= from.x ? 1 : -1
    this.setFace(face)
    this.bird.classList.remove('is-landing')
    this.bird.classList.add('is-flying')

    // Something hanging on the board (the pinned photo) to fly over on the way.
    const board = document.querySelector<HTMLElement>('#view [data-flyby]')
    const boardRect = board && isShown(board) ? board.getBoundingClientRect() : null
    const onBoard = boardRect !== null && spot instanceof HTMLElement && board!.contains(spot)
    let via: Point | null = null
    if (boardRect && !onBoard && this.visible({ x: boardRect.left + boardRect.width / 2, y: boardRect.top + 20 })) {
      const v = { x: boardRect.left + boardRect.width * 0.5, y: boardRect.top + boardRect.height * 0.42 }
      const detour = Math.hypot(v.x - from.x, v.y - from.y) + Math.hypot(first.x - v.x, first.y - v.y)
      // A deliberate pass over the photo, unless it is way out of her way.
      if (detour < dist * 2.4 + 260) via = v
    }
    const pathLength = via ? Math.hypot(via.x - from.x, via.y - from.y) + Math.hypot(first.x - via.x, first.y - via.y) : dist

    const T_LIFT = 110
    // Slow enough that she never jumps more than ~30px in one frame.
    const T_DART = clamp(pathLength * 1.05, 400, 1350)
    const T_HOVER = 260 + Math.random() * 180
    const T_SETTLE = 220
    const wobble = (Math.random() - 0.5) * 40

    // Hover a little before and above the perch, facing it.
    const hoverOf = (to: Point) => ({ x: to.x - face * 12, y: to.y - 18 })
    const lifted = { x: from.x, y: from.y - 8 }
    const start = performance.now()
    let prev = { ...from }
    let overBoard = false

    const step = () => {
      const t = performance.now() - start
      // Re-measure a few times a second (the page may still be settling);
      // in between, only the scroll offset is applied.
      if (t - measuredAt > 200) {
        target = this.measure(spot)
        measuredAt = t
      }
      const to = this.onScreen(target)
      const hover = hoverOf(to)

      if (t < T_LIFT) {
        this.setTilt(-6)
        this.place({ x: from.x, y: from.y - 8 * easeOut(t / T_LIFT) })
      } else if (t < T_LIFT + T_DART) {
        const e = easeInOut((t - T_LIFT) / T_DART)
        let p: Point
        if (via) {
          // A curve that passes right over the photo halfway.
          const c = { x: 2 * via.x - (lifted.x + hover.x) / 2, y: 2 * via.y - (lifted.y + hover.y) / 2 }
          const u = 1 - e
          p = {
            x: u * u * lifted.x + 2 * u * e * c.x + e * e * hover.x,
            y: u * u * lifted.y + 2 * u * e * c.y + e * e * hover.y,
          }
          // On a curve she turns to face where she is going.
          if (Math.abs(p.x - prev.x) > 0.6) this.setFace(p.x > prev.x ? 1 : -1)
        } else {
          // A shallow arc, not a lob: hummingbirds fly fairly straight.
          const arc = Math.sin(Math.PI * e) * (Math.min(36, dist * 0.07) + wobble * 0.3)
          p = { x: lifted.x + (hover.x - lifted.x) * e, y: lifted.y + (hover.y - lifted.y) * e - arc }
        }
        this.setTilt(e < 0.85 ? 22 : -4)
        this.place(p)

        // Passing over the photo: the wind of her wings makes it swing.
        if (boardRect && board) {
          const inside = p.x > boardRect.left && p.x < boardRect.right && p.y > boardRect.top - 20 && p.y < boardRect.bottom
          if (inside && !overBoard) {
            const speed = Math.hypot(p.x - prev.x, p.y - prev.y)
            gust(board, { dir: p.x >= prev.x ? 1 : -1, strength: clamp(speed / 22, 0.25, 1) })
          }
          overBoard = inside
        }
        prev = p
      } else if (t < T_LIFT + T_DART + T_HOVER) {
        if (via) this.setFace(face)
        // The bob fades in, so arriving at the hover point never jumps.
        const h = t - T_LIFT - T_DART
        const amp = Math.min(1, h / 160)
        this.setTilt(-8)
        this.place({ x: hover.x + Math.sin(h / 130) * 1.1 * amp, y: hover.y + Math.sin(h / 85) * 1.7 * amp })
      } else if (t < T_LIFT + T_DART + T_HOVER + T_SETTLE) {
        const p = easeInOut((t - T_LIFT - T_DART - T_HOVER) / T_SETTLE)
        this.setTilt(-8 * (1 - p))
        this.place({ x: hover.x + (to.x - hover.x) * p, y: hover.y + (to.y - hover.y) * p })
      } else {
        this.flight = 0
        this.perch = this.measure(spot)
        this.place(this.onScreen(this.perch))
        this.land(line, then)
        return
      }
      this.flight = requestAnimationFrame(step)
    }
    this.flight = requestAnimationFrame(step)
  }

  private land(line: string, then: number) {
    this.landedAt = performance.now()
    // Landing on the pinned photo (its pin) nudges it a little.
    const board = this.spot instanceof HTMLElement ? this.spot.closest<HTMLElement>('[data-flyby]') : null
    if (board) gust(board, { dir: this.face, strength: 0.15 })
    this.bird.classList.remove('is-flying', 'is-landing')
    this.setTilt(0)
    void this.bird.offsetWidth
    this.bird.classList.add('is-landing')
    // Once down, turn to look at the page rather than off its edge.
    this.setFace(this.pos.x < window.innerWidth * 0.55 ? 1 : -1)
    if (this.spot === this.home) {
      this.bird.classList.add('is-nesting')
      for (const el of this.homes) {
        el.classList.remove('is-swaying')
        void el.offsetWidth
        el.classList.add('is-swaying')
      }
    }
    this.say(line)
    if (this.night) {
      if (this.spot === this.home) {
        clearTimeout(this.sleepTimer)
        this.sleepTimer = window.setTimeout(() => this.fallAsleep(), line ? 1600 : 200)
      }
      return
    }
    this.scheduleNext(then)
    this.startIdle()
    // Text may still be sliding into place (view and word reveals): re-check.
    window.setTimeout(() => this.refresh(), 450)
    window.setTimeout(() => this.refresh(), 1100)
  }

  /** Snaps back onto the perch if it moved under her feet. */
  private refresh() {
    if (this.flight || !this.spot) return
    this.perch = this.measure(this.spot)
    this.place(this.onScreen(this.perch))
  }

  // --- life while perched ------------------------------------------------------------

  private startIdle() {
    clearTimeout(this.idleTimer)
    this.idleTimer = window.setTimeout(() => {
      if (this.flight || this.asleep || this.held) return
      this.refresh()
      const total = ACTS.reduce((n, [, w]) => n + w, 0)
      let roll = Math.random() * total
      const [name, , ms] = ACTS.find(([, w]) => (roll -= w) < 0) ?? ACTS[0]
      if (!this.reduce || name === 'blink') this.act(name, ms)
      this.startIdle()
    }, 1100 + Math.random() * 2400)
  }

  private stopIdle() {
    clearTimeout(this.idleTimer)
    clearTimeout(this.actTimer)
    this.bird.classList.remove(...ACT_CLASSES)
  }

  private act(name: Act, ms: number) {
    clearTimeout(this.actTimer)
    this.bird.classList.remove(...ACT_CLASSES)
    void this.bird.offsetWidth
    if (name === 'turn') {
      // A little buzz up, a turn in the air, and back down on the same spot.
      this.bird.classList.add('act-buzz')
      this.actTimer = window.setTimeout(() => {
        this.setFace(-this.face)
        this.actTimer = window.setTimeout(() => this.bird.classList.remove('act-buzz'), ms / 2)
      }, ms / 2)
      return
    }
    this.bird.classList.add(`act-${name}`)
    this.actTimer = window.setTimeout(() => this.bird.classList.remove(`act-${name}`), ms)
  }

  // --- talking -------------------------------------------------------------------

  /** True on the pages where she tells facts about Niel. */
  private get tellsFacts() {
    return this.section !== null && FACT_SECTIONS.includes(this.section)
  }

  /** The next fact from the shuffled bag (refilled once all have been told). */
  private nextFact() {
    if (!this.facts.length) this.facts = [...FACTS].sort(() => Math.random() - 0.5)
    return this.facts.pop()!
  }

  /** On the About page and the Pinboard: a fact about Niel now and then, while she is sitting still. */
  private scheduleFact(ms: number) {
    clearTimeout(this.factTimer)
    const here = () => this.section !== null && FACT_SECTIONS.includes(this.section)
    if (!here()) return
    this.factTimer = window.setTimeout(() => {
      if (!here()) return
      // Busy (flying, held, talking) or asleep: try again a little later.
      if (this.night || this.asleep || this.flight || this.held || this.bubble.classList.contains('is-shown')) {
        this.scheduleFact(2500)
        return
      }
      const fact = this.nextFact()
      this.act('look', 900)
      this.say(pick(FACT_OPENERS) + fact)
      this.scheduleFact(FACT_EVERY + Math.random() * 4000)
    }, ms)
  }

  private say(line: string) {
    clearTimeout(this.hideTimer)
    if (!line) {
      this.hideBubble()
      return
    }
    this.bubble.textContent = line
    this.bubble.classList.remove('is-cut')
    this.bubble.classList.add('is-shown')
    // Measured once per line, so following a scroll never reads layout.
    this.bubbleSize = { w: this.bubble.offsetWidth, h: this.bubble.offsetHeight }
    this.placeBubble()
    this.hideTimer = window.setTimeout(() => this.hideBubble(), 3800 + line.length * 30)
  }

  private hideBubble() {
    this.bubble.classList.remove('is-shown')
  }

  /**
   * The bubble rides with her: no clamping to the top of the screen, so when
   * the page scrolls it moves with the bird. Once she is scrolled out of
   * sight the bubble goes at once, without the slow fade.
   */
  private placeBubble() {
    const { w, h } = this.bubbleSize
    const left = clamp(this.pos.x - 24, 8, window.innerWidth - w - 8)
    const top = this.pos.y - FOOT_Y - h - 2
    if (this.pos.y < 0 || this.pos.y - FOOT_Y > window.innerHeight) {
      clearTimeout(this.hideTimer)
      this.bubble.classList.add('is-cut')
      this.bubble.classList.remove('is-shown')
      return
    }
    this.bubble.style.transform = `translate3d(${left}px, ${top}px, 0)`
    this.bubble.style.setProperty('--tail', `${clamp(this.pos.x - left - 5, 8, w - 18)}px`)
  }

  // --- scrolling -----------------------------------------------------------------

  private onScroll = () => {
    this.sx = window.scrollX
    this.sy = window.scrollY
    // Same frame as the scroll (no rAF hop): bird and bubble never trail the page.
    if (!this.flight && this.perch) this.place(this.onScreen(this.perch))
    clearTimeout(this.settleTimer)
    this.settleTimer = window.setTimeout(this.settled, 400)
    // Scrolling with the mouse on the page is still reading, not resting.
    if (this.cursor) {
      this.lastMove = performance.now()
      clearTimeout(this.restTimer)
    }
  }

  /** After scrolling stops: follow the reader if her perch left the screen. */
  private settled = () => {
    if (this.flight || this.held || !this.spot || this.section === null || this.night) return
    this.refresh()
    if (this.cursor) this.restTimer = window.setTimeout(this.cursorRested, CURSOR_REST_MS)
    if (!this.visible(this.pos)) return this.tour(undefined, true)
    if (this.cursorActive()) return this.follow()
    const fresh = this.candidates().some((c) => !this.seen.has(c.el))
    if (fresh && !this.bubble.classList.contains('is-shown')) this.tour()
  }
}
