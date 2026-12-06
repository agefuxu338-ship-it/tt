import { cpSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: { assetsDir: 'bundles' },
  plugins: [{
    name: 'copy-static-studio-assets',
    writeBundle({ dir }) {
      // Customizable image paths and the web manifest rely on stable URLs.
      for (const name of ['assets', 'manifest.webmanifest']) {
        cpSync(new URL(name, import.meta.url), resolve(dir, name), { recursive: true });
      }
    },
  }],
  server: { allowedHosts: ['terminal.local'] },
});
