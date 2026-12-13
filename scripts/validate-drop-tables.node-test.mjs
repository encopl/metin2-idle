import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const drops = read('../public/data/drop_tables.json');
const report = read('../public/data/drop_import_report.json');
const items = read('../public/data/proto_items.json');
const mobs = read('../public/data/proto_mobs.json');
const levelLimits = read('../public/data/drop_level_limits.json');
const levelLimitByMob = new Map(levelLimits.records.map(row => [row.mobId, row.levelLimit]));
const itemIds = new Set(items.records.map(item => item.id));
const mobIds = new Set(mobs.records.map(mob => mob.id));
const activeGroups = drops.records.filter(group =>
  (group.type === 'drop' || group.type === 'kill') && Array.isArray(group.entries) && group.entries.length > 0
);
const runtimeGroups = drops.records.filter(group =>
  (group.type === 'drop' || group.type === 'kill' || group.type === 'limit') && Array.isArray(group.entries) && group.entries.length > 0 && (group.type !== 'limit' || Number.isSafeInteger(levelLimitByMob.get(group.mobId)))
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

test('drop report describes executable level-limit groups accurately', () => {
  const note = report.note ?? '';
  assert.match(note, /limit groups only when a verified player-level threshold exists/);
  assert.match(note, /null groups remain archived and non-executable/);
  assert.equal(runtimeGroups.filter(group => group.type === 'limit').length, levelLimits.records.length);
  assert.equal(runtimeGroups.filter(group => group.type === 'limit').length, 71);
});

test('every executable drop/kill/limit entry references a real, available proto item', () => {
  for (const group of runtimeGroups) {
    for (const entry of group.entries) {
      assert.ok(Number.isSafeInteger(entry.itemVnum) && entry.itemVnum > 0, 'positive integer item VNUM');
      assert.ok(itemIds.has(entry.itemVnum), `missing item_proto VNUM ${entry.itemVnum}`);
      assert.notEqual(entry.itemVnum, 70037, 'skill reset item must never drop');
      assert.ok(!/^(ksi[eę]ga|opaska) zapomnienia$/i.test((entry.itemName ?? '').trim()), `disabled skill reset item name must never drop: ${entry.itemName}`);
      assert.ok(Number.isSafeInteger(entry.quantity) && entry.quantity > 0, 'positive integer quantity');
      assert.ok(Number.isFinite(entry.chanceRaw) && entry.chanceRaw > 0, 'positive finite raw chance/weight');
    }
  }
});

test('nazwy wszystkich wpisów dropu są zgodne z item_proto po dokładnym VNUM', () => {
  const nameByVnum = new Map(items.records
    .filter(item => Number.isSafeInteger(item.id))
    .map(item => [item.id, item.name]));
  let checked = 0;
  let unresolvedArchived = 0;
  for (const group of drops.records) {
    for (const entry of group.entries) {
      if (!Number.isSafeInteger(entry.itemVnum)) {
        assert.equal(group.type, null, 'wpis bez VNUM może pozostać tylko archiwalny');
        unresolvedArchived++;
        continue;
      }
      const protoName = nameByVnum.get(entry.itemVnum);
      if (protoName === undefined) continue;
      assert.equal(entry.itemName, protoName, `nazwa itemu VNUM ${entry.itemVnum} w grupie mob ${group.mobId}`);
      checked++;
    }
  }
  assert.equal(checked, 4295);
  assert.equal(unresolvedArchived, 47);
});

test('executable groups have safe trigger data, level gates and known source group types', () => {
  const allowedTypes = new Set(['drop', 'kill', 'limit', null]);
  for (const group of drops.records) {
    assert.ok(allowedTypes.has(group.type), `unknown drop group type ${group.type}`);
    assert.ok(Array.isArray(group.entries), 'entries must be an array');
    if (group.type === 'limit' && group.entries.length) {
      assert.ok(Number.isSafeInteger(levelLimitByMob.get(group.mobId)) && levelLimitByMob.get(group.mobId) >= 0, `limit group ${group.mobId} needs a verified player level threshold`);
    }
    if (group.type === 'kill' && group.entries.length) {
      assert.ok(Number.isSafeInteger(group.killDrop) && group.killDrop > 0, 'active kill group needs a positive trigger denominator');
      assert.ok(group.entries.reduce((sum, entry) => sum + entry.chanceRaw, 0) > 0, 'kill weights must have a positive sum');
    }
  }
});

test('unresolved source rows remain visible while unsupported groups stay non-executable', () => {
  assert.equal(activeGroups.filter(group => !Number.isSafeInteger(group.mobId)).length, 6);
  assert.equal(activeGroups.filter(group => Number.isSafeInteger(group.mobId) && !mobIds.has(group.mobId)).length, 1);
  assert.ok(drops.records.some(group => group.type === 'limit'));
  assert.ok(drops.records.some(group => group.type === null));
  assert.equal(levelLimits.records.length, 71);
  assert.equal(drops.records.filter(group => group.type === 'limit' && !levelLimitByMob.has(group.mobId)).length, 0);
});

const bosses = read('../public/data/bosses.json');
const bossGroups = new Map();
for (const group of drops.records) {
  if (!Number.isSafeInteger(group.mobId) || (group.type !== 'drop' && group.type !== 'kill' && group.type !== 'limit')) continue;
  if (group.type === 'limit' && !levelLimitByMob.has(group.mobId)) continue;
  const list = bossGroups.get(group.mobId) ?? [];
  list.push(group);
  bossGroups.set(group.mobId, list);
}
const bossRows = bosses.map(boss => ({ boss, groups: bossGroups.get(Number(boss.id)) ?? [] }));
const bossesWithActiveDrops = bossRows.filter(row => row.groups.some(group => group.entries?.length));
const activeBossGroups = bossRows.flatMap(row => row.groups).filter(group => group.entries?.length);

test('boss drop joins stay exact-VNUM and every reward item exists in item_proto', () => {
  assert.equal(bosses.length, 626);
  assert.equal(bossRows.reduce((sum, row) => sum + row.groups.length, 0), 61);
  assert.equal(bossesWithActiveDrops.length, 47);
  assert.equal(activeBossGroups.length, 61);
  assert.equal(countEntries(activeBossGroups), 942);
  for (const row of bossRows) {
    assert.ok(mobIds.has(Number(row.boss.id)), `boss VNUM missing from mob_proto: ${row.boss.id}`);
    for (const group of row.groups) {
      for (const entry of group.entries ?? []) {
        assert.ok(itemIds.has(entry.itemVnum), `boss ${row.boss.id} references missing item VNUM ${entry.itemVnum}`);
      }
    }
  }
});

test('boss combat stats stay synchronized with their exact mob_proto VNUM', () => {
  for (const boss of bosses) {
    const mob = mobs.records.find(row => row.id === Number(boss.id));
    assert.ok(mob, `boss VNUM missing from mob_proto: ${boss.id}`);
    assert.equal(boss.level, mob.level, `boss ${boss.id} level`);
    assert.equal(boss.hp, mob.hp, `boss ${boss.id} HP`);
    assert.equal(boss.attack_min, mob.damageMin, `boss ${boss.id} minimum attack`);
    assert.equal(boss.attack_max, mob.damageMax, `boss ${boss.id} maximum attack`);
    assert.equal(boss.defense, mob.defense, `boss ${boss.id} defense`);
    assert.equal(boss.exp, mob.exp, `boss ${boss.id} EXP`);
    assert.equal(boss.yang, Math.floor((mob.goldMin + mob.goldMax) / 2), `boss ${boss.id} Yang midpoint`);
  }
});
