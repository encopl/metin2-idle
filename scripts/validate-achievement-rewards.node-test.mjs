import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const proto = JSON.parse(readFileSync(new URL('../public/data/proto_items.json', import.meta.url), 'utf8'));
const records = Array.isArray(proto) ? proto : proto.records;
const items = new Map(records.filter(item => Number.isSafeInteger(item.id)).map(item => [item.id, item]));
const source = readFileSync(new URL('../src/game/achievements.ts', import.meta.url), 'utf8');
const itemRules = readFileSync(new URL('../src/game/itemRules.ts', import.meta.url), 'utf8');
const unavailableMatch = itemRules.match(/UNAVAILABLE_ITEM_VNUMS\s*=\s*new Set<number>\(\[([^\]]*)\]\)/);
assert.ok(unavailableMatch, 'nie można odczytać listy wyłączonych VNUM-ów');
const unavailableVnums = new Set([...unavailableMatch[1].matchAll(/\d+/g)].map(match => Number(match[0])));

const CRAFTING_MATERIALS = new Set([51001, 70031]);

test('wszystkie przedmiotowe nagrody osiągnięć mają poprawny VNUM, nazwę i ilość w item_proto', () => {
  const rewardBlocks = [...source.matchAll(/rewardItems:\s*\[([^\]]*)\]/g)];
  assert.ok(rewardBlocks.length >= 10, 'nie znaleziono oczekiwanych bloków nagród osiągnięć');
  let checked = 0;
  for (const [, block] of rewardBlocks) {
    const entries = [...block.matchAll(/\{\s*vnum:\s*(\d+)\s*,\s*name:\s*'([^']+)'\s*,\s*quantity:\s*(\d+)\s*\}/g)];
    assert.ok(entries.length > 0, 'blok nagród osiągnięcia nie zawiera poprawnej pozycji');
    for (const [, rawVnum, expectedName, rawQuantity] of entries) {
      const vnum = Number(rawVnum);
      const quantity = Number(rawQuantity);
      const item = items.get(vnum);
      assert.ok(item, 'Brak item_proto dla nagrody osiągnięcia VNUM ' + vnum);
      assert.equal(item.name, expectedName, 'Nazwa nagrody osiągnięcia nie zgadza się dla VNUM ' + vnum);
      assert.ok(Number.isSafeInteger(quantity) && quantity > 0, 'Nieprawidłowa ilość nagrody VNUM ' + vnum);
      // D-10-2: materiały przerabiania u Angmura (Odłamek Energii, Broszura Szermierki) mają w item_proto typ ITEM_NONE.
      if (CRAFTING_MATERIALS.has(vnum)) assert.equal(item.type, 'ITEM_NONE', 'Materiał VNUM ' + vnum + ' ma nieoczekiwany typ');
      else assert.equal(item.type, 'ITEM_USE', 'Nagroda VNUM ' + vnum + ' musi być przedmiotem użytkowym');
      assert.ok(!unavailableVnums.has(vnum), 'Wyłączony VNUM ' + vnum + ' nie może być nagrodą osiągnięcia');
      assert.notEqual(item.type, 'ITEM_SKILLFORGET', 'Przedmiot cofania umiejętności nie może być nagrodą');
      assert.ok(!/^(ksi[eę]ga|opaska) zapomnienia$/i.test(item.name.trim()), 'Przedmiot Zapomnienia nie może być nagrodą');
      assert.equal(typeof item.antiFlag, 'string', 'Brak metadanych antiFlag w item_proto dla VNUM ' + vnum);
      checked += 1;
    }
  }
  assert.ok(checked >= 20, 'zweryfikowano zbyt mało pozycji nagród: ' + checked);
});
