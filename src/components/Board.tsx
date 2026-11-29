import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'
import { canChange, deleteNote, moveNote, nudgeNote, onNewNote, useBoard } from '../lib/board'
import type { Note } from '../lib/board'
import { useVisitors } from '../lib/presence'
import { BoardStatus } from './BoardStatus'
import { Compose } from './Compose'
import type { Placing } from './Compose'
import { PinnedPhoto } from './PinnedPhoto'
import { Reveal } from './Reveal'

/*
 * The Pinboard: an endless board with Niel's photo pinned in the middle and
 * visitors' sticky notes all around it. Drag the board to look around,
 * Ctrl/⌘ + scroll or pinch to zoom. Notes you posted can be dragged to a new
 * spot or taken down; nobody can edit a note.
 */

type View = { x: number; y: number; z: number }
const MIN_Z = 0.4
const MAX_Z = 1.6
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))
const dateFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

/** Tells Pako the board moved, so she stays on whatever she is standing on. */
const reflow = () => window.dispatchEvent(new Event('pako:reflow'))

function StickyNote({
  note,
  view,
  fresh,
}: {
  note: Note
  view: View
  fresh: boolean
}) {
  const { any, mine } = useBoard()
  const movable = any || mine.has(note.id)
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState('')
  const drag = useRef<{ id: number; sx: number; sy: number; nx: number; ny: number; moved: boolean } | null>(null)
  const frame = useRef(0)

  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!movable || e.button !== 0 || (e.target as HTMLElement).closest('button')) return
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, sx: e.clientX, sy: e.clientY, nx: note.x, ny: note.y, moved: false }
  }
  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const dx = (e.clientX - d.sx) / view.z
    const dy = (e.clientY - d.sy) / view.z
    if (!d.moved && Math.hypot(dx, dy) < 3) return
    d.moved = true
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      nudgeNote(note.id, d.nx + dx, d.ny + dy)
      reflow()
    })
  }
  const up = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    if (!d.moved) return
    const x = Math.round(clamp(d.nx + (e.clientX - d.sx) / view.z, -3000, 3000))
    const y = Math.round(clamp(d.ny + (e.clientY - d.sy) / view.z, -3000, 3000))
    nudgeNote(note.id, x, y)
    moveNote(note.id, x, y, { x: d.nx, y: d.ny }).catch((err: Error) => setError(err.message))
  }

  const remove = async () => {
    try {
      await deleteNote(note.id)
    } catch (err) {
      setError((err as Error).message)
      setConfirming(false)
    }
  }

  const style = { '--x': `${note.x}px`, '--y': `${note.y}px`, '--tilt': `${note.tilt}deg` } as CSSProperties

  return (
    <div
      className={`note note-${note.color} ${movable ? 'is-movable' : ''} ${fresh ? 'is-fresh' : ''}`}
      style={style}
      data-note={note.id}
      data-say={`A note from ${note.name}.`}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <p className="note-message">{note.message}</p>
      <p className="note-meta">
        <span className="note-author">— {note.name}</span>
        <time dateTime={note.created_at}>{dateFmt.format(new Date(note.created_at))}</time>
      </p>
      {mine.has(note.id) && <span className="note-badge">yours</span>}
      {canChange(note.id) && !confirming && (
        <button type="button" className="note-delete" onClick={() => setConfirming(true)} aria-label={`Take down the note from ${note.name}`}>
          ✕
        </button>
      )}
      {confirming && (
        <div className="note-confirm" role="alertdialog" aria-label="Take this note down?">
          <span>Take it down?</span>
          <button type="button" onClick={remove} className="note-confirm-yes">
            Delete
          </button>
          <button type="button" onClick={() => setConfirming(false)} autoFocus>
            Keep
          </button>
        </div>
      )}
      {error && (
        <p className="note-error" role="status" onClick={() => setError('')}>
          {error}
        </p>
      )}
    </div>
  )
}

export function Board() {
  const { notes, status } = useBoard()
  const visitors = useVisitors()
  const frameRef = useRef<HTMLDivElement>(null)
  const [view, setView] = useState<View>({ x: 0, y: 0, z: 1 })
  const headRef = useRef<HTMLElement>(null)
  /** Half the header's height: centres things in the part of the board you can see. */
  const lift = () => (headRef.current?.offsetHeight ?? 0) / 2
  const viewRef = useRef(view)
  const [placing, setPlacing] = useState<Placing | null>(null)
  const [ghost, setGhost] = useState<{ x: number; y: number } | null>(null)
  const [toast, setToast] = useState<{ text: string; note?: Note } | null>(null)
  const [fresh, setFresh] = useState<string | null>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef<{ d: number; z: number } | null>(null)

  useEffect(() => {
    viewRef.current = view
    reflow()
  }, [view])

  // Start with Niel's photo in the middle of the visible board (the header
  // is measured once it exists, so this syncs with the DOM).
  useEffect(() => {
    const id = requestAnimationFrame(() => setView({ x: 0, y: lift(), z: 1 }))
    return () => cancelAnimationFrame(id)
  }, [])

  /** Board coordinates for a point on screen. */
  const toBoard = useCallback((cx: number, cy: number) => {
    const r = frameRef.current!.getBoundingClientRect()
    const v = viewRef.current
    return { x: (cx - r.left - r.width / 2 - v.x) / v.z, y: (cy - r.top - r.height / 2 - v.y) / v.z }
  }, [])

  const zoomAt = useCallback((cx: number, cy: number, z: number) => {
    const r = frameRef.current!.getBoundingClientRect()
    setView((v) => {
      const nz = clamp(z, MIN_Z, MAX_Z)
      // Keep the point under the cursor where it is.
      const px = cx - r.left - r.width / 2
      const py = cy - r.top - r.height / 2
      return { x: px - ((px - v.x) / v.z) * nz, y: py - ((py - v.y) / v.z) * nz, z: nz }
    })
  }, [])

  /** Pans so a note (or Niel's photo, for null) is in the middle. */
  const focusOn = useCallback((note: Note | null) => {
    setView((v) => ({ x: note ? -note.x * v.z : 0, y: (note ? -note.y * v.z : 0) + lift(), z: v.z }))
  }, [])

  // Wheel: pan; Ctrl/⌘ + wheel (and trackpad pinch): zoom.
  useEffect(() => {
    const el = frameRef.current
    if (!el) return
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      if (e.ctrlKey || e.metaKey) zoomAt(e.clientX, e.clientY, viewRef.current.z * Math.exp(-e.deltaY * 0.0022))
      else setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [zoomAt])

  // Other people's new notes: a toast, a highlight, and Pako flies over.
  useEffect(
    () =>
      onNewNote((note) => {
        setToast({ text: `New note from ${note.name}`, note })
        setFresh(note.id)
        window.setTimeout(() => {
          const el = document.querySelector(`[data-note="${note.id}"]`)
          if (el) window.dispatchEvent(new CustomEvent('pako:announce', { detail: { el, line: `New note from ${note.name}!` } }))
        }, 250)
      }),
    [],
  )
  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(null), 6000)
    return () => window.clearTimeout(id)
  }, [toast])

  // --- panning and pinching the board ----------------------------------------------
  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('.note, .board-controls, button, a')) return
    if (placing) return
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), z: viewRef.current.z }
    }
  }
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (placing) {
      setGhost(toBoard(e.clientX, e.clientY))
      return
    }
    const p = pointers.current.get(e.pointerId)
    if (!p) return
    const dx = e.clientX - p.x
    const dy = e.clientY - p.y
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()]
      zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, (pinch.current.z * Math.hypot(a.x - b.x, a.y - b.y)) / pinch.current.d)
    } else {
      setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }))
    }
  }
  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId)
    if (pointers.current.size < 2) pinch.current = null
    if (placing && e.type === 'pointerup' && !(e.target as HTMLElement).closest('.board-controls, button')) {
      const spot = toBoard(e.clientX, e.clientY)
      placing.place(spot)
    }
  }

  const onBoard = visitors?.filter((v) => v.section === 'board').length ?? 0
  const typing = (visitors ?? []).filter((v) => !v.self && v.section === 'board' && v.typing).map((v) => v.typing!)

  const canvasStyle = { transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` } as CSSProperties
  const gridStyle = {
    backgroundSize: `${24 * view.z}px ${24 * view.z}px`,
    backgroundPosition: `calc(50% + ${view.x}px) calc(50% + ${view.y}px)`,
  } as CSSProperties

  return (
    <article aria-labelledby="view-title" className="board-shell">
      <div
        ref={frameRef}
        className={`board-frame ${placing ? 'is-placing' : ''}`}
        style={gridStyle}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onPointerLeave={() => setGhost(null)}
        role="region"
        aria-label="Pinboard. Drag to look around."
      >
        <div className="board-canvas" style={canvasStyle}>
          <PinnedPhoto className="board-photo" />
          {notes.map((note) => (
            <StickyNote key={note.id} note={note} view={view} fresh={fresh === note.id} />
          ))}
          {placing && ghost && (
            <div
              className={`note note-${placing.color} is-ghost`}
              style={{ '--x': `${ghost.x}px`, '--y': `${ghost.y}px`, '--tilt': `${placing.tilt}deg` } as CSSProperties}
              aria-hidden="true"
            >
              <p className="note-message">{placing.message}</p>
              <p className="note-meta">
                <span className="note-author">— {placing.name}</span>
              </p>
            </div>
          )}
        </div>

        {placing && (
          <p className="board-hint" role="status">
            {placing.busy ? 'Pinning…' : 'Click anywhere on the board to pin your note.'}{' '}
            <button type="button" onClick={() => placing.cancel()} className="underline underline-offset-4">
              Cancel
            </button>
          </p>
        )}

        <div className="board-controls">
          <button type="button" onClick={() => zoomAt(innerWidth / 2, innerHeight / 2, view.z / 1.25)} aria-label="Zoom out">
            −
          </button>
          <button type="button" onClick={() => setView({ x: 0, y: lift(), z: 1 })} aria-label="Back to Niel's photo" className="board-home">
            ⌖
          </button>
          <button type="button" onClick={() => zoomAt(innerWidth / 2, innerHeight / 2, view.z * 1.25)} aria-label="Zoom in">
            +
          </button>
        </div>

        {toast && (
          <div className="board-toast" role="status">
            <span>{toast.text}</span>
            {toast.note && (
              <button type="button" onClick={() => focusOn(toast.note!)} className="underline underline-offset-4">
                Show
              </button>
            )}
          </div>
        )}

        {status === 'error' && <p className="board-hint">The board is having trouble loading. Try again in a moment.</p>}
      </div>
      {/* The heading floats over the top of the board, on frosted glass. */}
      <header ref={headRef} className="board-head">
        <div className="board-head-row">
          <div className="max-w-[36rem]">
            <p className="label mb-3">05 — Pinboard</p>
            <Reveal
              as="h1"
              id="view-title"
              stagger={45}
              say="The Pinboard! Leave Niel a note."
              className="font-display text-[clamp(1.9rem,4.4vw,2.9rem)] leading-[1.02] tracking-[-0.015em] text-balance"
            >
              Leave Niel a note.
            </Reveal>
            <Reveal className="mt-3 max-w-[32rem] text-[0.95rem] leading-relaxed text-ink-soft text-pretty">
              A wall for whatever you want to say: hello, feedback, a joke. Pin it anywhere around the photo. No
              account needed; you can take your own notes down later.
            </Reveal>
          </div>
          <div className="board-head-action">
            <Compose
              placing={placing}
              onPlace={setPlacing}
              onPosted={(note) => {
                setPlacing(null)
                setGhost(null)
                setFresh(note.id)
                setToast({ text: 'Your note is up!', note })
                window.setTimeout(() => {
                  const el = document.querySelector(`[data-note="${note.id}"]`)
                  if (el) window.dispatchEvent(new CustomEvent('pako:announce', { detail: { el, line: `Nice note, ${note.name}!` } }))
                }, 250)
              }}
            />
          </div>
        </div>
        <BoardStatus people={onBoard} typing={typing} notes={notes.length} status={status} />
      </header>
    </article>
  )
}

export default Board
