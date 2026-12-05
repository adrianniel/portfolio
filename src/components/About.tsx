import { stack } from '../data/content'
import { TypingStats } from './TypingStats'
import { Reveal } from './Reveal'
import { View } from './View'
import { to } from '../lib/router'

export function About() {
  return (
    <View number="01" kicker="About" title="A little about me." say="The short version of Niel." next={{ label: 'Projects', href: to({ name: 'work' }) }}>
      <div className="grid gap-12 sm:grid-cols-[1fr_14rem]">
        <div className="space-y-6 text-lg leading-relaxed text-pretty">
          <Reveal>
            Hi! I'm Niel Adrian Garig, a Computer Science student at Bohol Island State University – Bilar Campus
            who enjoys exploring technology, building software, and finding creative ways to solve problems.
          </Reveal>
          <Reveal className="text-ink-soft">
            My interest in technology started with curiosity about how things work and a desire to build things
            myself. That curiosity eventually led me to pursue Computer Science, where I continue to turn that
            interest into practical skills through learning and hands-on projects.
          </Reveal>
          <Reveal className="text-ink-soft">
            I enjoy exploring different areas of software development, learning new technologies, and challenging
            myself with projects that push me beyond what I already know. I'm particularly interested in creating
            practical applications that address real-world needs and make everyday tasks a little easier.
          </Reveal>
          <Reveal className="text-ink-soft">
            I'm still figuring things out, making mistakes, and learning along the way. But that's what makes
            development interesting to me. There's always something new to discover, another problem to solve,
            and another idea worth bringing to life.
          </Reveal>
        </div>

        <dl data-say="His toolbox, front to back." data-perch="text" className="space-y-5">
          {stack.map((g) => (
            <div key={g.group}>
              <dt className="label mb-1.5">{g.group}</dt>
              <dd className="text-[0.95rem] leading-snug">{g.items.join(' · ')}</dd>
            </div>
          ))}
          <TypingStats variant="compact" />
        </dl>
      </div>
    </View>
  )
}
