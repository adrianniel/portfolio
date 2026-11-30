import { profile } from '../data/content'
import { socials } from '../data/socials'

function Icon({ d, className = 'size-[1.05rem]' }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
      <path d={d} />
    </svg>
  )
}

/** A compact row of icons: every social, then email. For the sidebar and the menu. */
export function SocialIcons({ className = '', large = false }: { className?: string; large?: boolean }) {
  const item =
    (large ? 'size-10 ' : 'size-7 ') +
    'grid place-items-center rounded-full text-ink-soft transition-colors hover:bg-ink/[0.06] hover:text-ember focus-visible:text-ember'
  return (
    <ul className={`-mx-1.5 flex flex-nowrap items-center ${className}`} aria-label="Find Niel elsewhere">
      {socials.map((s) => (
        <li key={s.id}>
          <a href={s.href} target="_blank" rel="noopener me" className={item} aria-label={`${s.name} (opens in a new tab)`} title={s.name}>
            <Icon d={s.icon} />
          </a>
        </li>
      ))}
      <li>
        <a href={`mailto:${profile.email}`} className={item} aria-label="Email" title="Email">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[1.1rem]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
            <rect x="2.5" y="5" width="19" height="14" rx="1.5" />
            <path d="m3.5 6.5 8.5 6.5 8.5-6.5" />
          </svg>
        </a>
      </li>
    </ul>
  )
}

/** The full list, with names and handles, for the Contact page. */
export function SocialList() {
  return (
    <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
      {socials.map((s) => (
        <li key={s.id}>
          <a
            href={s.href}
            target="_blank"
            rel="noopener me"
            className="group flex items-center gap-3.5 border-b border-ink/10 py-3.5 transition-colors hover:border-ink/40"
          >
            <Icon d={s.icon} className="size-5 shrink-0 text-ink-soft transition-colors group-hover:text-ember" />
            <span className="min-w-0 flex-1">
              <span className="block leading-tight">{s.name}</span>
              <span className="block truncate text-sm text-ink-soft">{s.handle}</span>
            </span>
            <span
              aria-hidden="true"
              className="font-mono text-sm text-ink-soft transition-transform duration-500 ease-out-expo group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-ember"
            >
              ↗
            </span>
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </li>
      ))}
    </ul>
  )
}
