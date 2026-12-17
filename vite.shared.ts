import { defineConfig } from 'vite'
import tailwind from '@tailwindcss/vite'

export const config = (port: number) => defineConfig({
  plugins: [tailwind()],
  resolve: { dedupe: ['react', 'react-dom', 'pixi.js'] },
  server: { host: '127.0.0.1', port, strictPort: true },
  build: { target: 'es2022', manifest: true },
})
