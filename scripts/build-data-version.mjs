import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const output = 'dist/fr-fantasy';
const files = {};
const digest = value => createHash('sha256').update(value).digest('hex');

async function indexDirectory(relative) {
  const entries = await readdir(path.join(output, relative), { withFileTypes: true });
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
    const file = relative + '/' + entry.name;
    if (entry.isDirectory()) await indexDirectory(file);
    else if (entry.isFile() && file.endsWith('.json')) {
      files['/' + file] = digest(await readFile(path.join(output, file)));
    }
  }
}

await indexDirectory('assets/data');
await writeFile(path.join(output, 'tournament-data-version.json'), JSON.stringify({
  version: digest(JSON.stringify(files)),
  files,
}));
