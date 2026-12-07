import { cpSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { writeOfflineIndex } from './scripts/offline.mjs';

export default defineConfig({
  base: './',
  build: { assetsDir: 'bundles' },
  plugins: [{
    name: 'copy-static-studio-assets',
    writeBundle({ dir }, bundle) {
      // Customizable image paths and the web manifest rely on stable URLs.
      for (const name of ['assets', 'manifest.webmanifest', 'sw.js']) {
        cpSync(new URL(name, import.meta.url), resolve(dir, name), { recursive: true });
      }
      writeOfflineIndex(dir,Object.keys(bundle).filter(file => file.startsWith('bundles/')));
      writeOfflineIndex('.', ['app.js','data.js','graphs.js','media.js','presentation.js','editor.js','style.css']);
    },
  }],
  server: { allowedHosts: ['terminal.local'] },
});
