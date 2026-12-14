import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const [source, protoText] = await Promise.all([
  readFile(new URL('../src/game/demonTower.ts', import.meta.url), 'utf8'),
  readFile(new URL('../public/data/proto_items.json', import.meta.url), 'utf8')
]);
const proto = JSON.parse(protoText).records;
const dropData = JSON.parse(await readFile(new URL('../public/data/drop_tables.json', import.meta.url), 'utf8'));
const drops = dropData.records;
const levelLimits = JSON.parse(await readFile(new URL('../public/data/drop_level_limits.json', import.meta.url), 'utf8')).records;
const levelLimitByMob = new Map(levelLimits.map(row => [row.mobId, row.levelLimit]));
const start = source.indexOf('export const DEMON_TOWER_REAPER_CHEST_REWARDS');
const end = source.indexOf('] as const;', start);
assert.ok(start >= 0 && end > start, 'Reaper chest reward table must exist');
const table = source.slice(start, end);
const rows = [...table.matchAll(/\{ vnum: (null|\d+), name: ("(?:[^"\\]|\\.)*"), weight: ([0-9.]+) \}/g)]
  .map(match => ({ vnum: match[1] === 'null' ? null : Number(match[1]), name: JSON.parse(match[2]), weight: Number(match[3]) }));

test('pełna lista 60 nagród szkatułki zachowuje nazwy i wagi źródłowe', () => {
  assert.equal(rows.length, 60);
  assert.equal(new Set(rows.map(row => row.name)).size, rows.length, 'duplicate reward name');
  assert.ok(rows.every(row => Number.isFinite(row.weight) && row.weight > 0));
  const total = rows.reduce((sum, row) => sum + row.weight, 0);
  assert.ok(Math.abs(total - 100.007) < 0.000001, 'unexpected rounded source-weight sum ' + total);
});

test('wszystkie 46 dostępnych nagród mają zgodny VNUM i nazwę w lokalnym item_proto', () => {
  const available = rows.filter(row => row.vnum !== null && proto.some(item => item.id === row.vnum && item.name === row.name));
  assert.equal(available.length, 46);
  for (const row of rows.filter(row => row.vnum !== null)) {
    const item = proto.find(entry => entry.id === row.vnum);
    if (item) assert.equal(item.name, row.name, 'name mismatch for VNUM ' + row.vnum);
  }
  assert.equal(rows.filter(row => row.vnum === null).length, 1, 'one external VNUM remains unverified');
  const externallyMapped = rows.filter(row => row.vnum !== null && !proto.some(item => item.id === row.vnum));
  assert.equal(externallyMapped.length, 13, 'expected 13 external VNUMs without local item_proto rows');
});


const reaperChestDrop = drops.find(group =>
  group.mobId === 1093 && group.type === 'limit' &&
  group.entries.some(entry => entry.itemVnum === 50082 && entry.itemName === 'Szkat. Umarłego Rozpruw.')
);
test('Umarły Rozpruwacz ma potwierdzony 100% drop szkatułki od poziomu 75', () => {
  assert.ok(reaperChestDrop, 'missing Reaper chest limit-drop group');
  assert.equal(levelLimitByMob.get(1093), 75);
  const chest = reaperChestDrop.entries.find(entry => entry.itemVnum === 50082);
  assert.equal(chest?.chanceRaw, 100);
});

test('część puli dostępna w lokalnym prototypie jest jawnie niepełna', () => {
  const availableWeight = rows.filter(row => row.vnum !== null && proto.some(item => item.id === row.vnum && item.name === row.name))
    .reduce((sum, row) => sum + row.weight, 0);
  assert.ok(availableWeight > 0 && availableWeight < 100);
  assert.ok(Math.abs(availableWeight - 76.589) < 0.000001);
});
