import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Project } from '../data/content'
import { prefersReducedMotion } from '../lib/useInView'

type Video = NonNullable<Project['videos']>[number]
type Kind = 'video' | 'photo'

// The same motion as the certificate viewer: a soft zoom out of the
// thumbnail, and an easy glide back into it.
const OPEN = { duration: 560, easing: 'cubic-bezier(0.2, 0.9, 0.25, 1)' }
const CLOSE = { duration: 540, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' }

/** The transform that puts the panel's video exactly over the thumbnail (one uniform scale). */
function fromThumb(panel: HTMLElement, video: HTMLElement, thumb: HTMLElement) {
  const p = panel.getBoundingClientRect()
  const v = video.getBoundingClientRect()
  const t = thumb.getBoundingClientRect()
  const s = t.width / v.width
  const x = t.left - p.left - (v.left - p.left) * s
  const y = t.top - p.top - (v.top - p.top) * s
  return { transform: `translate(${x}px, ${y}px) scale(${s})`, scale: s }
}

/** Fetches the first part of a video (its index and first seconds) so pressing play starts sooner. */
const warmed = new Set<string>()
function warm(src: string) {
  if (warmed.has(src)) return
  warmed.add(src)
  void fetch(src, { headers: { Range: 'bytes=0-1048575' } }).catch(() => warmed.delete(src))
}

function PlayMark() {
  return (
    <span
      aria-hidden="true"
      className="absolute top-1/2 left-1/2 grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-cream/90 text-ink shadow-[0_6px_18px_-6px_rgb(0_0_0/0.5)] transition-transform duration-500 ease-out-expo group-hover:scale-110"
    >
      <svg viewBox="0 0 24 24" className="ml-0.5 size-4" fill="currentColor">
        <path d="M7 4.5v15l12.5-7.5Z" />
      </svg>
    </span>
  )
}

/**
 * A project's videos as small thumbnails. Pressing one zooms it up out of
 * its thumbnail, like the certificates, and starts playing; closing glides it
 * back. Nothing is downloaded until a thumbnail is pressed.
 */
export function ProjectVideos({ videos, kind = 'video', heading }: { videos: Video[]; kind?: Kind; heading?: string }) {
  const photo = kind === 'photo'
  const id = photo ? 'project-photos' : 'project-videos'
  const dialog = useRef<HTMLDialogElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const player = useRef<HTMLVideoElement & HTMLImageElement>(null)
  const meta = useRef<HTMLDivElement>(null)
  const thumb = useRef<HTMLElement | null>(null)
  const closing = useRef(false)
  const byKeys = useRef(false)
  const [open, setOpen] = useState<Video | null>(null)

  // After a tap or click, focus goes back to the thumbnail without a ring.
  useEffect(() => {
    const keys = () => (byKeys.current = true)
    const pointer = () => (byKeys.current = false)
    document.addEventListener('keydown', keys, true)
    document.addEventListener('pointerdown', pointer, true)
    return () => {
      document.removeEventListener('keydown', keys, true)
      document.removeEventListener('pointerdown', pointer, true)
    }
  }, [])

  // Opens once the player is rendered: zoom up out of the thumbnail, and play.
  useLayoutEffect(() => {
    const d = dialog.current
    if (!open || !d || d.open) return
    d.classList.remove('is-closing')
    d.showModal()
    if (!photo) void player.current?.play().catch(() => undefined)
    const t = thumb.current
    if (!t || !panel.current || !player.current || prefersReducedMotion()) return
    const { transform } = fromThumb(panel.current, player.current, t)
    t.style.visibility = 'hidden'
    panel.current.animate(
      [
        { transform, opacity: 0.7, borderRadius: '6px' },
        { transform: 'none', opacity: 1, borderRadius: '3px' },
      ],
      OPEN,
    )
    meta.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 280, fill: 'backwards' })
  }, [open])

  const close = () => {
    const d = dialog.current
    if (!d?.open || closing.current) return
    if (!photo) player.current?.pause()
    const t = thumb.current
    const done = () => {
      closing.current = false
      // Stop the download too, not just the sound.
      const v = player.current
      if (v && !photo) {
        v.removeAttribute('src')
        v.load()
      }
      d.close()
      d.classList.remove('is-closing')
      if (t) t.style.visibility = ''
      const button = t?.closest('button')
      if (!button) return
      if (byKeys.current) button.focus({ preventScroll: true })
      else {
        button.focus({ preventScroll: true, focusVisible: false } as FocusOptions)
        if (button.matches(':focus-visible')) button.blur()
      }
    }
    if (!t || !panel.current || !player.current || prefersReducedMotion()) return done()
    closing.current = true
    d.classList.add('is-closing')
    t.style.visibility = ''
    meta.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' })
    const { transform, scale } = fromThumb(panel.current, player.current, t)
    const anim = panel.current.animate(
      [
        { transform: 'none', opacity: 1, borderRadius: '3px' },
        { opacity: 0.9, offset: 0.8 },
        { transform, opacity: 0, borderRadius: `${3 / scale}px` },
      ],
      { ...CLOSE, fill: 'forwards' },
    )
    anim.onfinish = () => {
      done()
      anim.cancel()
    }
  }

  return (
    <section aria-labelledby={id} className="mt-16">
      <h2 id={id} className="label mb-4" data-say={photo ? 'How it got built. Tap one!' : 'Press play! He made these.'} data-perch="text">
        {heading ?? (videos.length === 1 ? 'Video' : 'Videos')}
      </h2>
      <ul className="flex flex-wrap items-start gap-x-6 gap-y-8">
        {videos.map((v) => (
          <li key={v.src} className={v.portrait ? (photo ? 'w-[8.5rem]' : 'w-[7.5rem]') : 'w-[15rem]'}>
            <button
              type="button"
              onClick={(e) => {
                thumb.current = e.currentTarget.querySelector<HTMLElement>('[data-video-thumb]') ?? e.currentTarget
                setOpen(v)
              }}
              // Pointing at it (or touching it) starts fetching the start of the video already.
              onPointerEnter={() => !photo && warm(v.src)}
              onPointerDown={() => !photo && warm(v.src)}
              className="group block w-full text-left"
              aria-label={photo ? `View photo: ${v.title}` : `Play video: ${v.title}`}
            >
              <span
                data-video-thumb
                className={`relative block overflow-hidden rounded-[3px] bg-ink/10 ring-1 ring-ink/15 transition-[box-shadow,translate] duration-500 ease-out-expo group-hover:-translate-y-0.5 group-hover:ring-ink/40 ${v.portrait ? (photo ? 'aspect-[3/4]' : 'aspect-[9/16]') : 'aspect-video'}`}
              >
                <img src={v.poster} alt="" loading="lazy" decoding="async" className="block size-full object-cover" />
                {!photo && <PlayMark />}
              </span>
              <span className="mt-3 block text-[0.95rem] leading-snug">{v.title}</span>
              {v.note && <span className="mt-0.5 block text-sm leading-snug text-ink-soft">{v.note}</span>}
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialog}
        onClose={() => setOpen(null)}
        onCancel={(e) => {
          // Esc: the same glide back into the thumbnail.
          e.preventDefault()
          close()
        }}
        onClick={(e) => e.target === e.currentTarget && close()}
        aria-label={open ? `${photo ? 'Photo' : 'Video'}: ${open.title}` : photo ? 'Photo' : 'Video'}
        className={`cert-dialog m-auto max-w-none overflow-visible bg-transparent p-0 ${
          open?.portrait ? (photo ? 'w-[min(calc(82dvh*3/4),calc(100vw-2rem))]' : 'w-[min(calc(82dvh*9/16),calc(100vw-2rem))]') : 'w-[min(64rem,calc(100vw-2rem))]'
        }`}
      >
        {open && (
          <div ref={panel} className="origin-top-left will-change-transform">
            {photo ? (
              <img
                ref={player}
                key={open.src}
                src={open.src}
                alt={open.title}
                className="block aspect-[3/4] w-full rounded-[3px] bg-black object-cover shadow-[0_40px_90px_-30px_rgb(0_0_0/0.6)]"
              />
            ) : (
              <video
                ref={player}
                key={open.src}
                src={open.src}
                poster={open.poster}
                controls
                playsInline
                preload="auto"
                className={`block w-full rounded-[3px] bg-black shadow-[0_40px_90px_-30px_rgb(0_0_0/0.6)] ${open.portrait ? 'aspect-[9/16]' : 'aspect-video'}`}
              />
            )}
            {/* Fixed light text: the dimmed room behind is dark in either theme. */}
            <div ref={meta} className="mt-3 flex flex-wrap items-center justify-between gap-3 px-1">
              <p className="label text-[#f2ebdc]/80!">
                {open.title}
                {photo && open.note ? ` · ${open.note}` : ''}
              </p>
              <button type="button" onClick={close} className="label text-[#f2ebdc]/80! hover:text-[#f2ebdc]!" autoFocus>
                Close ✕
              </button>
            </div>
          </div>
        )}
      </dialog>
    </section>
  )
}
