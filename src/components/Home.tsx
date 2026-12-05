import { projects } from '../data/content'
import { to } from '../lib/router'
import { PinnedPhoto } from './PinnedPhoto'
import { FeaturedProjects } from './FeaturedProjects'
import { Contributions } from './Contributions'
import { TypingStats } from './TypingStats'

export function Home() {
  const live = projects.filter((p) => p.status === 'Live').length

  return (
    <article aria-labelledby="home-title">
      {/* Phone: intro, photo, featured. Wider: intro and featured on the left, photo on the right. */}
      <div className="grid gap-10 sm:grid-cols-[1fr_13rem] sm:items-start sm:gap-x-12 sm:gap-y-0">
        <div className="@container sm:col-start-1 sm:row-start-1">
          <p className="label mb-6">00 — Full-stack developer · Bohol, PH</p>
          <h1
            id="home-title"
            data-say="This is Niel's place. Have a look around!"
            data-perch="text"
            className="font-dot text-[clamp(3.4rem,10vw,6.25rem)] leading-[0.88] font-black tracking-[-0.03em]"
          >
            Niel <span className="sm:block xl:inline">Adrian</span>
          </h1>
          <p className="font-display mt-9 text-left text-[clamp(1.1rem,7.2cqi,2.1rem)] leading-[1.12] tracking-[-0.012em]">
            {/* Three lines, broken where the sentence breathes. */}
            <span className="block whitespace-nowrap">I enjoy figuring things out,</span>
            <span className="block whitespace-nowrap">solving problems, and turning</span>
            <span className="block whitespace-nowrap">ideas into something real.</span>
          </p>
        </div>

        <PinnedPhoto className="mx-auto w-52 sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:mt-8 sm:w-full xl:-translate-x-14" />

        <FeaturedProjects className="max-w-[32rem] sm:col-start-1 sm:row-start-2 sm:mt-10" />
      </div>

      <dl
        data-say={`${projects.length} projects, ${live} of them live!`}
        className="mt-16 grid grid-cols-3 border-y border-ink/15 py-6"
      >
        <div>
          <dt className="label">Projects</dt>
          <dd className="font-dot mt-2 text-4xl leading-none font-black">{projects.length}</dd>
        </div>
        <div>
          <dt className="label">Live</dt>
          <dd className="font-dot mt-2 text-4xl leading-none font-black">{live}</dd>
        </div>
        <div>
          <dt className="label">Based in</dt>
          <dd className="font-dot mt-2 text-4xl leading-none font-black">Bohol</dd>
        </div>
      </dl>

      <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3">
        <a
          href={to({ name: 'about' })}
          data-say="Click here and follow me!"
          data-perch="center"
          className="group inline-flex items-center gap-2 rounded-full border border-ink px-5 py-3 text-[0.95rem] font-medium transition-colors hover:bg-ink hover:text-cream"
        >
          Start the tour
          <span aria-hidden="true" className="transition-transform duration-500 ease-out-expo group-hover:translate-x-1">
            →
          </span>
        </a>
        <a href={to({ name: 'work' })} className="text-[0.95rem] underline decoration-ink/30 underline-offset-4 hover:decoration-ink">
          or skip to the projects
        </a>
      </div>

      <Contributions className="mt-16" />
      <TypingStats className="mt-16" />
    </article>
  )
}
