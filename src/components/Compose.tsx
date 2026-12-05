import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { NOTE_COLORS, checkName, postNote } from '../lib/board'
import type { Note, NoteColor } from '../lib/board'
import { setTyping } from '../lib/presence'

/*
 * Saying something about Niel: 1) your name (optional: left blank it is
 * signed "Anonymous"), 2) the message and
 * a paper colour, 3) a click on the board to pin it.
 */

export type Placing = {
  name: string
  message: string
  color: NoteColor
  tilt: number
  busy: boolean
  place: (spot: { x: number; y: number }) => void
  cancel: () => void
}

const NAME_KEY = 'pinboard-name'
const ANONYMOUS = 'Anonymous'
/** Room for a real story; the count only shows near the end. */
const MAX = 2000
const COLOR_LABEL: Record<NoteColor, string> = { paper: 'Paper', butter: 'Butter', kraft: 'Kraft', ink: 'Ink' }

function storedName() {
  try {
    return localStorage.getItem(NAME_KEY) ?? ''
  } catch {
    return ''
  }
}

export function Compose({
  placing,
  onPlace,
  onPosted,
}: {
  placing: Placing | null
  onPlace: (p: Placing | null) => void
  onPosted: (note: Note) => void
}) {
  const [step, setStep] = useState<'closed' | 'name' | 'write'>('closed')
  const [name, setName] = useState('')
  const [message, setMessage] = useState('')
  const [color, setColor] = useState<NoteColor>('paper')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const panel = useRef<HTMLDivElement>(null)
  const ids = { name: useId(), message: useId() }

  // Others see "Maria is writing a note…" while there is text in the box.
  useEffect(() => {
    setTyping(step === 'write' && message.trim() && name ? name : null)
  }, [step, message, name])
  useEffect(() => () => setTyping(null), [])

  const open = () => {
    setError('')
    setName((n) => (n && n !== ANONYMOUS ? n : storedName()))
    setStep('name')
  }
  const close = () => {
    setStep('closed')
    setError('')
  }

  const submitName = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    const typed = name.trim()
    // No name: signed as Anonymous, straight on to the message.
    if (!typed) {
      setError('')
      setName(ANONYMOUS)
      setStep('write')
      return
    }
    setBusy(true)
    setError('')
    try {
      if (await checkName(typed)) {
        // Consumed by the check: close as if cancelled, keep nothing.
        setName('')
        setStep('closed')
        return
      }
      try {
        localStorage.setItem(NAME_KEY, typed)
      } catch {
        /* fine */
      }
      setName(typed)
      setStep('write')
    } catch {
      setError('Could not reach the board. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  const submitNote = (e: FormEvent) => {
    e.preventDefault()
    if (!message.trim()) {
      setError('Write something about Niel first.')
      return
    }
    setError('')
    setStep('closed')
    const tilt = Math.round((Math.random() * 6 - 3) * 10) / 10
    const base = { name, message: message.trim(), color, tilt }
    const placing: Placing = {
      ...base,
      busy: false,
      cancel: () => {
        onPlace(null)
        setStep('write')
      },
      place: async (spot) => {
        onPlace({ ...placing, busy: true })
        try {
          const note = await postNote({ ...base, x: Math.round(spot.x), y: Math.round(spot.y) })
          setMessage('')
          onPosted(note)
        } catch (err) {
          onPlace(null)
          setError((err as Error).message)
          setStep('write')
        }
      },
    }
    onPlace(placing)
  }

  // Esc backs out of whatever step you are in.
  useEffect(() => {
    if (step === 'closed' && !placing) return
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (placing) placing.cancel()
      else close()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [step, placing])

  if (step === 'closed') {
    return placing ? null : (
      <button type="button" onClick={open} className="btn-ember px-5! py-3! text-[0.95rem]!">
        Say something
        <span aria-hidden="true" className="font-mono text-sm">
          +
        </span>
      </button>
    )
  }

  return (
    <div ref={panel} className="compose rounded-[4px] border border-ink bg-cream p-4 shadow-[0_18px_40px_-24px_rgb(22_19_15/0.55)]">
      {step === 'name' && (
        <form onSubmit={submitName} noValidate>
          <label htmlFor={ids.name} className="label mb-2 block">
            Step 1 of 3 · Who are you? <span className="normal-case">(optional)</span>
          </label>
          <input
            id={ids.name}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            autoComplete="given-name"
            autoFocus
            placeholder="Your name, or leave it blank"
            className="w-full border-b border-ink/30 bg-transparent py-1.5 text-base placeholder:text-ink-soft/60 focus:border-ink focus:outline-none"
          />
          {error && <p className="mt-3 text-sm font-medium text-ink">{error}</p>}
          <div className="mt-4 flex items-center justify-between gap-3">
            <button type="button" onClick={close} className="label hover:text-ink">
              Cancel
            </button>
            {/* Same label the whole time: the name step never looks like it is checking anything. */}
            <button type="submit" aria-disabled={busy} className="btn-ember">
              Next →
            </button>
          </div>
        </form>
      )}

      {step === 'write' && (
        <form onSubmit={submitNote} noValidate>
          <label htmlFor={ids.message} className="label mb-2 flex justify-between">
            <span>Step 2 of 3 · About Niel</span>
            <span aria-live="polite">
              {message.length > MAX - 300 ? `${message.length}/${MAX}` : ''}
            </span>
          </label>
          <textarea
            id={ids.message}
            value={message}
            onChange={(e) => setMessage(e.target.value.slice(0, MAX))}
            rows={5}
            autoFocus
            required
            placeholder="What is Niel like? How you know him, what he is good at, a story…"
            className="w-full resize-none rounded-[2px] border border-ink/25 bg-transparent p-2 text-base leading-snug placeholder:text-ink-soft/60 focus:border-ink focus:outline-none"
          />
          <fieldset className="mt-3 flex items-center gap-2">
            <legend className="label mr-2 float-left">Paper</legend>
            {NOTE_COLORS.map((c) => (
              <label key={c} className={`swatch note-${c} ${color === c ? 'is-on' : ''}`} title={COLOR_LABEL[c]}>
                <input type="radio" name="color" value={c} checked={color === c} onChange={() => setColor(c)} className="sr-only" />
                <span className="sr-only">{COLOR_LABEL[c]}</span>
              </label>
            ))}
          </fieldset>
          {error && <p className="mt-3 text-sm font-medium text-ink">{error}</p>}
          <div className="mt-4 flex items-center justify-between gap-3">
            <button type="button" onClick={() => setStep('name')} className="label hover:text-ink">
              ← {name}
            </button>
            <button type="submit" className="btn-ember">
              Choose a spot →
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
