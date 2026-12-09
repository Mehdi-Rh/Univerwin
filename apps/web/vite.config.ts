import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Dev only: the API is reached through the compose nginx, as in production (same origin, cookie).
  server: { proxy: { '^/(admin/)?v1/': 'http://localhost:8080' } },
});
