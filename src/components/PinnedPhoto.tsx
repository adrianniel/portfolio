import { useRef } from 'react'
import { useWindSway } from '../lib/wind'
import { SwarmImage } from './SwarmImage'

/**
 * Niel's photo as a print pinned to a board: white border, a slight tilt and
 * curl, a soft shadow, and a pushpin in the top-right corner. The print hangs
 * from the pin, so it can swing around it (see useWindSway).
 */
export function PinnedPhoto({ className = '' }: { className?: string }) {
  const root = useRef<HTMLElement>(null)
  const swing = useRef<HTMLDivElement>(null)
  useWindSway(root, swing)

  return (
    <figure ref={root} data-flyby className={`pinned ${className}`}>
      <div ref={swing} className="pinned-swing">
        {/* Its shadow on the board, behind it. */}
        <div className="pinned-shadow" aria-hidden="true" />
        <div className="pinned-print">
          <SwarmImage
            image="niel-photo"
            alt="Niel Adrian Garig, smiling, in a dark sweater"
            sizes="(min-width: 640px) 13rem, 12rem"
            priority
            duration={1800}
            className="pinned-picture"
            imgClassName="object-[50%_35%]"
          />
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
