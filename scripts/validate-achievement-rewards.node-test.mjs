import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const proto = JSON.parse(readFileSync(new URL('../public/data/proto_items.json', import.meta.url), 'utf8'));
const records = Array.isArray(proto) ? proto : proto.records;
const items = new Map(records.filter(item => Number.isSafeInteger(item.id)).map(item => [item.id, item]));
const source = readFileSync(new URL('../src/game/achievements.ts', import.meta.url), 'utf8');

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
      assert.ok(!['ITEM_WEAPON', 'ITEM_ARMOR'].includes(item.type), 'Wyposażenie VNUM ' + vnum + ' nie powinno być zwykłą nagrodą przedmiotową');
      assert.equal(typeof item.antiFlag, 'string', 'Brak metadanych antiFlag w item_proto dla VNUM ' + vnum);
      checked += 1;
    }
  }
  assert.ok(checked >= 20, 'zweryfikowano zbyt mało pozycji nagród: ' + checked);
});
