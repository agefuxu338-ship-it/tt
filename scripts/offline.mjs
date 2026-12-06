import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

export function writeOfflineIndex(dir, entryFiles) {
  function contents(relative) {
    return readdirSync(resolve(dir, relative), {withFileTypes:true}).flatMap(item => {
      const file = relative + '/' + item.name;
      return item.isDirectory() ? contents(file) : [file];
    });
  }
  const files = [...entryFiles, 'index.html', 'manifest.webmanifest', ...contents('assets')].sort();
  const hash = createHash('sha256');
  for (const file of files) hash.update(file).update(readFileSync(resolve(dir, file)));
  const version = hash.digest('hex').slice(0, 20);
  writeFileSync(resolve(dir,'offline-index.js'), 'self.studioShell = ' + JSON.stringify({version,files}, null, 2) + ';\n');
}
