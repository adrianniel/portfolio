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
      for (const name of ['contributions', 'typing']) {
        server.middlewares.use(`/api/${name}`, async (_req, res) => {
          const mod = await server.ssrLoadModule(`/api/${name}.ts`)
          const response: Response = await mod.GET()
          res.statusCode = response.status
          res.setHeader('Content-Type', 'application/json')
          res.end(await response.text())
        })
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  // Served from the root on Vercel, so pages at /projects/… find /assets and /img.
  base: '/',
  plugins: [react(), tailwindcss(), devApi()],
})
