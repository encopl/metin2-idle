import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const [source, protoText] = await Promise.all([
  readFile(new URL('../src/game/demonTower.ts', import.meta.url), 'utf8'),
  readFile(new URL('../public/data/proto_items.json', import.meta.url), 'utf8')
]);
const proto = JSON.parse(protoText).records;
const start = source.indexOf('export const DEMON_TOWER_REAPER_CHEST_REWARDS');
const end = source.indexOf('] as const;', start);
assert.ok(start >= 0 && end > start, 'Reaper chest reward table must exist');
const table = source.slice(start, end);
const rows = [...table.matchAll(/\{ vnum: (\d+), name: ("(?:[^"\\]|\\.)*"), weight: ([0-9.]+) \}/g)]
  .map(match => ({ vnum: Number(match[1]), name: JSON.parse(match[2]), weight: Number(match[3]) }));

test('szkatułka Rozpruwacza: wszystkie zaimportowane VNUM-y i nazwy są zgodne z item_proto', () => {
  assert.equal(rows.length, 46, 'expected only the 46 source rewards present in local item_proto');
  assert.equal(new Set(rows.map(row => row.vnum)).size, rows.length, 'duplicate reward VNUM');
  for (const row of rows) {
    assert.ok(Number.isFinite(row.weight) && row.weight > 0, 'invalid weight for ' + row.vnum);
    const item = proto.find(entry => entry.id === row.vnum);
    assert.ok(item, 'missing item_proto VNUM ' + row.vnum);
    assert.equal(item.name, row.name, 'name mismatch for VNUM ' + row.vnum);
  }
});

test('waga puli jest jawnie niepełna, a nie podszywa się pod oficjalne 100%', () => {
  const total = rows.reduce((sum, row) => sum + row.weight, 0);
  assert.ok(total > 0 && total < 100, 'expected partial source weight pool, got ' + total);
  assert.ok(Math.abs(total - 76.589) < 0.000001, 'unexpected source-weight sum ' + total);
});
