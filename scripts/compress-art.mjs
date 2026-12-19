// Zmniejsza grafiki z public/art do WebP 160 px (ImageMagick `convert`) i aktualizuje ścieżki w public/data/art.json.
// Portrety klas: oryginalne portrety wyboru postaci z Wiki („Postać_<Klasa>_Mężczyzna/Kobieta”).
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync, copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../', import.meta.url).pathname;
const artDir = join(root, 'public/art');
const walk = dir => readdirSync(dir).flatMap(name => { const path = join(dir, name); return statSync(path).isDirectory() ? walk(path) : [path]; });

// Portrety klas z kandydatów pobranych przez fetch-original-art.mjs.
const reportPath = join(root, 'docs/icons/art-report.json');
const classes = {};
if (existsSync(reportPath)) {
  const report = JSON.parse(readFileSync(reportPath, 'utf8'));
  mkdirSync(join(artDir, 'classes'), { recursive: true });
  for (const [name, slug] of [['Wojownik', 'wojownik'], ['Ninja', 'ninja'], ['Sura', 'sura'], ['Szaman', 'szaman']]) {
    for (const [gender, suffix] of [['Mężczyzna', 'm'], ['Kobieta', 'k']]) {
      const found = (report.classCandidates?.[name] ?? []).find(row => row.source === `Postać_${name}_${gender}.png`);
      if (found && existsSync(join(root, found.file))) copyFileSync(join(root, found.file), join(artDir, 'classes', `${slug}-${suffix}.png`));
    }
    classes[name] = `art/classes/${slug}-m.webp`;
  }
}

for (const file of walk(artDir)) {
  if (!/\.(png|jpe?g|gif)$/i.test(file)) continue;
  const out = file.replace(/\.(png|jpe?g|gif)$/i, '.webp');
  execFileSync('convert', [`${file}[0]`, '-resize', '160x160>', '-strip', '-quality', '80', out]);
  rmSync(file);
}

const mapPath = join(root, 'public/data/art.json');
const data = JSON.parse(readFileSync(mapPath, 'utf8'));
for (const kind of ['mobs', 'npcs', 'maps', 'pets', 'classes']) {
  data[kind] = Object.fromEntries(Object.entries(data[kind] ?? {}).map(([name, path]) => [name, path.replace(/\.(png|jpe?g|gif)$/i, '.webp')]));
}
if (Object.keys(classes).length) data.classes = classes;
for (const kind of ['mobs', 'npcs', 'maps', 'pets', 'classes']) {
  data[kind] = Object.fromEntries(Object.entries(data[kind]).filter(([, path]) => existsSync(join(root, 'public', path))));
}
data.meta = { ...(data.meta ?? {}), format: 'webp 160 px', counts: Object.fromEntries(['mobs', 'npcs', 'maps', 'pets', 'classes'].map(kind => [kind, Object.keys(data[kind]).length])) };
writeFileSync(mapPath, JSON.stringify(data));
console.log('art.json', data.meta.counts);
