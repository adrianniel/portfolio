import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { certificates } from '../data/content'
import type { Certificate } from '../data/content'
import { images } from '../data/images'
import { fallbackSrc, srcSet } from '../lib/img'
import { prefersReducedMotion } from '../lib/useInView'
import { to } from '../lib/router'
import { DrawImage } from './DrawImage'
import { View } from './View'

// macOS/iOS-like: a quick, soft zoom out of the icon, and an easy glide back.
const OPEN = { duration: 560, easing: 'cubic-bezier(0.2, 0.9, 0.25, 1)' }
const CLOSE = { duration: 540, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' }

/**
 * The transform that puts the panel's picture exactly over the thumbnail.
 * Origin top-left; one uniform scale so the certificate never squashes.
 */
function fromThumb(panel: HTMLElement, img: HTMLElement, thumb: HTMLElement) {
  const p = panel.getBoundingClientRect()
  const i = img.getBoundingClientRect()
  const t = thumb.getBoundingClientRect()
  const s = t.width / i.width
  const x = t.left - p.left - (i.left - p.left) * s
  const y = t.top - p.top - (i.top - p.top) * s
  return `translate(${x}px, ${y}px) scale(${s})`
}

const scaleTo = (img: HTMLElement, thumb: HTMLElement) => thumb.getBoundingClientRect().width / img.getBoundingClientRect().width

export function Certificates() {
  const dialog = useRef<HTMLDialogElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const picture = useRef<HTMLImageElement>(null)
  const meta = useRef<HTMLDivElement>(null)
  const thumb = useRef<HTMLElement | null>(null)
  const closing = useRef(false)
  // Was the last input a key press? Then focus goes back to the thumbnail
  // with its ring; after a tap or click it goes back quietly, with no ring.
  const byKeys = useRef(false)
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
  const [open, setOpen] = useState<Certificate | null>(null)

  const show = (cert: Certificate, from: HTMLElement) => {
    thumb.current = from
    setOpen(cert)
  }

  // Opens once the certificate is rendered: zoom up out of its thumbnail.
  useLayoutEffect(() => {
    const d = dialog.current
    if (!open || !d || d.open) return
    d.classList.remove('is-closing')
    d.showModal()
    const t = thumb.current
    if (!t || !panel.current || !picture.current || prefersReducedMotion()) return
    const start = fromThumb(panel.current, picture.current, t)
    t.style.visibility = 'hidden' // lifted out of the grid while it is open
    panel.current.animate(
      [
        { transform: start, opacity: 0.7, borderRadius: '6px' },
        { transform: 'none', opacity: 1, borderRadius: '2px' },
      ],
      OPEN,
    )
    meta.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 280, fill: 'backwards' })
  }, [open])

  const close = () => {
    const d = dialog.current
    if (!d?.open || closing.current) return
    const t = thumb.current
    const done = () => {
      closing.current = false
      d.close()
      d.classList.remove('is-closing')
      if (t) t.style.visibility = ''
      const button = t?.closest('button')
      if (!button) return
      if (byKeys.current) button.focus({ preventScroll: true })
      else {
        button.focus({ preventScroll: true, focusVisible: false } as FocusOptions)
        // Browsers that ignore focusVisible would still draw the ring.
        if (button.matches(':focus-visible')) button.blur()
      }
    }
    if (!t || !panel.current || !picture.current || prefersReducedMotion()) return done()
    closing.current = true
    d.classList.add('is-closing')
    // The thumbnail is back in its spot right away (under the fading backdrop),
    // so the certificate can land on it and dissolve into it: no pop at the end.
    t.style.visibility = ''
    meta.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' })
    const paper = getComputedStyle(panel.current).backgroundColor
    const end = fromThumb(panel.current, picture.current, t)
    const s = scaleTo(picture.current, t)
    const anim = panel.current.animate(
      [
        { transform: 'none', opacity: 1, backgroundColor: paper, boxShadow: '0 40px 90px -30px rgb(0 0 0 / 0.6)', borderRadius: '2px' },
        // The paper frame and shadow melt away as it shrinks...
        { opacity: 1, backgroundColor: 'rgb(0 0 0 / 0)', boxShadow: '0 0 0 0 rgb(0 0 0 / 0)', offset: 0.55 },
        // ...and it fades into the thumbnail over the last stretch.
        { opacity: 0.9, offset: 0.8 },
        { transform: end, opacity: 0, backgroundColor: 'rgb(0 0 0 / 0)', boxShadow: '0 0 0 0 rgb(0 0 0 / 0)', borderRadius: `${3 / s}px` },
      ],
      { ...CLOSE, fill: 'forwards' },
    )
    anim.onfinish = () => {
      done()
      anim.cancel()
    }
  }

  return (
    <View
      number="03"
      kicker="Certificates"
      title="Receipts, in case you need them."
      say="Proof he did the homework."
      next={{ label: 'Contact', href: to({ name: 'contact' }) }}
    >
      <ul className="grid gap-x-8 gap-y-14 sm:grid-cols-2">
        {certificates.map((cert) => (
          <li key={cert.image}>
            <button
              type="button"
              onClick={(e) => show(cert, e.currentTarget.querySelector<HTMLElement>('[data-cert-thumb]') ?? e.currentTarget)}
              className="group block w-full text-left"
              aria-label={`View certificate: ${cert.title}, ${cert.issuer}`}
            >
              <div data-cert-thumb>
                <DrawImage
                  image={cert.image}
                  alt=""
                  sizes="(min-width: 640px) 23rem, calc(100vw - 2.5rem)"
                  duration={1500}
                  className="rounded-[3px] ring-1 ring-ink/15 transition-[box-shadow,translate] duration-500 ease-out-expo group-hover:-translate-y-0.5 group-hover:ring-ink/40"
                />
              </div>
              <span className="label mt-4 flex justify-between">
                <span>{cert.issuer}</span>
                <span>{cert.date}</span>
              </span>
              <span
                data-say={cert === certificates[0] ? 'Tap one to see it up close.' : undefined}
                data-perch="text"
                className="mt-2 block text-lg leading-snug"
              >
                {cert.title}
              </span>
              <span className="mt-1 block text-sm text-ink-soft">{cert.detail}</span>
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialog}
        onClose={() => setOpen(null)}
        onCancel={(e) => {
          // Esc: close with the same zoom back into the thumbnail.
          e.preventDefault()
          close()
        }}
        onClick={(e) => e.target === e.currentTarget && close()}
        aria-label={open ? `${open.title} certificate` : 'Certificate'}
        className="cert-dialog m-auto w-[min(64rem,calc(100vw-2rem))] max-w-none overflow-visible bg-transparent p-0"
      >
        {open && (
          <div
            ref={panel}
            className="origin-top-left rounded-[2px] bg-cream p-3 shadow-[0_40px_90px_-30px_rgb(0_0_0/0.6)] will-change-transform sm:p-4"
          >
            <picture>
              <source type="image/avif" srcSet={srcSet(open.image, 'avif')} sizes="64rem" />
              <source type="image/webp" srcSet={srcSet(open.image, 'webp')} sizes="64rem" />
              <img
                ref={picture}
                src={fallbackSrc(open.image)}
                alt={`${open.title} certificate from ${open.issuer}, issued ${open.date}, awarded to Niel Adrian Garig`}
                width={images[open.image].width}
                height={images[open.image].height}
                className="block h-auto max-h-[78vh] w-full object-contain"
              />
            </picture>
            <div ref={meta} className="mt-3 flex flex-wrap items-center justify-between gap-3 px-1">
              <p className="label">
                {open.issuer} · {open.date}
              </p>
              <div className="flex items-center gap-5">
                {open.verify && (
                  <a
                    href={open.verify}
                    target="_blank"
                    rel="noopener"
                    className="text-sm underline decoration-ink/30 underline-offset-4 hover:decoration-ink"
                  >
                    Verify <span aria-hidden="true">↗</span>
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                )}
                <button type="button" onClick={close} className="label hover:text-ink" autoFocus>
                  Close ✕
                </button>
              </div>
            </div>
          </div>
        )}
      </dialog>
    </View>
  )
}
