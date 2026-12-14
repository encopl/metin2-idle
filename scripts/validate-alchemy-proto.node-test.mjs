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

test('wszystkie stałe nagrody przedmiotowe wypraw mają zgodny VNUM i nazwę w item_proto', () => {
  const rewards = [
    [71094, 'Rada Pustelnika'], [71001, 'Zwój Egzorcyzmu'], [30006, 'Ząb Orka'],
    [30047, 'Księga Klątw'], [30220, 'Kamień Duszy Jinunggyi'],
    [30015, 'Pamiątka Po Demonie'], [30060, 'Język Żaby'], [30165, 'Konar Zelkova'],
    [71026, 'Magiczny Metal'], [30221, 'Świątynny Kamień Duszy'], [30050, 'Matowy Lód'],
    [30167, 'Czerw. Konar Duchodrzewa'], [30270, 'Odłamek Smocz. Kamienia'],
    [110000, 'Surowy Smoczy Diament'], [120000, 'Surowy Smoczy Rubin'],
    [130000, 'Surowy Smoczy Jadeit'], [140000, 'Surowy Smoczy Szafir'],
    [150000, 'Surowy Smoczy Granat'], [160000, 'Surowy Smoczy Onyks'],
    [30086, 'Pamiątka Po Demonie+'], [30166, 'Certyfikat Tugyisa'], [30168, 'Notatka Przywódcy']
  ];
  for (const [vnum, expectedName] of rewards) {
    const item = itemByVnum.get(vnum) ?? items.find(row => {
      if (typeof row.id !== 'string') return false;
      const match = /^(\d+)~(\d+)$/.exec(row.id);
      return Boolean(match && vnum >= Number(match[1]) && vnum <= Number(match[2]));
    });
    assert.ok(item, `Brak item_proto dla nagrody wyprawy VNUM ${vnum}`);
    assert.equal(item.name, expectedName, `Nieprawidłowa nazwa nagrody wyprawy VNUM ${vnum}`);
  }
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


test('liczba bonusów AdditionalApplys odpowiada basis + add_min/add_max ze źródłowej tabeli', () => {
  const table = readFileSync(new URL('../public/data/dragon_soul_table.txt', import.meta.url), 'utf8');
  const source = readFileSync(new URL('../src/game/dragonSoulApplies.ts', import.meta.url), 'utf8');
  const block = table.match(/Group ApplyNumSettings\\s*\\{\\s*Group Default\\s*\\{([\\s\\S]*?)\\n\\s*\\}\\s*\\}/);
  assert.ok(block, 'brak Group ApplyNumSettings / Default');
  const values = key => {
    const row = block[1].match(new RegExp('^\\\\s*' + key + '\\\\s+([0-9\\\\s]+)$', 'm'));
    assert.ok(row, 'brak wiersza ' + key + ' w ApplyNumSettings');
    return row[1].trim().split(/\\s+/).map(Number);
  };
  const basis = values('basis');
  const addMin = values('add_min');
  const addMax = values('add_max');
  const parseCode = key => {
    const row = source.match(new RegExp('export const DRAGON_SOUL_ADDITIONAL_APPLY_' + key + ': readonly number\\\\[\\\\] = \\\\[([^\\\\]]+)\\\\]'));
    assert.ok(row, 'brak stałej Apply_' + key);
    return row[1].split(',').map(value => Number(value.trim()));
  };
  const actualMin = parseCode('MIN');
  const actualMax = parseCode('MAX');
  assert.equal(basis.length, 5);
  assert.equal(addMin.length, 5);
  assert.equal(addMax.length, 5);
  expectArrays(actualMin, basis.map((value, index) => value + addMin[index]), 'minimum');
  expectArrays(actualMax, basis.map((value, index) => value + addMax[index]), 'maximum');
});

function expectArrays(actual, expected, label) {
  assert.deepEqual(actual, expected, 'AdditionalApply ' + label + ' counts must match dragon_soul_table.txt');
}
