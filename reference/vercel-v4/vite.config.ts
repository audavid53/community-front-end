import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// SERVER_PORT / CLIENT_PORT let a second copy of the dev stack run beside the first.
const api = `http://localhost:${process.env.SERVER_PORT ?? 3001}`;

export default defineConfig({
  plugins: [react()],
  server: {
    port: Number(process.env.CLIENT_PORT ?? 5173),
    // Generated art and ZIP exports can be locked while being written on Windows.
    // They remain available as static files; changing them does not need app HMR.
    watch: { ignored: ['**/*.zip', '**/handoff/**', '**/art-work/**'] },
    proxy: {
      '/socket.io': { target: api, ws: true },
      '/dev': { target: api },
    },
  },
});
