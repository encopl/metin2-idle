import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const items = JSON.parse(readFileSync(new URL('../public/data/proto_items.json', import.meta.url), 'utf8'));
const itemByVnum = new Map((Array.isArray(items) ? items : items.records).filter(item => Number.isSafeInteger(item.id)).map(item => [item.id, item]));
const taskSource = readFileSync(new URL('../src/game/biologistTasks.ts', import.meta.url), 'utf8');

test('wszystkie nagrody przedmiotowe Biologa mają zgodny VNUM, nazwę i stackability w item_proto', () => {
  const rewards = [...taskSource.matchAll(/rewardItems:\s*\[\{\s*vnum:\s*(\d+),\s*name:\s*'([^']+)',\s*quantity:\s*(\d+)\s*\}\]/g)];
  assert.equal(rewards.length, 8, 'oczekiwano ośmiu etapów z nagrodą przedmiotową');
  for (const [, rawVnum, expectedName, rawQuantity] of rewards) {
    const vnum = Number(rawVnum);
    const quantity = Number(rawQuantity);
    const item = itemByVnum.get(vnum);
    assert.ok(item, `Brak item_proto dla nagrody Biologa VNUM ${vnum}`);
    assert.equal(item.name, expectedName, `Nazwa nagrody Biologa nie zgadza się dla VNUM ${vnum}`);
    assert.ok(Number.isSafeInteger(quantity) && quantity > 0, `Nieprawidłowa ilość nagrody Biologa VNUM ${vnum}`);
    assert.ok(!String(item.antiFlag ?? '').split(/[|,\s]+/).includes('ANTI_STACK'), `Nagroda Biologa VNUM ${vnum} wymaga osobnych egzemplarzy`);
    assert.ok(!['ITEM_WEAPON', 'ITEM_ARMOR'].includes(item.type), `Nagroda Biologa VNUM ${vnum} jest wyposażeniem i nie może stackować`);
    assert.ok(!String(item.wear ?? '').split(/[|,\s]+/).some(flag => flag.startsWith('WEAR_') && flag !== 'WEAR_NONE'), `Nagroda Biologa VNUM ${vnum} ma slot wyposażenia`);
  }
});
