import { dragonSoulStoneForVnum } from './dragonSoulAlchemy';
import { BOSS_COR_DRACONIS_NAME } from './alchemy';
import { decodeTga, iconKey, isIconImageName, parseItemList, readZipEntries, resolveIconKey, vnumFromIconKey } from './iconPackParse';

/**
 * Paczka ikon z klienta gracza. Osobna baza IndexedDB — nie zmienia schematu zapisów postaci
 * i nie trafia do eksportu zapisu ani do repozytorium.
 */
const DB_NAME = 'stones-chronicles-icons';
const IMAGES = 'images';
const META = 'meta';

type Listener = () => void;
const state = { urls: new Map<string, string>(), map: new Map<number, string>(), keys: new Set<string>(), version: 0, loaded: false };
const listeners = new Set<Listener>();
const cache = new Map<number, string | null>();

function emit() { state.version++; cache.clear(); listeners.forEach(listener => listener()); }
export function subscribeIconPack(listener: Listener) { listeners.add(listener); return () => { listeners.delete(listener); }; }
export function iconPackVersion() { return state.version; }
export function iconPackSize() { return state.keys.size; }

function packUrl(vnum: number | null | undefined): string | null {
  if (!vnum || !state.keys.size) return null;
  if (cache.has(vnum)) return cache.get(vnum)!;
  const key = resolveIconKey(vnum, state.map, state.keys);
  const url = key ? state.urls.get(key) ?? null : null;
  cache.set(vnum, url);
  return url;
}

// Oryginalne ikony z oficjalnej Wiki (ścieżki w data/wiki_icons.json, grafiki ładowane z serwera Wiki).
const WIKI_IMAGES = 'https://pl-wiki.metin2.gameforge.com/images/';
let wikiIcons: Record<string, string> = {};
export function wikiIconUrl(name: string | null | undefined): string | null {
  if (!name) return null;
  const path = wikiIcons[name.replace(/\s*\+\d+$/, '').trim()];
  return path ? WIKI_IMAGES + path : null;
}
export async function loadWikiIcons(): Promise<void> {
  try {
    const response = await fetch('./data/wiki_icons.json');
    if (!response.ok) return;
    const data = await response.json() as { icons?: Record<string, string> };
    wikiIcons = data.icons ?? {};
    emit();
  } catch { /* offline bez pamięci podręcznej — zostają ikony zastępcze */ }
}

// Oryginalne ikony z M2 IconDB (https://m2icondb.com): https://img.m2icondb.com/<ID ikony>.png,
// gdzie ID to nazwa pliku ikony klienta (np. 00010). Ulepszenia +1…+9 broni/zbroi dzielą ikonę z +0.
const M2ICONDB = 'https://img.m2icondb.com/';
const SHARED_REFINE_TYPES = new Set(['ITEM_WEAPON', 'ITEM_ARMOR']);
export function m2IconDbUrls(vnum: number | null | undefined, type?: string | null): string[] {
  if (!vnum || vnum <= 0) return [];
  const pad = (value: number) => String(value).padStart(5, '0');
  const base = vnum - (vnum % 10);
  const ids = type && SHARED_REFINE_TYPES.has(type) ? [pad(base), pad(vnum)] : [pad(vnum), pad(base)];
  return [...new Set(ids)].map(id => `${M2ICONDB}${id}.png`);
}

// Stage 13: oryginalne ikony zapisane w samej grze (public/icons/items, public/icons/skills) —
// pobrane z M2 IconDB i oficjalnej Wiki przez scripts/fetch-original-icons.mjs. Działają offline (PWA).
let localItemIcons: Record<string, string> = {};
let localSkillIcons: Record<string, string> = {};
let extraIcons: { dragonSoul?: Record<string, string>; named?: Record<string, string> } = {};
/** Smocze Kamienie (ITEM_DS 110000–164999): ikona według rodzaju i klasy kamienia. */
export function dragonSoulIconUrl(vnum: number | null | undefined): string | null {
  const stone = dragonSoulStoneForVnum(vnum ?? undefined);
  const path = stone ? extraIcons.dragonSoul?.[`${stone.type}-${stone.grade}`] : undefined;
  return path ? `./${path}` : null;
}
/** Przedmioty bez VNUM-u (nagrody Idle) — ikona po nazwie. */
export function namedIconUrl(name: string | null | undefined): string | null {
  if (!name) return null;
  if (name === BOSS_COR_DRACONIS_NAME) return localItemIconUrl(50256);
  const path = extraIcons.named?.[name];
  return path ? `./${path}` : null;
}
export function localItemIconUrl(vnum: number | null | undefined): string | null {
  if (!vnum) return null;
  const ds = dragonSoulIconUrl(vnum);
  if (ds) return ds;
  return localItemIcons[String(vnum)] ? `./${localItemIcons[String(vnum)]}` : null;
}
/** Oryginalna ikona umiejętności (po nazwie z Wiki); `null`, gdy grafika nie została jeszcze pobrana. */
export function skillIconUrl(skill: { id?: string; name?: string | null } | null | undefined): string | null {
  if (!skill) return null;
  const byId = skill.id ? `icons/skills/${skill.id.replace(/[^a-z0-9]+/gi, '-')}.png` : null;
  if (byId && Object.values(localSkillIcons).includes(byId)) return `./${byId}`;
  const path = skill.name ? localSkillIcons[skill.name] : undefined;
  return path ? `./${path}` : null;
}
// Oryginalne grafiki z Wiki (potwory, bossowie, NPC, mapy, chowańce) — public/data/art.json → public/art/…
export type ArtKind = 'mobs' | 'npcs' | 'maps' | 'pets' | 'classes';
let localArt: Partial<Record<ArtKind, Record<string, string>>> = {};
const artNorm = (text: string) => text.toLocaleLowerCase('pl').replace(/\s+/g, ' ').trim();
let artIndex: Partial<Record<ArtKind, Map<string, string>>> = {};
export function artUrl(kind: ArtKind, name: string | null | undefined): string | null {
  if (!name) return null;
  const direct = localArt[kind]?.[name];
  if (direct) return `./${direct}`;
  const found = artIndex[kind]?.get(artNorm(name));
  return found ? `./${found}` : null;
}
/** Oryginalna ikona przedmiotu zapisana w grze (bez sięgania do zewnętrznych serwerów). */
export function itemPicUrl(vnum: number): string | null { return localItemIconUrl(vnum); }

export async function loadLocalIcons(): Promise<void> {
  try {
    const response = await fetch('./data/art.json');
    if (response.ok) {
      const data = await response.json() as Partial<Record<ArtKind, Record<string, string>>>;
      localArt = data;
      artIndex = Object.fromEntries((['mobs', 'npcs', 'maps', 'pets', 'classes'] as ArtKind[]).map(kind => [kind, new Map(Object.entries(data[kind] ?? {}).map(([name, path]) => [artNorm(name), path]))]));
    }
  } catch { /* brak mapy grafik */ }
  const load = async (file: string) => {
    try { const response = await fetch(file); return response.ok ? ((await response.json()) as { icons?: Record<string, string> }).icons ?? {} : {}; } catch { return {}; }
  };
  [localItemIcons, localSkillIcons] = await Promise.all([load('./data/item_icons.json'), load('./data/skill_icons.json')]);
  try { const response = await fetch('./data/extra_icons.json'); if (response.ok) extraIcons = await response.json(); } catch { /* brak */ }
  emit();
}

/** Kolejność: grafiki wczytane przez gracza → oryginalne ikony w grze → M2 IconDB → Wiki → (w komponencie) zapas. */
export function iconUrlsForItem(vnum: number | null | undefined, name: string | null | undefined, type?: string | null): string[] {
  const urls = [packUrl(vnum), localItemIconUrl(vnum), vnum ? null : namedIconUrl(name), ...m2IconDbUrls(vnum, type), wikiIconUrl(name)].filter((url): url is string => Boolean(url));
  return [...new Set(urls)];
}
export function iconUrlForItem(vnum: number | null | undefined, name: string | null | undefined): string | null {
  return iconUrlsForItem(vnum, name)[0] ?? null;
}
/** @deprecated użyj iconUrlForItem */
export function iconUrlForVnum(vnum: number | null | undefined): string | null { return packUrl(vnum); }

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IMAGES)) db.createObjectStore(IMAGES);
      if (!db.objectStoreNames.contains(META)) db.createObjectStore(META);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
const done = (tx: IDBTransaction) => new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error); });

function applyLoaded(images: Map<string, Blob>, map: Map<number, string>) {
  state.urls.forEach(url => URL.revokeObjectURL(url));
  state.urls = new Map([...images].map(([key, blob]) => [key, URL.createObjectURL(blob)]));
  state.keys = new Set(images.keys());
  state.map = map;
  state.loaded = true;
  emit();
}

export async function loadIconPack(): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  try {
    const db = await openDb();
    const tx = db.transaction([IMAGES, META], 'readonly');
    const images = new Map<string, Blob>();
    const cursorDone = new Promise<void>((resolve, reject) => {
      const request = tx.objectStore(IMAGES).openCursor();
      request.onsuccess = () => { const cursor = request.result; if (!cursor) return resolve(); images.set(String(cursor.key), cursor.value as Blob); cursor.continue(); };
      request.onerror = () => reject(request.error);
    });
    const mapRequest = tx.objectStore(META).get('map');
    await cursorDone; await done(tx);
    const entries = (mapRequest.result as [number, string][] | undefined) ?? [];
    db.close();
    if (images.size) applyLoaded(images, new Map(entries));
  } catch { /* brak paczki lub prywatny tryb — zostają ikony zastępcze */ }
}

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([new Uint8Array(data)]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function toPngBlob(name: string, bytes: Uint8Array): Promise<Blob | null> {
  if (/\.tga$/i.test(name)) {
    const image = decodeTga(bytes);
    const canvas = document.createElement('canvas');
    canvas.width = image.width; canvas.height = image.height;
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.putImageData(new ImageData(new Uint8ClampedArray(image.rgba), image.width, image.height), 0, 0);
    return await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
  }
  const type = /\.png$/i.test(name) ? 'image/png' : /\.webp$/i.test(name) ? 'image/webp' : /\.gif$/i.test(name) ? 'image/gif' : /\.bmp$/i.test(name) ? 'image/bmp' : 'image/jpeg';
  return new Blob([new Uint8Array(bytes)], { type });
}

export interface IconImportResult { images: number; mapped: number; skipped: number; itemList: boolean }

/** Import: pliki .zip (folder icon/item) i/lub pojedyncze grafiki oraz opcjonalny item_list.txt. */
export async function importIconPack(files: File[], onProgress?: (done: number, total: number) => void): Promise<IconImportResult> {
  const raw: { name: string; read: () => Promise<Uint8Array> }[] = [];
  let itemListText: string | null = null;
  for (const file of files) {
    if (/\.zip$/i.test(file.name)) {
      const entries = readZipEntries(new Uint8Array(await file.arrayBuffer()));
      for (const entry of entries) {
        const read = async () => entry.method === 0 ? entry.data : entry.method === 8 ? await inflateRaw(entry.data) : (() => { throw new Error('Nieobsługiwana kompresja ZIP.'); })();
        if (/(^|\/)item_list\.txt$/i.test(entry.name)) itemListText = new TextDecoder('latin1').decode(await read());
        else if (isIconImageName(entry.name)) raw.push({ name: entry.name, read });
      }
    } else if (/item_list\.txt$/i.test(file.name)) itemListText = new TextDecoder('latin1').decode(new Uint8Array(await file.arrayBuffer()));
    else if (isIconImageName(file.name)) raw.push({ name: file.name, read: async () => new Uint8Array(await file.arrayBuffer()) });
  }
  const images = new Map<string, Blob>();
  let skipped = 0;
  for (let i = 0; i < raw.length; i++) {
    try {
      const blob = await toPngBlob(raw[i].name, await raw[i].read());
      if (blob) images.set(iconKey(raw[i].name), blob); else skipped++;
    } catch { skipped++; }
    if (i % 50 === 0) onProgress?.(i, raw.length);
  }
  onProgress?.(raw.length, raw.length);
  // Mapa VNUM → grafika: item_list.txt (jeśli jest) uzupełniona nazwami plików „00010.tga”.
  const map = new Map<number, string>(state.map);
  if (itemListText) parseItemList(itemListText).forEach((key, vnum) => map.set(vnum, key));
  images.forEach((_blob, key) => { const vnum = vnumFromIconKey(key); if (vnum !== null && !map.has(vnum)) map.set(vnum, key); });
  if (!images.size && !itemListText) throw new Error('Nie znaleziono grafik (.tga, .png, .jpg) ani item_list.txt.');
  const db = await openDb();
  const tx = db.transaction([IMAGES, META], 'readwrite');
  images.forEach((blob, key) => tx.objectStore(IMAGES).put(blob, key));
  tx.objectStore(META).put([...map], 'map');
  await done(tx);
  db.close();
  await loadIconPack();
  if (!state.keys.size) { state.map = map; emit(); }
  const mapped = [...map.values()].filter(key => state.keys.has(key)).length;
  return { images: images.size, mapped, skipped, itemList: Boolean(itemListText) };
}

export async function clearIconPack(): Promise<void> {
  const db = await openDb();
  const tx = db.transaction([IMAGES, META], 'readwrite');
  tx.objectStore(IMAGES).clear(); tx.objectStore(META).clear();
  await done(tx);
  db.close();
  applyLoaded(new Map(), new Map());
}
