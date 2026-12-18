// Buduje public/data/wiki_icons.json: nazwa przedmiotu (bez „+N”) → ścieżka pliku ikony na oficjalnej
// polskiej Wiki Metin2 (MediaWiki: images/<md5[0]>/<md5[0..1]>/<Plik>.png).
// Same grafiki nie są kopiowane — gra wyświetla je bezpośrednio z serwera Wiki.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const read = path => JSON.parse(readFileSync(new URL(`../public/data/${path}`, import.meta.url), 'utf8'));
const wikiNames = [...new Set(['wiki/items.json', 'wiki/weapons.json', 'wiki/armors.json'].flatMap(path => read(path).map(row => row.name)))];
const norm = text => text.toLowerCase().replace(/-/g, ' ').replace(/\s*\+$/, ' +').replace(/\s+/g, ' ').trim();
const byNorm = new Map(wikiNames.map(name => [norm(name), name]));
const baseName = name => name.replace(/\s*\+\d+$/, '').trim();

/** Nazwa z proto → nazwa strony/pliku Wiki: dokładna, potem rozwinięcie skrótów („Zbr.” → „Zbroja”). */
export function wikiNameFor(name) {
  const key = norm(name);
  if (byNorm.has(key)) return { name: byNorm.get(key), exact: true };
  const tokens = key.split(' ');
  if (tokens.some(token => token.endsWith('.'))) {
    const candidates = [...byNorm].filter(([wikiKey]) => {
      const wikiTokens = wikiKey.split(' ');
      return wikiTokens.length === tokens.length && tokens.every((token, i) => token.endsWith('.') ? wikiTokens[i].startsWith(token.slice(0, -1)) : wikiTokens[i] === token);
    });
    if (candidates.length === 1) return { name: candidates[0][1], exact: true };
  }
  // Brak na liście Wiki — próba pod własną nazwą (gra i tak ma zapasową ikonę, gdy pliku nie ma).
  return { name: name.replace(/\s*\+$/, ' +'), exact: false };
}

export function wikiFilePath(wikiName) {
  const file = `${wikiName.charAt(0).toUpperCase()}${wikiName.slice(1)}`.replace(/ /g, '_') + '.png';
  const hash = createHash('md5').update(file, 'utf8').digest('hex');
  return `${hash[0]}/${hash.slice(0, 2)}/${encodeURIComponent(file)}`;
}

const records = read('proto_items.json').records;
const icons = {};
let exact = 0;
for (const record of records) {
  if (!record?.name || record.name === 'By TMP4') continue;
  const base = baseName(record.name);
  if (icons[base]) continue;
  const match = wikiNameFor(base);
  if (match.exact) exact++;
  icons[base] = wikiFilePath(match.name);
}
const out = { meta: { source: 'https://pl-wiki.metin2.gameforge.com/images/', note: 'Ścieżki plików ikon na oficjalnej Wiki; grafiki nie są kopiowane do repozytorium.', names: Object.keys(icons).length, matchedWikiNames: exact }, icons };
writeFileSync(new URL('../public/data/wiki_icons.json', import.meta.url), JSON.stringify(out));
console.log(`wiki_icons.json: ${out.meta.names} nazw, ${exact} dopasowanych do listy Wiki`);
