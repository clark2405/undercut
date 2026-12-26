import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Relative base so the build works from any folder, GitHub Pages included.
// Some tests go through whole races, which takes a slow computer more than the usual 5 seconds.
export default defineConfig({ base: './', plugins: [react()], test: { testTimeout: 30_000, hookTimeout: 30_000 } })
