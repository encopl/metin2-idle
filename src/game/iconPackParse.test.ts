import { describe, expect, it } from 'vitest';
import { decodeTga, iconKey, isIconImageName, parseItemList, readZipEntries, resolveIconKey, vnumFromIconKey } from './iconPackParse';

function tgaHeader(type: number, width: number, height: number, bpp: number, descriptor: number) {
  const header = new Uint8Array(18);
  header[2] = type; header[12] = width; header[14] = height; header[16] = bpp; header[17] = descriptor;
  return header;
}
const concat = (...parts: Uint8Array[]) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };

describe('dekoder TGA', () => {
  it('nieskompresowany 24-bit, początek u dołu — odwraca wiersze i zamienia BGR na RGB', () => {
    // 1×2: wiersz dolny czerwony, górny niebieski (BGR w pliku)
    const bytes = concat(tgaHeader(2, 1, 2, 24, 0), new Uint8Array([0, 0, 255, 255, 0, 0]));
    const image = decodeTga(bytes);
    expect(image.width).toBe(1);
    expect([...image.rgba]).toEqual([0, 0, 255, 255, 255, 0, 0, 255]);
  });
  it('RLE 32-bit od góry; wyzerowana alfa zamieniana na pełną', () => {
    const bytes = concat(tgaHeader(10, 3, 1, 32, 0x20), new Uint8Array([0x82, 10, 20, 30, 0]));
    const image = decodeTga(bytes);
    expect([...image.rgba]).toEqual([30, 20, 10, 255, 30, 20, 10, 255, 30, 20, 10, 255]);
  });
  it('zachowuje przezroczystość, gdy alfa jest używana', () => {
    const bytes = concat(tgaHeader(2, 2, 1, 32, 0x28), new Uint8Array([1, 2, 3, 0, 4, 5, 6, 200]));
    expect([...decodeTga(bytes).rgba]).toEqual([3, 2, 1, 0, 6, 5, 4, 200]);
  });
  it('odrzuca uszkodzony plik', () => {
    expect(() => decodeTga(concat(tgaHeader(2, 4, 4, 24, 0), new Uint8Array(5)))).toThrow();
  });
});

describe('ZIP', () => {
  it('czyta pliki zapisane bez kompresji', () => {
    const name = new TextEncoder().encode('icon/item/00010.tga');
    const data = new Uint8Array([1, 2, 3]);
    const local = new Uint8Array(30 + name.length); const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint32(18, 3, true); lv.setUint32(22, 3, true); lv.setUint16(26, name.length, true); local.set(name, 30);
    const central = new Uint8Array(46 + name.length); const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint32(20, 3, true); cv.setUint32(24, 3, true); cv.setUint16(28, name.length, true); cv.setUint32(42, 0, true); central.set(name, 46);
    const cdOffset = local.length + data.length;
    const eocd = new Uint8Array(22); const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, 1, true); ev.setUint16(10, 1, true); ev.setUint32(12, central.length, true); ev.setUint32(16, cdOffset, true);
    const entries = readZipEntries(concat(local, data, central, eocd));
    expect(entries.length).toBe(1);
    expect(entries[0].name).toBe('icon/item/00010.tga');
    expect([...entries[0].data]).toEqual([1, 2, 3]);
  });
  it('odrzuca plik, który nie jest ZIP-em', () => {
    expect(() => readZipEntries(new Uint8Array(40))).toThrow();
  });
});

describe('mapowanie grafik', () => {
  it('item_list.txt: pojedyncze VNUM-y i zakresy', () => {
    const map = parseItemList('10\tWEAPON\ticon/item/00010.tga\td:/ymir work/item/weapon/00010.gr2\n27001~27003\tETC\ticon/item/27001.tga\n# komentarz\n');
    expect(map.get(10)).toBe('00010');
    expect(map.get(27002)).toBe('27001');
    expect(map.size).toBe(4);
  });
  it('nazwy plików i filtrowanie śmieci z macOS', () => {
    expect(iconKey('icon\\item\\00010.TGA')).toBe('00010');
    expect(vnumFromIconKey('00010')).toBe(10);
    expect(vnumFromIconKey('ring')).toBeNull();
    expect(isIconImageName('icon/item/00010.tga')).toBe(true);
    expect(isIconImageName('__MACOSX/icon/._00010.tga')).toBe(false);
    expect(isIconImageName('readme.txt')).toBe(false);
  });
  it('ulepszona broń bez własnej grafiki używa ikony +0', () => {
    const keys = new Set(['00010', '11200']);
    expect(resolveIconKey(13, new Map(), keys)).toBe('00010');
    expect(resolveIconKey(11200, new Map(), keys)).toBe('11200');
    expect(resolveIconKey(11209, new Map([[11200, '11200']]), keys)).toBe('11200');
    expect(resolveIconKey(50, new Map(), keys)).toBeNull();
  });
});
