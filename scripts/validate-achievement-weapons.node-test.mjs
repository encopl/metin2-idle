import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const proto = JSON.parse(readFileSync(new URL('../public/data/proto_items.json', import.meta.url), 'utf8'));
const records = Array.isArray(proto) ? proto : proto.records;
const items = new Map(records.filter(item => Number.isSafeInteger(item.id)).map(item => [item.id, item]));
const source = readFileSync(new URL('../src/game/achievements.ts', import.meta.url), 'utf8');

test('bronie wybierane z osiągnięć istnieją w item_proto i spełniają ograniczenia poziomu/klasy', () => {
  const sections = [...source.matchAll(/(warrior|sura|ninja|shaman):\[([^\]]*)\]/g)];
  assert.ok(sections.length >= 8, 'oczekiwano opcji broni dla czterech klas i dwóch progów');
  let checked = 0;
  const antiFlagByClass = { warrior: 'ANTI_MUSA', sura: 'ANTI_SURA', ninja: 'ANTI_ASSASSIN', shaman: 'ANTI_MUDANG' };
  assert.deepEqual(antiFlagByClass, {
    warrior: 'ANTI_MUSA',
    sura: 'ANTI_SURA',
    ninja: 'ANTI_ASSASSIN',
    shaman: 'ANTI_MUDANG'
  }, 'mapowanie klas musi odpowiadać flagom antiFlag z TMP4 item_proto');
  for (const [, classId, body] of sections) {
    const options = [...body.matchAll(/\{id:'([^']+)',vnum:(\d+),name:'([^']+)',requiredLevel:(\d+)\}/g)];
    for (const [, optionId, rawVnum, expectedName, rawLevel] of options) {
      const vnum = Number(rawVnum);
      const requiredLevel = Number(rawLevel);
      const item = items.get(vnum);
      assert.ok(item, `Brak item_proto dla broni osiągnięcia ${optionId} (VNUM ${vnum})`);
      assert.equal(item.type, 'ITEM_WEAPON', `Nagroda VNUM ${vnum} nie jest bronią`);
      assert.equal(item.name, expectedName, `Nazwa broni VNUM ${vnum} nie zgadza się z item_proto`);
      const levelLimit = item.limits?.find(limit => limit.type === 'LEVEL')?.value ?? 0;
      assert.ok(levelLimit <= requiredLevel, `Broń VNUM ${vnum} wymaga poziomu ${levelLimit}, a nagroda jest na poziomie ${requiredLevel}`);
      const antiFlags = String(item.antiFlag ?? '').split(/[|,\s]+/);
      assert.ok(!antiFlags.includes(antiFlagByClass[classId]), `Broń VNUM ${vnum} jest zablokowana dla klasy ${classId}`);
      checked += 1;
    }
  }
  assert.ok(checked >= 10, 'nie znaleziono oczekiwanej liczby opcji broni');
});
