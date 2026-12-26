import { defineConfig } from 'vite';

export default defineConfig({
  server: { port: 5173, strictPort: true },
  // Babylon registers shaders in module-local stores. Keep its ESM modules
  // together in development so optimized and unoptimized copies cannot diverge.
  optimizeDeps: { noDiscovery: true, include: [] },
  build: { target: 'es2022', chunkSizeWarningLimit: 3500 }
});
