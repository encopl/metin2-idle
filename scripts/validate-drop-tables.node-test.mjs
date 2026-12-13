import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const drops = read('../public/data/drop_tables.json');
const report = read('../public/data/drop_import_report.json');
const items = read('../public/data/proto_items.json');
const mobs = read('../public/data/proto_mobs.json');
const itemIds = new Set(items.records.map(item => item.id));
const mobIds = new Set(mobs.records.map(mob => mob.id));
const activeGroups = drops.records.filter(group =>
  (group.type === 'drop' || group.type === 'kill') && Array.isArray(group.entries) && group.entries.length > 0
);
const countEntries = records => records.reduce((sum, group) => sum + (group.entries?.length ?? 0), 0);
const sourceMobIds = new Set(drops.records.map(group => group.mobId).filter(Number.isSafeInteger));
const activeMobIds = new Set(activeGroups.map(group => group.mobId).filter(Number.isSafeInteger));

test('drop metadata and import report match the committed source data', () => {
  const expected = {
    groups: drops.records.length,
    mobsWithDrops: sourceMobIds.size,
    entries: countEntries(drops.records),
    activeGroups: activeGroups.length,
    activeEntries: countEntries(activeGroups),
    activeMobVnums: activeMobIds.size,
    orphanActiveGroups: activeGroups.filter(group => !Number.isSafeInteger(group.mobId)).length,
    unmatchedActiveMobVnums: [...activeMobIds].filter(id => !mobIds.has(id)).length
  };
  for (const [key, value] of Object.entries(expected)) {
    assert.equal(drops.meta.counts[key], value, `drop_tables.meta.counts.${key}`);
    assert.equal(report.counts[key], value, `drop_import_report.counts.${key}`);
  }
  assert.deepEqual(drops.meta.counts.groupsByType, report.counts.groupsByType);
});

test('every executable drop/kill entry references a real, available proto item', () => {
  for (const group of activeGroups) {
    for (const entry of group.entries) {
      assert.ok(Number.isSafeInteger(entry.itemVnum) && entry.itemVnum > 0, 'positive integer item VNUM');
      assert.ok(itemIds.has(entry.itemVnum), `missing item_proto VNUM ${entry.itemVnum}`);
      assert.notEqual(entry.itemVnum, 70037, 'skill reset item must never drop');
      assert.ok(Number.isSafeInteger(entry.quantity) && entry.quantity > 0, 'positive integer quantity');
      assert.ok(Number.isFinite(entry.chanceRaw) && entry.chanceRaw > 0, 'positive finite raw chance/weight');
    }
  }
});

test('executable groups have safe trigger data and known source group types', () => {
  const allowedTypes = new Set(['drop', 'kill', 'limit', 'null']);
  for (const group of drops.records) {
    assert.ok(allowedTypes.has(group.type), `unknown drop group type ${group.type}`);
    assert.ok(Array.isArray(group.entries), 'entries must be an array');
    if (group.type === 'drop' && group.entries.length) {
      assert.ok(Number.isSafeInteger(group.mobId) && group.mobId > 0, 'active drop group needs a mob VNUM');
    }
    if (group.type === 'kill' && group.entries.length) {
      assert.ok(Number.isSafeInteger(group.killDrop) && group.killDrop > 0, 'active kill group needs a positive trigger denominator');
      assert.ok(group.entries.reduce((sum, entry) => sum + entry.chanceRaw, 0) > 0, 'kill weights must have a positive sum');
    }
  }
});

test('unresolved and unsupported source rows remain visible but are not executable rewards', () => {
  assert.equal(activeGroups.filter(group => !Number.isSafeInteger(group.mobId)).length, 6);
  assert.equal(activeGroups.filter(group => !mobIds.has(group.mobId)).length, 1);
  assert.ok(drops.records.some(group => group.type === 'limit'));
  assert.ok(drops.records.some(group => group.type === 'null'));
});
