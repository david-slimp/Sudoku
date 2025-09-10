import { defineConfig } from "vite";
import { fileURLToPath, URL } from 'url';

export default defineConfig({
  base: './',
  server: {
    port: 8080,
    strictPort: true,
    open: true
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  }
});
