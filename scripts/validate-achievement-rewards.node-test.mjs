import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const proto = JSON.parse(readFileSync(new URL('../public/data/proto_items.json', import.meta.url), 'utf8'));
const records = Array.isArray(proto) ? proto : proto.records;
const items = new Map(records.filter(item => Number.isSafeInteger(item.id)).map(item => [item.id, item]));
const source = readFileSync(new URL('../src/game/achievements.ts', import.meta.url), 'utf8');

test('wszystkie przedmiotowe nagrody osiągnięć mają poprawny VNUM, nazwę i ilość w item_proto', () => {
  const rewards = [...source.matchAll(/rewardItems:\s*\[\{vnum:(\d+),name:'([^']+)',quantity:(\d+)\}/g)];
  assert.equal(rewards.length, 14, 'oczekiwano 14 wpisów nagród przedmiotowych');
  for (const [, rawVnum, expectedName, rawQuantity] of rewards) {
    const vnum = Number(rawVnum);
    const quantity = Number(rawQuantity);
    const item = items.get(vnum);
    assert.ok(item, 'Brak item_proto dla nagrody osiągnięcia VNUM ' + vnum);
    assert.equal(item.name, expectedName, 'Nazwa nagrody osiągnięcia nie zgadza się dla VNUM ' + vnum);
    assert.ok(Number.isSafeInteger(quantity) && quantity > 0, 'Nieprawidłowa ilość nagrody VNUM ' + vnum);
    assert.ok(!['ITEM_WEAPON', 'ITEM_ARMOR'].includes(item.type), 'Wyposażenie VNUM ' + vnum + ' powinno być nagrodą wyboru broni/wyposażenia');
  }
});
