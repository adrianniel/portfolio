import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import type { Plugin } from 'vite'

/** In development, serve the Vercel functions in api/ from the dev server too. */
function devApi(): Plugin {
  return {
    name: 'dev-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api/contributions', async (_req, res) => {
        const mod = await server.ssrLoadModule('/api/contributions.ts')
        const response: Response = await mod.GET()
        res.statusCode = response.status
        res.setHeader('Content-Type', 'application/json')
        res.end(await response.text())
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  // Relative asset paths, so the build works on GitHub Pages (/portfolio/) or any root.
  base: './',
  plugins: [react(), tailwindcss(), devApi()],
})
