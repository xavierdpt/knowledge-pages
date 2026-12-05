import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The published viewer, built into docs/app/ and committed with the rest of the site.
// `base: './'` keeps every asset URL relative, so the build works both at
// xavierdpt.github.io/knowledge-pages/app/ and when docs/ is opened from a file server.
export default defineConfig({
  root: 'site',
  base: './',
  plugins: [react()],
  build: { outDir: '../docs/app', emptyOutDir: true },
});
