import { useId, useRef } from 'react'
import { images } from '../data/images'
import { fallbackSrc, srcSet } from '../lib/img'
import { useWindSway } from '../lib/wind'

/**
 * Niel's photo as a print pinned to a board: white border, a slight tilt and
 * curl, a soft shadow, and a pushpin in the top-right corner. The print hangs
 * from the pin, so it can swing around it (see useWindSway).
 */
export function PinnedPhoto({ className = '' }: { className?: string }) {
  const root = useRef<HTMLElement>(null)
  const swing = useRef<HTMLDivElement>(null)
  useWindSway(root, swing)
  const id = useId().replace(/:/g, '')

  return (
    <figure ref={root} data-flyby className={`pinned ${className}`}>
      <div ref={swing} className="pinned-swing">
        {/*
          Its shadow on the board, behind it. A real one is crisp where the
          paper touches the board (at the pin) and grows softer, wider and
          further off the further the paper stands away (the far corner): two
          blurs of the same shape, blended from one to the other. Drawn inside
          an SVG, so no CSS filter sits on a transformed layer (iPhones
          sometimes misdrew that after scrolling).
        */}
        <svg className="pinned-shadow" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
          <defs>
            <filter id={`${id}-near`} x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="0.9" />
            </filter>
            <filter id={`${id}-far`} x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="5" />
            </filter>
            {/* White near the pin (top-right), black at the far corner (bottom-left). */}
            <linearGradient id={`${id}-fade`} x1="0.9" y1="0" x2="0.1" y2="1">
              <stop offset="0" stopColor="#fff" />
              <stop offset="0.75" stopColor="#000" />
            </linearGradient>
            <linearGradient id={`${id}-fade-far`} x1="0.9" y1="0" x2="0.1" y2="1">
              <stop offset="0" stopColor="#000" />
              <stop offset="0.75" stopColor="#fff" />
            </linearGradient>
            <mask id={`${id}-near-mask`} maskUnits="userSpaceOnUse" x="-30" y="-30" width="160" height="160">
              <rect x="-30" y="-30" width="160" height="160" fill={`url(#${id}-fade)`} />
            </mask>
            <mask id={`${id}-far-mask`} maskUnits="userSpaceOnUse" x="-30" y="-30" width="160" height="160">
              <rect x="-30" y="-30" width="160" height="160" fill={`url(#${id}-fade-far)`} />
            </mask>
          </defs>
          {/* Soft and further off at the far corner: the shape turns a little more around the pin. */}
          <rect
            className="pinned-shadow-shape"
            x="2.5"
            y="4.5"
            width="100"
            height="100"
            transform="rotate(-3 85 3.5)"
            filter={`url(#${id}-far)`}
            mask={`url(#${id}-far-mask)`}
          />
          {/* Crisp and close where the paper meets the board. */}
          <rect
            className="pinned-shadow-shape"
            x="0.6"
            y="1"
            width="100"
            height="100"
            transform="rotate(-0.8 85 3.5)"
            filter={`url(#${id}-near)`}
            mask={`url(#${id}-near-mask)`}
          />
        </svg>
        <div className="pinned-print">
          {/* Shown straight away: no rebuild effect on the portrait. */}
          <picture>
            <source type="image/avif" srcSet={srcSet('niel-photo', 'avif')} sizes="(min-width: 640px) 13rem, 12rem" />
            <source type="image/webp" srcSet={srcSet('niel-photo', 'webp')} sizes="(min-width: 640px) 13rem, 12rem" />
            <img
              src={fallbackSrc('niel-photo')}
              alt="Niel Adrian Garig, smiling, in a dark sweater"
              width={images['niel-photo'].width}
              height={images['niel-photo'].height}
              fetchPriority="high"
              decoding="async"
              className="pinned-picture block w-full object-cover object-[50%_35%]"
            />
          </picture>
        </div>
        {/* The pushpin, with its shadow falling on the paper. */}
        <span className="pinned-pin" data-say="That's Niel. He built everything here." data-perch="center">
          <svg viewBox="0 0 28 28" width="26" height="26" aria-hidden="true">
            <ellipse className="pin-shadow" cx="17" cy="19" rx="6.5" ry="3.2" />
            <path className="pin-needle" d="M13.4 15.2 15.6 21" />
            <circle className="pin-head" cx="12.5" cy="11.5" r="6.2" />
            <circle className="pin-shine" cx="10.4" cy="9.4" r="1.9" />
          </svg>
        </span>
      </div>
    </figure>
  )
}
