import { lazy, Suspense } from 'react'
import { About } from './components/About'
import { Certificates } from './components/Certificates'
import { Contact } from './components/Contact'
import { Footer } from './components/Footer'
import { Guide } from './components/Guide'
import { Home } from './components/Home'
import { Sidebar } from './components/Sidebar'
import { ThemeToggle } from './components/ThemeToggle'
import { Work } from './components/Work'
import { usePresenceReporter } from './lib/presence'
import { keyOf, sectionOf, useRoute } from './lib/router'
import { useRouteEffects } from './lib/useRouteEffects'

// The pinboard (and its realtime code) loads only when someone opens it.
const Board = lazy(() => import('./components/Board'))

function App() {
  const route = useRoute()
  usePresenceReporter(sectionOf(route))
  useRouteEffects(route)

  const view = {
    home: <Home />,
    about: <About />,
    work: <Work slug={route.name === 'project' ? route.slug : undefined} />,
    certificates: <Certificates />,
    contact: <Contact />,
    board: (
      <Suspense fallback={<p className="label">Loading the board…</p>}>
        <Board />
      </Suspense>
    ),
  }[sectionOf(route)]
  const wide = sectionOf(route) === 'board'

  return (
    <div className="grain min-h-dvh">
      <a
        href="#main"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('main')?.focus()
        }}
        className="label sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-cream focus:p-2"
      >
        Skip to content
      </a>
      <div className="mx-auto max-w-[78rem] lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
        <Sidebar route={route} />
        <main
          id="main"
          tabIndex={-1}
          className={`min-w-0 focus:outline-none ${wide ? '' : 'px-5 pt-10 pb-24 sm:px-10 sm:pb-16 lg:px-16 lg:pt-20'}`}
        >
          <div key={keyOf(route)} id="view" className={wide ? '' : 'view-in max-w-[46rem]'}>
            {view}
          </div>
          {!wide && <Footer />}
        </main>
      </div>
      {/* Day/night switch, top-right on large screens (phones have it in the top bar). */}
      <div className="fixed top-6 right-6 z-40 hidden lg:block">
        <ThemeToggle className="bg-cream/70 backdrop-blur-sm" />
      </div>
      <Guide section={sectionOf(route)} routeKey={keyOf(route)} />
    </div>
  )
}

export default App
