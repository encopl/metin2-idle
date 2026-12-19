// Pobiera ORYGINALNE grafiki Metin2 z oficjalnej polskiej Wiki do public/art/… (potwory, bossowie, NPC, mapy,
// chowańce, klasy) i zapisuje mapę public/data/art.json: rodzaj → nazwa → ścieżka.
// Uruchamiane w GitHub Actions (fetch-original-icons.yml) razem z fetch-original-icons.mjs.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = path => JSON.parse(readFileSync(new URL(path, root), 'utf8'));
const rows = path => (d => Array.isArray(d) ? d : d.records ?? d.bosses ?? [])(read(path));
const WIKI = 'https://pl-wiki.metin2.gameforge.com';
const UA = { 'User-Agent': 'StonesChronicles-art-fetch/1.0 (private non-commercial fan project)' };
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const norm = text => String(text).toLocaleLowerCase('pl').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l').replace(/[^a-z0-9]+/g, '');
const slug = text => norm(text).slice(0, 60) || 'x';

async function get(url, tries = 3) {
  for (let attempt = 1; attempt <= tries; attempt++) {
    try { const response = await fetch(url, { headers: UA }); if (response.status === 404) return null; if (response.ok) return response; } catch { /* ponów */ }
    await sleep(500 * attempt);
  }
  return null;
}
async function api(params) {
  const response = await get(`${WIKI}/api.php?${new URLSearchParams({ format: 'json', formatversion: '2', redirects: '1', ...params })}`);
  return response ? response.json().catch(() => null) : null;
}
async function download(url, target) {
  if (existsSync(new URL(target, root))) return true;
  const response = await get(url);
  if (!response) return false;
  const bytes = Buffer.from(await response.arrayBuffer());
  const png = bytes[0] === 0x89 && bytes[1] === 0x50, jpg = bytes[0] === 0xff && bytes[1] === 0xd8, gif = bytes[0] === 0x47 && bytes[1] === 0x49;
  if (!png && !jpg && !gif) return false;
  writeFileSync(new URL(target, root), bytes);
  return true;
}
async function pool(items, size, worker) {
  let next = 0;
  await Promise.all(Array.from({ length: size }, async () => { while (next < items.length) { const i = next++; await worker(items[i], i); } }));
}

const SKIP = /(czarne t[lł]o|yang|t[lł]o|ikona.*(m|g|p)\)|flaga|herb|mapa świata|logo|banner|przycisk|strza[lł]ka)/i;
/** Najlepsza grafika strony: obraz główny strony (pageimages), potem plik pasujący nazwą. */
async function pageArt(title, hint = title) {
  const main = (await api({ action: 'query', prop: 'pageimages', piprop: 'original', titles: title }))?.query?.pages?.[0]?.original?.source;
  if (main) return { url: main, file: 'pageimage' };
  const images = (await api({ action: 'query', prop: 'images', titles: title, imlimit: '100' }))?.query?.pages?.[0]?.images?.map(image => image.title) ?? [];
  const wanted = norm(hint);
  const scored = images.filter(file => !SKIP.test(file)).map(file => {
    const name = norm(file.replace(/^[^:]+:/, '').replace(/\.(png|jpe?g|gif)$/i, ''));
    return { file, score: name === wanted ? 100 : name.startsWith(wanted) ? 80 : name.includes(wanted) ? 60 : wanted.includes(name) && name.length > 4 ? 40 : 0 };
  }).filter(entry => entry.score > 0).sort((a, b) => b.score - a.score);
  if (!scored.length) return null;
  const info = (await api({ action: 'query', prop: 'imageinfo', iiprop: 'url', titles: scored[0].file }))?.query?.pages?.[0]?.imageinfo?.[0];
  return info?.url ? { url: info.url, file: scored[0].file } : null;
}
const titleOf = row => row.source_url ? decodeURIComponent(row.source_url.split('/index.php/')[1] ?? row.name).replace(/_/g, ' ') : row.name;

const art = { mobs: {}, npcs: {}, maps: {}, pets: {}, classes: {} };
const report = { missing: { mobs: [], npcs: [], maps: [], pets: [] }, classCandidates: {} };
async function fetchKind(kind, list, concurrency = 6) {
  mkdirSync(new URL(`public/art/${kind}/`, root), { recursive: true });
  await pool(list, concurrency, async ({ name, title }) => {
    if (art[kind][name]) return;
    const existing = ['webp', 'png', 'jpg', 'gif'].map(ext => `public/art/${kind}/${slug(name)}.${ext}`).find(path => existsSync(new URL(path, root)));
    if (existing) { art[kind][name] = existing.replace('public/', ''); return; }
    const found = await pageArt(title, name);
    if (found) {
      const ext = /\.jpe?g($|\?)/i.test(found.url) ? 'jpg' : /\.gif($|\?)/i.test(found.url) ? 'gif' : 'png';
      const target = `public/art/${kind}/${slug(name)}.${ext}`;
      if (await download(found.url, target)) { art[kind][name] = target.replace('public/', ''); return; }
    }
    // Tytuł strony różny od nazwy (np. skróty z mob_proto): wyszukiwarka stron, potem wyszukiwarka plików.
    const pageHit = (await api({ action: 'query', list: 'search', srsearch: name, srlimit: '5' }))?.query?.search?.find(row => norm(row.title).includes(norm(name)) || norm(name).includes(norm(row.title)));
    const viaPage = pageHit && pageHit.title !== title ? await pageArt(pageHit.title, name) : null;
    const fileHit = viaPage ? null : (await api({ action: 'query', list: 'search', srsearch: name, srnamespace: '6', srlimit: '10' }))?.query?.search?.find(row => norm(row.title.replace(/^[^:]+:/, '').replace(/\.(png|jpe?g|gif)$/i, '')) === norm(name));
    const viaFile = fileHit ? (await api({ action: 'query', prop: 'imageinfo', iiprop: 'url', titles: fileHit.title }))?.query?.pages?.[0]?.imageinfo?.[0]?.url : null;
    const url = viaPage?.url ?? viaFile;
    if (url) {
      const ext = /\.jpe?g($|\?)/i.test(url) ? 'jpg' : /\.gif($|\?)/i.test(url) ? 'gif' : 'png';
      const target = `public/art/${kind}/${slug(name)}.${ext}`;
      if (await download(url, target)) { art[kind][name] = target.replace('public/', ''); return; }
    }
    report.missing[kind].push(name);
    await sleep(60);
  });
}

// Potwory i bossowie (Wiki + nazwy z bosses.json i proto_mobs, gdy strona Wiki ma tę samą nazwę).
const mobList = new Map();
for (const row of rows('public/data/wiki/monsters.json')) mobList.set(row.name, { name: row.name, title: titleOf(row) });
for (const row of rows('public/data/bosses.json')) if (row.name && !mobList.has(row.name)) mobList.set(row.name, { name: row.name, title: row.source?.url ? titleOf({ source_url: row.source.url, name: row.name }) : row.name });
const protoMobs = (d => Array.isArray(d) ? d : d.records ?? [])(read('public/data/proto_mobs.json'));
for (const row of protoMobs) if (row.name && !mobList.has(row.name) && ['MONSTER', 'STONE'].includes(String(row.type).toUpperCase())) mobList.set(row.name, { name: row.name, title: row.name });
await fetchKind('mobs', [...mobList.values()]);
await fetchKind('npcs', rows('public/data/wiki/npcs.json').map(row => ({ name: row.name, title: titleOf(row) })));
await fetchKind('maps', rows('public/data/wiki/maps.json').map(row => ({ name: row.name, title: titleOf(row) })));
// Chowańce: tytuł strony bywa inny niż nazwa — najpierw wyszukiwarka Wiki.
const petTitles = [];
for (const name of ['Boczuś', 'Fenek', 'Mini Azrael']) {
  const hit = (await api({ action: 'query', list: 'search', srsearch: name, srlimit: '5' }))?.query?.search?.find(row => norm(row.title).includes(norm(name)));
  petTitles.push({ name, title: hit?.title ?? name });
}
await fetchKind('pets', petTitles, 2);

// Klasy: kandydaci (pobierani do docs/icons/candidates/classes do ręcznego wyboru portretów).
mkdirSync(new URL('docs/icons/candidates/classes/', root), { recursive: true });
for (const cls of ['Wojownik', 'Ninja', 'Sura', 'Szaman']) {
  const files = new Set();
  for (const prefix of [cls, `${cls} `, `${cls}_`, `Postać ${cls}`, `Ikona ${cls}`]) {
    const list = (await api({ action: 'query', list: 'allimages', aiprefix: prefix, ailimit: '50' }))?.query?.allimages ?? [];
    for (const image of list) files.add(JSON.stringify({ name: image.name, url: image.url }));
  }
  const page = await pageArt(cls);
  if (page) files.add(JSON.stringify({ name: `page-${cls}`, url: page.url }));
  const candidates = [...files].map(text => JSON.parse(text)).filter(file => /\.(png|jpe?g|gif)$/i.test(file.url)).slice(0, 40);
  report.classCandidates[cls] = [];
  for (const [index, file] of candidates.entries()) {
    const target = `docs/icons/candidates/classes/${slug(cls)}-${String(index).padStart(2, '0')}${/\.jpe?g$/i.test(file.url) ? '.jpg' : '.png'}`;
    if (await download(file.url, target)) report.classCandidates[cls].push({ file: target, source: file.name });
  }
}

writeFileSync(new URL('public/data/art.json', root), JSON.stringify({ meta: { source: 'oficjalna polska Wiki Metin2', counts: Object.fromEntries(Object.entries(art).map(([k, v]) => [k, Object.keys(v).length])) }, ...art }));
writeFileSync(new URL('docs/icons/art-report.json', root), JSON.stringify(report, null, 1));
console.log('art', Object.fromEntries(Object.entries(art).map(([k, v]) => [k, Object.keys(v).length])), 'brak', Object.fromEntries(Object.entries(report.missing).map(([k, v]) => [k, v.length])));
