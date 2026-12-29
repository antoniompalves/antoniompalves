import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { readFileSync } from 'node:fs'

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Relative asset paths: the same build works at a domain's root or under a path (e.g. /kataru on cPanel).
  base: './',
  // The build's own version, so an open tab can tell when the server has moved on.
  define: { __APP_VERSION__: JSON.stringify(version) },
})
