/**
 * Czyste parsery paczki ikon wczytywanej przez gracza z jego własnego klienta Metin2.
 * Grafiki nie są częścią repozytorium — trafiają wyłącznie do IndexedDB na urządzeniu gracza.
 */

export interface DecodedImage { width: number; height: number; rgba: Uint8ClampedArray }

/** Dekoder TGA: typy 2/10 (24/32/16 bpp), 3/11 (skala szarości), 1/9 (paleta). */
export function decodeTga(bytes: Uint8Array): DecodedImage {
  if (bytes.length < 18) throw new Error('Plik TGA jest za krótki.');
  const idLength = bytes[0];
  const colorMapType = bytes[1];
  const imageType = bytes[2];
  const cmapFirst = bytes[3] | (bytes[4] << 8);
  const cmapLength = bytes[5] | (bytes[6] << 8);
  const cmapBits = bytes[7];
  const width = bytes[12] | (bytes[13] << 8);
  const height = bytes[14] | (bytes[15] << 8);
  const bpp = bytes[16];
  const descriptor = bytes[17];
  if (!width || !height || width > 4096 || height > 4096) throw new Error('Nieprawidłowy rozmiar TGA.');
  const rle = imageType >= 9;
  const base = rle ? imageType - 8 : imageType;
  if (![1, 2, 3].includes(base)) throw new Error(`Nieobsługiwany typ TGA: ${imageType}.`);
  let offset = 18 + idLength;
  let palette: Uint8Array | null = null;
  const cmapBytes = Math.ceil(cmapBits / 8);
  if (colorMapType === 1) {
    palette = bytes.subarray(offset, offset + cmapLength * cmapBytes);
    offset += cmapLength * cmapBytes;
  }
  const pixelBytes = Math.ceil(bpp / 8);
  const count = width * height;
  const out = new Uint8ClampedArray(count * 4);
  const readColor = (src: Uint8Array, at: number, size: number, target: number) => {
    if (size === 4 || size === 3) {
      out[target] = src[at + 2]; out[target + 1] = src[at + 1]; out[target + 2] = src[at];
      out[target + 3] = size === 4 ? src[at + 3] : 255;
    } else if (size === 2) {
      const v = src[at] | (src[at + 1] << 8);
      out[target] = ((v >> 10) & 31) * 255 / 31; out[target + 1] = ((v >> 5) & 31) * 255 / 31; out[target + 2] = (v & 31) * 255 / 31; out[target + 3] = 255;
    } else {
      out[target] = out[target + 1] = out[target + 2] = src[at]; out[target + 3] = 255;
    }
  };
  const writePixel = (at: number, target: number) => {
    if (base === 1) {
      if (!palette) throw new Error('Brak palety TGA.');
      const index = (pixelBytes === 2 ? bytes[at] | (bytes[at + 1] << 8) : bytes[at]) - cmapFirst;
      readColor(palette, index * cmapBytes, cmapBytes, target);
    } else if (base === 3) {
      out[target] = out[target + 1] = out[target + 2] = bytes[at];
      out[target + 3] = pixelBytes === 2 ? bytes[at + 1] : 255;
    } else readColor(bytes, at, pixelBytes, target);
  };
  // Najpierw piksele w kolejności pliku, potem ewentualne odwrócenie.
  let pixel = 0;
  const pushFrom = (at: number) => {
    if (at + pixelBytes > bytes.length) throw new Error('Plik TGA jest uszkodzony.');
    writePixel(at, pixel * 4);
    pixel++;
  };
  if (!rle) {
    for (let i = 0; i < count; i++) pushFrom(offset + i * pixelBytes);
  } else {
    while (pixel < count) {
      if (offset >= bytes.length) throw new Error('Plik TGA jest uszkodzony.');
      const header = bytes[offset++];
      const run = (header & 0x7f) + 1;
      if (header & 0x80) {
        for (let i = 0; i < run && pixel < count; i++) pushFrom(offset);
        offset += pixelBytes;
      } else {
        for (let i = 0; i < run && pixel < count; i++) { pushFrom(offset); offset += pixelBytes; }
      }
    }
  }
  const topToBottom = (descriptor & 0x20) !== 0;
  const rightToLeft = (descriptor & 0x10) !== 0;
  let rgba = out;
  if (!topToBottom || rightToLeft) {
    rgba = new Uint8ClampedArray(out.length);
    for (let y = 0; y < height; y++) {
      const srcY = topToBottom ? y : height - 1 - y;
      for (let x = 0; x < width; x++) {
        const srcX = rightToLeft ? width - 1 - x : x;
        const s = (srcY * width + srcX) * 4; const d = (y * width + x) * 4;
        rgba[d] = out[s]; rgba[d + 1] = out[s + 1]; rgba[d + 2] = out[s + 2]; rgba[d + 3] = out[s + 3];
      }
    }
  }
  // Część eksportów 32-bit ma wyzerowany kanał alfa — wtedy ikona byłaby niewidoczna.
  if (pixelBytes === 4) {
    let anyAlpha = false;
    for (let i = 3; i < rgba.length; i += 4) if (rgba[i]) { anyAlpha = true; break; }
    if (!anyAlpha) for (let i = 3; i < rgba.length; i += 4) rgba[i] = 255;
  }
  return { width, height, rgba };
}

export interface ZipEntry { name: string; method: number; data: Uint8Array; size: number }

/** Odczyt katalogu ZIP (bez ZIP64). Dane metody 8 (deflate) trzeba rozpakować osobno. */
export function readZipEntries(bytes: Uint8Array): ZipEntry[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('To nie jest prawidłowy plik ZIP.');
  const total = view.getUint16(eocd + 10, true);
  let at = view.getUint32(eocd + 16, true);
  const entries: ZipEntry[] = [];
  const decoder = new TextDecoder();
  for (let i = 0; i < total; i++) {
    if (view.getUint32(at, true) !== 0x02014b50) throw new Error('Uszkodzony katalog ZIP.');
    const method = view.getUint16(at + 10, true);
    const compSize = view.getUint32(at + 20, true);
    const size = view.getUint32(at + 24, true);
    const nameLen = view.getUint16(at + 28, true);
    const extraLen = view.getUint16(at + 30, true);
    const commentLen = view.getUint16(at + 32, true);
    const local = view.getUint32(at + 42, true);
    const name = decoder.decode(bytes.subarray(at + 46, at + 46 + nameLen));
    at += 46 + nameLen + extraLen + commentLen;
    if (name.endsWith('/')) continue;
    if (view.getUint32(local, true) !== 0x04034b50) throw new Error('Uszkodzony nagłówek ZIP.');
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    entries.push({ name, method, size, data: bytes.subarray(start, start + compSize) });
  }
  return entries;
}

/** Klucz grafiki: nazwa pliku bez folderu i rozszerzenia, małymi literami. */
export function iconKey(path: string): string {
  const base = path.replace(/\\/g, '/').split('/').pop() ?? path;
  return base.replace(/\.[^.]+$/, '').toLowerCase();
}

export function isIconImageName(path: string): boolean {
  return /\.(tga|png|jpe?g|webp|gif|bmp)$/i.test(path) && !/(^|\/)__macosx\//i.test(path) && !/(^|\/)\._/.test(path);
}

/** item_list.txt z klienta: „VNUM[~VNUM]  TYP  icon/item/00010.tga  …”. */
export function parseItemList(text: string): Map<number, string> {
  const map = new Map<number, string>();
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith('//')) continue;
    const parts = line.split(/\s+/);
    if (parts.length < 3) continue;
    const range = /^(\d+)(?:~(\d+))?$/.exec(parts[0]);
    const icon = parts.find((part, index) => index > 0 && /\.(tga|png|dds|jpe?g)$/i.test(part));
    if (!range || !icon) continue;
    const from = Number(range[1]);
    const to = range[2] ? Number(range[2]) : from;
    if (to < from || to - from > 10000) continue;
    for (let vnum = from; vnum <= to; vnum++) map.set(vnum, iconKey(icon));
  }
  return map;
}

/** Bez item_list.txt: „00010.tga” → VNUM 10. */
export function vnumFromIconKey(key: string): number | null {
  return /^\d{1,6}$/.test(key) ? Number(key) : null;
}

/** Wybór grafiki: dokładny VNUM, potem bazowy (+0) dla broni/zbroi, które dzielą ikonę między poziomami. */
export function resolveIconKey(vnum: number, map: ReadonlyMap<number, string>, keys: ReadonlySet<string>): string | null {
  const direct = map.get(vnum);
  if (direct && keys.has(direct)) return direct;
  const base = vnum - (vnum % 10);
  const fromBase = map.get(base);
  if (fromBase && keys.has(fromBase)) return fromBase;
  for (const candidate of [String(vnum).padStart(5, '0'), String(base).padStart(5, '0')]) if (keys.has(candidate)) return candidate;
  return null;
}
