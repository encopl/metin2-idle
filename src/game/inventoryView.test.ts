import { describe, expect, it } from 'vitest';
import type { InventoryEntry } from '../database/db';
import { bulkSellRequests, INVENTORY_PAGE_SIZE, isAlchemyInventoryItem, splitAlchemyInventory, loadLockedIds, loadSortMode, pageCount, pageLabel, pageSlice, PAPERDOLL_LAYOUT, saveLockedIds, saveSortMode, sortInventoryForView, toggleId } from './inventoryView';

const entry = (id: string, vnum: number, name: string, quantity = 1, extra: Partial<InventoryEntry> = {}): InventoryEntry => ({ id, vnum, name, quantity, source: 'server-proto', ...extra });
const memory = () => { const map = new Map<string, string>(); return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) }; };

describe('Ekwipunek — układ i strony', () => {
  it('każdy slot wyposażenia ma jedno miejsce w układzie postaci', () => {
    const slots = PAPERDOLL_LAYOUT.map(cell => cell.slot);
    expect(new Set(slots).size).toBe(slots.length);
    expect(slots.sort()).toEqual(['belt', 'body', 'boots', 'bracelet', 'costumeBody', 'costumeHair', 'earrings', 'head', 'necklace', 'shield', 'weapon']);
    expect(PAPERDOLL_LAYOUT.filter(cell => cell.tall).map(cell => cell.slot)).toEqual(['weapon', 'body']);
  });

  it('dzieli plecak na co najmniej 10 stron po 45 pól', () => {
    expect(INVENTORY_PAGE_SIZE).toBe(45);
    expect(pageCount(0)).toBe(10);
    expect(pageCount(46)).toBe(10);
    expect(pageCount(451)).toBe(11);
    const items = Array.from({ length: 50 }, (_, i) => i);
    expect(pageSlice(items, 1)).toEqual([45, 46, 47, 48, 49]);
    expect(pageSlice(items, 9)).toEqual([]);
    expect(pageLabel(9)).toBe('X');
    expect(pageLabel(0)).toBe('I');
    expect(pageLabel(5)).toBe('VI');
  });
});

describe('Ekwipunek — sortowanie tylko do wyświetlenia', () => {
  const inventory = [entry('a', 30006, 'Ząb Orka'), entry('b', 27001, 'Czerwona Mikstura'), entry('c', 11, 'Miecz+1')];
  const types: Record<number, string> = { 30006: 'ITEM_MATERIAL', 27001: 'ITEM_USE', 11: 'ITEM_WEAPON' };
  it('wg zdobycia zachowuje kolejność, wg rodzaju grupuje', () => {
    expect(sortInventoryForView(inventory, 'acquired', () => undefined).map(e => e.id)).toEqual(['a', 'b', 'c']);
    expect(sortInventoryForView(inventory, 'type', vnum => ({ type: types[vnum!] })).map(e => e.id)).toEqual(['c', 'b', 'a']);
    expect(inventory.map(e => e.id)).toEqual(['a', 'b', 'c']);
  });
  it('zapamiętuje tryb sortowania na urządzeniu', () => {
    const store = memory();
    expect(loadSortMode(store)).toBe('acquired');
    saveSortMode('type', store);
    expect(loadSortMode(store)).toBe('type');
  });
});

describe('Ekwipunek — blokady i zbiorcza sprzedaż', () => {
  it('blokady są per postać i czyszczone z pozycji, których już nie ma', () => {
    const store = memory();
    const kept = saveLockedIds('hero', new Set(['a', 'gone']), [entry('a', 1, 'A')], store);
    expect([...kept]).toEqual(['a']);
    expect([...loadLockedIds('hero', store)]).toEqual(['a']);
    expect(loadLockedIds('other', store).size).toBe(0);
    expect([...toggleId(kept, 'a')]).toEqual([]);
  });

  it('sprzedaje tylko zaznaczone, niezablokowane i sprzedawalne — po entryId', () => {
    const inventory = [entry('a', 1, 'A', 3), entry('b', 2, 'B', 1, { sockets: [{ vnum: 28000, name: 'Kamień', applies: [] }] }), entry('c', 3, 'C', 5), entry('d', 4, 'D', 2)];
    const plan = bulkSellRequests(inventory, new Set(['a', 'b', 'c', 'd']), new Set(['c']), e => e.id !== 'd', () => 10);
    expect(plan.requests).toEqual([{ vnum: 1, quantity: 3, entryId: 'a' }, { vnum: 2, quantity: 1, entryId: 'b' }]);
    expect(plan.units).toBe(4);
    expect(plan.yang).toBe(40);
    expect(plan.socketed.map(e => e.id)).toEqual(['b']);
  });
});

describe('Ekwipunek alchemii', () => {
  it('Smocze Kamienie i odłamki idą do osobnego ekwipunku, reszta zostaje w plecaku', () => {
    const items = [entry('s', 110000, 'Surowy Smoczy Diament'), entry('f', 30270, 'Odłamek Smoczego Kamienia', 7), entry('p', 27001, 'Czerwona Mikstura'), entry('c', 50255, 'Cor Draconis')];
    const split = splitAlchemyInventory(items);
    expect(split.alchemy.map(e => e.id)).toEqual(['s', 'f']);
    expect(split.backpack.map(e => e.id)).toEqual(['p', 'c']);
    expect(isAlchemyInventoryItem({ vnum: 164004 })).toBe(true);
    expect(isAlchemyInventoryItem({ vnum: undefined })).toBe(false);
  });
});
