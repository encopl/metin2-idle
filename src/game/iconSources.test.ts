import { describe, expect, it } from 'vitest';
import { iconUrlsForItem, m2IconDbUrls } from './iconPack';

describe('źródła ikon', () => {
  it('broń +3 używa ikony +0 z M2 IconDB', () => {
    expect(m2IconDbUrls(13, 'ITEM_WEAPON')[0]).toBe('https://img.m2icondb.com/00010.png');
  });
  it('zwykły przedmiot: najpierw własny VNUM', () => {
    expect(m2IconDbUrls(27001, 'ITEM_USE')[0]).toBe('https://img.m2icondb.com/27001.png');
  });
  it('kolejność: M2 IconDB przed Wiki, bez duplikatów', () => {
    const urls = iconUrlsForItem(10, 'Miecz+0', 'ITEM_WEAPON');
    expect(urls[0]).toBe('https://img.m2icondb.com/00010.png');
    expect(new Set(urls).size).toBe(urls.length);
  });
  it('brak VNUM — brak adresów M2 IconDB', () => {
    expect(m2IconDbUrls(null)).toEqual([]);
  });
});
