// Pobiera ORYGINALNE grafiki Metin2 i zapisuje je w repozytorium (public/icons/…), żeby gra nie zależała
// od zewnętrznych serwerów i nie pokazywała zastępczych rysunków.
//  • Przedmioty: M2 IconDB (https://img.m2icondb.com/<ID>.png), zapas: oficjalna polska Wiki (wiki_icons.json).
//  • Umiejętności: ikony z oficjalnej polskiej Wiki (MediaWiki API, strona umiejętności).
//  • Klasy: lista grafik ze stron klas (raport do wyboru portretów).
// Uruchamiane w GitHub Actions (workflow fetch-original-icons.yml) — środowisko z dostępem do tych serwerów.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = path => JSON.parse(readFileSync(new URL(path, root), 'utf8'));
const WIKI = 'https://pl-wiki.metin2.gameforge.com';
const UA = { 'User-Agent': 'StonesChronicles-icon-fetch/1.0 (private non-commercial fan project)' };
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function get(url, tries = 3) {
  for (let attempt = 1; attempt <= tries; attempt++) {
    try {
      const response = await fetch(url, { headers: UA });
      if (response.status === 404) return null;
      if (response.ok) return response;
    } catch { /* ponów */ }
    await sleep(400 * attempt);
  }
  return null;
}

async function download(url, target) {
  if (existsSync(new URL(target, root))) return true;
  const response = await get(url);
  if (!response) return false;
  const type = response.headers.get('content-type') ?? '';
  const bytes = Buffer.from(await response.arrayBuffer());
  const isPng = bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50;
  const isJpg = bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8;
  if (!type.startsWith('image/') && !isPng && !isJpg) return false;
  writeFileSync(new URL(target, root), bytes);
  return true;
}

async function pool(items, size, worker) {
  let next = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    while (next < items.length) { const index = next++; await worker(items[index], index); }
  }));
}

/** Uzupełnia brakujące ikony grafiką innego wariantu tego samego przedmiotu (różnice tylko w „+N”). */
export function applyFamilyIcons(rows, map, missingRows) {
  const family = name => name.replace(/\s*\+\d*$/, '').trim().toLocaleLowerCase('pl');
  const byFamily = new Map();
  for (const row of rows) if (map[row.id] && !byFamily.has(family(row.name))) byFamily.set(family(row.name), map[row.id]);
  const book = rows.find(row => row.type === 'ITEM_SKILLBOOK' && map[row.id]);
  const left = [];
  for (const row of missingRows) {
    const icon = byFamily.get(family(row.name)) ?? (row.type === 'ITEM_SKILLBOOK' && book ? map[book.id] : null);
    if (icon) map[row.vnum] = icon; else left.push(row);
  }
  missingRows.length = 0; missingRows.push(...left);
}

// ---------- Przedmioty ----------
mkdirSync(new URL('public/icons/items/', root), { recursive: true });
const records = read('public/data/proto_items.json').records.filter(row => row?.name && row.name !== 'By TMP4');
const wikiIcons = read('public/data/wiki_icons.json').icons ?? {};
const pad = value => String(value).padStart(5, '0');
const shared = new Set(['ITEM_WEAPON', 'ITEM_ARMOR']);
const itemMap = {};
const byIconId = new Map();
for (const row of records) {
  const base = row.id - (row.id % 10);
  const ids = shared.has(row.type) ? [pad(base), pad(row.id)] : [pad(row.id), pad(base)];
  byIconId.set(row.id, [...new Set(ids)]);
}
const resolvedIds = new Map();
const allIds = [...new Set([...byIconId.values()].flat())];
let m2Ok = 0;
await pool(allIds, 12, async id => {
  const ok = await download(`https://img.m2icondb.com/${id}.png`, `public/icons/items/${id}.png`);
  resolvedIds.set(id, ok);
  if (ok) m2Ok++;
});
let wikiOk = 0;
const missing = [];
await pool(records, 8, async row => {
  const id = byIconId.get(row.id).find(candidate => resolvedIds.get(candidate));
  if (id) { itemMap[row.id] = `icons/items/${id}.png`; return; }
  const path = wikiIcons[row.name.replace(/\s*\+\d+$/, '').trim()];
  if (path) {
    const file = `public/icons/items/w${row.id}.png`;
    if (await download(`${WIKI}/images/${path}`, file)) { itemMap[row.id] = `icons/items/w${row.id}.png`; wikiOk++; return; }
  }
  missing.push({ vnum: row.id, name: row.name, type: row.type });
});

// ---------- Umiejętności ----------
mkdirSync(new URL('public/icons/skills/', root), { recursive: true });
const skills = (d => Array.isArray(d) ? d : d.records)(read('public/data/wiki/skills.json'));
const norm = text => text.toLocaleLowerCase('pl').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l').replace(/[^a-z0-9]+/g, '');
async function api(params) {
  const url = `${WIKI}/api.php?${new URLSearchParams({ format: 'json', formatversion: '2', ...params })}`;
  const response = await get(url);
  return response ? response.json() : null;
}
const skillMap = {};
const skillReport = [];
for (const skill of skills) {
  const title = decodeURIComponent(skill.source_url.split('/index.php/')[1] ?? skill.name).replace(/_/g, ' ');
  const images = (await api({ action: 'query', prop: 'images', titles: title, imlimit: '100', redirects: '1' }))?.query?.pages?.[0]?.images?.map(image => image.title) ?? [];
  const wanted = norm(skill.name);
  const score = file => {
    const name = norm(file.replace(/^[^:]+:/, '').replace(/\.(png|jpg|gif)$/i, ''));
    if (name === wanted) return 100;
    if (name === `${wanted}ikona` || name === `ikona${wanted}` || name === `${wanted}icon`) return 95;
    if (name.startsWith(wanted)) return 80 - Math.min(20, name.length - wanted.length);
    if (name.includes(wanted)) return 60;
    return 0;
  };
  const best = images.map(file => ({ file, score: score(file) })).filter(entry => entry.score > 0).sort((a, b) => b.score - a.score)[0];
  let saved = null;
  if (best) {
    const info = (await api({ action: 'query', prop: 'imageinfo', iiprop: 'url', titles: best.file }))?.query?.pages?.[0]?.imageinfo?.[0];
    const target = `public/icons/skills/${skill.id.replace(/[^a-z0-9]+/gi, '-')}.png`;
    if (info?.url && await download(info.url, target)) { saved = target.replace('public/', ''); skillMap[skill.name] = saved; }
  }
  skillReport.push({ id: skill.id, name: skill.name, picked: best?.file ?? null, saved, images });
  await sleep(150);
}

// ---------- Przedmioty bez ikony: strona przedmiotu na Wiki (MediaWiki API) ----------
const stillMissing = [];
for (const row of missing) {
  const title = row.name.replace(/\s*\+\d+$/, '').trim();
  const images = (await api({ action: 'query', prop: 'images', titles: title, imlimit: '50', redirects: '1' }))?.query?.pages?.[0]?.images?.map(image => image.title) ?? [];
  const wanted = norm(title);
  const best = images.map(file => ({ file, name: norm(file.replace(/^[^:]+:/, '').replace(/\.(png|jpg|gif)$/i, '')) }))
    .map(entry => ({ ...entry, score: entry.name === wanted ? 100 : entry.name.startsWith(wanted) ? 70 : entry.name.includes(wanted) ? 50 : 0 }))
    .filter(entry => entry.score > 0).sort((a, b) => b.score - a.score)[0];
  if (best) {
    const info = (await api({ action: 'query', prop: 'imageinfo', iiprop: 'url', titles: best.file }))?.query?.pages?.[0]?.imageinfo?.[0];
    const target = `public/icons/items/w${row.vnum}.png`;
    if (info?.url && await download(info.url, target)) { itemMap[row.vnum] = target.replace('public/', ''); wikiOk++; continue; }
  }
  stillMissing.push(row);
  await sleep(80);
}
missing.length = 0; missing.push(...stillMissing);

// ---------- Smocze Kamienie (ITEM_DS): 6 rodzajów × 5 klas — M2 IconDB, potem Wiki ----------
mkdirSync(new URL('public/icons/dragonsoul/', root), { recursive: true });
const DS_TYPES = [['diamond', 'Diament', 110000], ['ruby', 'Rubin', 120000], ['jade', 'Jadeit', 130000], ['sapphire', 'Szafir', 140000], ['garnet', 'Granat', 150000], ['onyx', 'Onyks', 160000]];
const DS_GRADES = [['Surowy', 0], ['Szlifowany', 1000], ['Rzadki', 2000], ['Antyczny', 3000], ['Legendarny', 4000]];
const dsMap = {};
const dsMissing = [];
async function wikiFileFor(names) {
  for (const name of names) {
    const page = (await api({ action: 'query', prop: 'images', titles: name, imlimit: '50', redirects: '1' }))?.query?.pages?.[0]?.images?.map(image => image.title) ?? [];
    const files = (await api({ action: 'query', list: 'search', srsearch: name, srnamespace: '6', srlimit: '10' }))?.query?.search?.map(row => row.title) ?? [];
    const wanted = norm(name);
    const best = [...page, ...files].map(file => ({ file, n: norm(file.replace(/^[^:]+:/, '').replace(/\.(png|jpe?g|gif)$/i, '')) }))
      .map(entry => ({ ...entry, score: entry.n === wanted ? 100 : entry.n.startsWith(wanted) ? 70 : entry.n.includes(wanted) ? 50 : 0 }))
      .filter(entry => entry.score > 0).sort((a, b) => b.score - a.score)[0];
    if (!best) continue;
    const info = (await api({ action: 'query', prop: 'imageinfo', iiprop: 'url', titles: best.file }))?.query?.pages?.[0]?.imageinfo?.[0];
    if (info?.url) return info.url;
  }
  return null;
}
for (const [type, typeName, base] of DS_TYPES) {
  for (const [grade, offset] of DS_GRADES) {
    const target = `public/icons/dragonsoul/${type}-${offset / 1000}.png`;
    const vnum = base + offset;
    let ok = existsSync(new URL(target, root))
      || await download(`https://img.m2icondb.com/${vnum}.png`, target)
      || await download(`https://img.m2icondb.com/${String(vnum).padStart(6, '0')}.png`, target);
    if (!ok) {
      const short = { Szlifowany: 'Szlif.', Rzadki: 'Rzadki', Antyczny: 'Antyczny', Legendarny: 'Legend.', Surowy: 'Surowy' }[grade];
      const url = await wikiFileFor([`${grade} Smoczy ${typeName}`, `${short} Smoczy ${typeName}`, `Smoczy ${typeName}`]);
      ok = !!url && await download(url, target);
    }
    if (ok) dsMap[`${type}-${offset / 1000}`] = target.replace('public/', ''); else dsMissing.push(`${grade} Smoczy ${typeName}`);
  }
}

// ---------- Przedmioty bez VNUM-u (nagrody Idle): po nazwie z Wiki ----------
mkdirSync(new URL('public/icons/named/', root), { recursive: true });
const namedMap = {};
for (const name of ['Skrzynia Zwierzaka']) {
  const target = `public/icons/named/${norm(name)}.png`;
  const url = existsSync(new URL(target, root)) ? 'cached' : await wikiFileFor([name, `Skrzynia zwierzaka`, `Pieczęć Zwierzaka`]);
  if (url && (url === 'cached' || await download(url, target))) namedMap[name] = target.replace('public/', '');
}
writeFileSync(new URL('public/data/extra_icons.json', root), JSON.stringify({ meta: { dragonSoul: Object.keys(dsMap).length, dragonSoulMissing: dsMissing, named: Object.keys(namedMap) }, dragonSoul: dsMap, named: namedMap }));

// ---------- Koło Smoczej Alchemii: kandydaci z Wiki (do wyboru tła) ----------
mkdirSync(new URL('docs/icons/candidates/alchemy/', root), { recursive: true });
const wheelFiles = new Set();
for (const query of ['Alchemia Smoczych Kamieni', 'Smocza Alchemia', 'Dragon Soul', 'Koło Alchemii']) {
  for (const row of (await api({ action: 'query', list: 'search', srsearch: query, srnamespace: '6', srlimit: '20' }))?.query?.search ?? []) wheelFiles.add(row.title);
  for (const image of (await api({ action: 'query', prop: 'images', titles: query, imlimit: '50', redirects: '1' }))?.query?.pages?.[0]?.images ?? []) wheelFiles.add(image.title);
}
let wheelIndex = 0;
const wheelReport = [];
for (const file of [...wheelFiles].slice(0, 40)) {
  const info = (await api({ action: 'query', prop: 'imageinfo', iiprop: 'url|size', titles: file }))?.query?.pages?.[0]?.imageinfo?.[0];
  if (!info?.url || !/\.(png|jpe?g|gif)$/i.test(info.url)) continue;
  const target = `docs/icons/candidates/alchemy/${String(wheelIndex++).padStart(2, '0')}.${/\.jpe?g$/i.test(info.url) ? 'jpg' : /\.gif$/i.test(info.url) ? 'gif' : 'png'}`;
  if (await download(info.url, target)) wheelReport.push({ file, target, width: info.width, height: info.height });
}
writeFileSync(new URL('docs/icons/alchemy-candidates.json', root), JSON.stringify(wheelReport, null, 1));

// ---------- Ta sama rodzina przedmiotu (np. „Kamień Witalności+4” → ikona +0, księgi umiejętności → ikona księgi) ----------
applyFamilyIcons(records, itemMap, missing);

// ---------- Klasy (raport grafik do portretów) ----------
const classReport = {};
for (const title of ['Wojownik', 'Ninja', 'Sura', 'Szaman', 'Lykan']) {
  classReport[title] = (await api({ action: 'query', prop: 'images', titles: title, imlimit: '200', redirects: '1' }))?.query?.pages?.[0]?.images?.map(image => image.title) ?? [];
}

writeFileSync(new URL('public/data/item_icons.json', root), JSON.stringify({ meta: { source: 'M2 IconDB + oficjalna polska Wiki Metin2', items: Object.keys(itemMap).length, m2icondbFiles: m2Ok, wikiFiles: wikiOk, missing: missing.length }, icons: itemMap }));
writeFileSync(new URL('public/data/skill_icons.json', root), JSON.stringify({ meta: { source: 'oficjalna polska Wiki Metin2', skills: Object.keys(skillMap).length }, icons: skillMap }));
mkdirSync(new URL('docs/icons/', root), { recursive: true });
writeFileSync(new URL('docs/icons/fetch-report.json', root), JSON.stringify({ itemsMissing: missing, skills: skillReport, classes: classReport }, null, 1));
console.log(`Przedmioty: ${Object.keys(itemMap).length}/${records.length} (IconDB plików ${m2Ok}, Wiki ${wikiOk}, brak ${missing.length}); umiejętności: ${Object.keys(skillMap).length}/${skills.length}`);
