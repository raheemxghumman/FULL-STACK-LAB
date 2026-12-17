import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // the browser calls /api on the Vite server, which passes it on to NestJS (so no CORS is needed)
    proxy: { '/api': process.env.API_URL ?? 'http://localhost:3000' },
  },
  test: { environment: 'jsdom', setupFiles: './test/setup.js', globals: true },
});
