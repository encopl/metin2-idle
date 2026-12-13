import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const items = read('../public/data/proto_items.json').records;
const drops = read('../public/data/drop_tables.json').records;
const mobs = read('../public/data/proto_mobs.json').records;
const limits = read('../public/data/drop_level_limits.json').records;
const itemByVnum = new Map(items.filter(item => typeof item.id === 'number').map(item => [item.id, item]));
const mobIds = new Set(mobs.map(mob => mob.id));
const levelLimitByMob = new Map(limits.map(row => [row.mobId, row.levelLimit]));

test('item_proto zawiera pełne 150 zakresów Smoczych Kamieni z poprawnym slotem', () => {
  const types = [
    { base: 110_000, slot: 'DS_SLOT1' },
    { base: 120_000, slot: 'DS_SLOT2' },
    { base: 130_000, slot: 'DS_SLOT3' },
    { base: 140_000, slot: 'DS_SLOT4' },
    { base: 150_000, slot: 'DS_SLOT5' },
    { base: 160_000, slot: 'DS_SLOT6' }
  ];
  const byRangeStart = new Map(items.filter(item => item.type === 'ITEM_DS').map(item => [Number(String(item.id).split('~')[0]), item]));
  let checked = 0;
  for (const type of types) {
    for (let grade = 0; grade < 5; grade++) {
      for (let step = 0; step < 5; step++) {
        const start = type.base + grade * 1_000 + step * 100;
        const row = byRangeStart.get(start);
        assert.ok(row, `Brak zakresu Smoczego Kamienia VNUM ${start}~${start + 99}`);
        assert.equal(row.id, `${start}~${start + 99}`);
        assert.equal(row.subtype, type.slot, `Nieprawidłowy slot dla VNUM ${start}`);
        checked++;
      }
    }
  }
  assert.equal(checked, 150);
  assert.equal(byRangeStart.size, 150, 'brak dodatkowych nieobsłużonych zakresów ITEM_DS');
});

test('VNUM-y surowych odłamków i Cor mają zgodny typ prototypu', () => {
  assert.equal(itemByVnum.get(30_270)?.name, 'Odłamek Smocz. Kamienia');
  assert.equal(itemByVnum.get(30_270)?.type, 'ITEM_QUEST');
  assert.equal(itemByVnum.get(50_255)?.name, 'Cor Draconis (surowe)');
  assert.equal(itemByVnum.get(50_255)?.type, 'ITEM_GIFTBOX');
});

test('osierocona grupa limit VNUM 2475 pozostaje nieaktywna bez mob_proto', () => {
  const orphanLimitGroups = drops.filter(group =>
    group.type === 'limit' && group.entries?.length &&
    Number.isSafeInteger(group.mobId) && !mobIds.has(group.mobId)
  );
  assert.equal(orphanLimitGroups.length, 1);
  assert.equal(orphanLimitGroups[0].mobId, 2475);
  assert.equal(orphanLimitGroups[0].entries.length, 13);
  assert.equal(levelLimitByMob.get(2475), 85);
});

test('specjalne zwoje i materiały mają rzeczywiste VNUM-y oraz zgodne nazwy item_proto', () => {
  const expectedItems = new Map([
    [25040, 'Zwój Błogosławieństwa'],
    [25041, 'Magiczny Kamień'],
    [39022, 'Zwój Boga Smoków'],
    [39014, 'Zwój Wojny'],
    [39007, 'Podręcznik Kowala'],
    [70027, 'Notatka Kowala'],
    [70028, 'Notatka Mędrca'],
    [30015, 'Pamiątka Po Demonie'],
    [100300, 'Zielona Smocza Fasola'],
    [100400, 'Niebieska Smocza Fasola'],
    [100500, 'Różowa Smocza Fasola']
  ]);
  for (const [vnum, expectedName] of expectedItems) {
    assert.equal(itemByVnum.get(vnum)?.name, expectedName, `item_proto VNUM ${vnum}`);
  }
});

test('wszystkie VNUM-y używane przez drop Pamiątki Po Demonie istnieją w mob_proto', () => {
  const demonTowerVnums = [
    1001, 1002, 1003, 1004,
    1031, 1032, 1033, 1034, 1037,
    1061, 1062, 1063, 1064, 1067,
    1091, 1092
  ];
  for (const vnum of demonTowerVnums) {
    const mob = mobs.find(row => row.id === vnum);
    assert.ok(mob, `Brak mob_proto dla dropu Pamiątki Po Demonie VNUM ${vnum}`);
    assert.match(mob.name, /demon/i, `VNUM ${vnum} nie wygląda na potwora Wieży Demonów`);
  }
});
