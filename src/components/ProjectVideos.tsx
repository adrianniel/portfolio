import { useRef } from 'react'
import type { SyntheticEvent } from 'react'
import type { Project } from '../data/content'

type Video = NonNullable<Project['videos']>[number]

/**
 * A project's videos: plain players with the browser's own controls, a still
 * as the poster, and nothing downloaded until someone presses play. Starting
 * one pauses any other that is playing.
 */
export function ProjectVideos({ videos }: { videos: Video[] }) {
  const list = useRef<HTMLDivElement>(null)
  const portrait = videos.every((v) => v.portrait)

  const onlyOne = (e: SyntheticEvent<HTMLVideoElement>) => {
    for (const other of list.current?.querySelectorAll('video') ?? []) if (other !== e.currentTarget) other.pause()
  }

  return (
    <section aria-labelledby="project-videos" className="mt-16">
      <h2 id="project-videos" className="label mb-4" data-say="Press play! He made these." data-perch="text">
        {videos.length === 1 ? 'Video' : 'Videos'}
      </h2>
      <div
        ref={list}
        className={portrait ? 'grid max-w-[34rem] grid-cols-2 gap-4 sm:gap-6' : 'grid gap-8'}
      >
        {videos.map((v) => (
          <figure key={v.src}>
            <video
              src={v.src}
              poster={v.poster}
              controls
              playsInline
              preload="none"
              onPlay={onlyOne}
              className={`block w-full rounded-[3px] bg-ink/5 ring-1 ring-ink/15 ${v.portrait ? 'aspect-[9/16]' : 'aspect-video'}`}
            >
              <a href={v.src}>Watch {v.title}</a>
            </video>
            <figcaption className="mt-3">
              <span className="block text-[0.95rem] leading-snug">{v.title}</span>
              {v.note && <span className="mt-0.5 block text-sm text-ink-soft">{v.note}</span>}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  )
}
