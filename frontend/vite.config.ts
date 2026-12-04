/// <reference types="vitest" />
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import fs from 'fs'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf-8'))

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Load env from both config directory (__dirname) and current working directory
  const env = {
    ...loadEnv(mode, __dirname, ''),
    ...loadEnv(mode, process.cwd(), ''),
  }
  const apiUrl = env.VITE_API_URL || process.env.VITE_API_URL

  if (mode === 'production' && apiUrl?.includes('localhost')) {
    throw new Error(
      `[BUILD GUARD ERROR] Production build aborted: VITE_API_URL contains localhost (received: "${apiUrl}"). ` +
      `Remove VITE_API_URL to use the same server via /api, or configure a valid production backend URL.`
    )
  }

  return {
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version || '1.0.0'),
    },
    plugins: [react()],
    server: {
      host: '0.0.0.0',
      port: 5173,
      strictPort: true,
      proxy: {
        '/api': {
          target: 'http://localhost:5010',
          changeOrigin: true,
          secure: false,
        },
      },
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: './src/test/setup.ts',
    },
  }
})
