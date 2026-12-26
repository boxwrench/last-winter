import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: './',
  // This computer only. A Quest reaches it over USB with `adb reverse` (see README).
  server: { port: 5175, strictPort: true, host: '127.0.0.1' },
  test: { include: ['src/**/*.test.ts'] },
})
