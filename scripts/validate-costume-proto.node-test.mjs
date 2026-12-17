import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const proto = JSON.parse(readFileSync(new URL('../public/data/proto_items.json', import.meta.url), 'utf8'));
const records = Array.isArray(proto) ? proto : proto.records;
const costumes = records.filter(item => item.type === 'ITEM_COSTUME');
const rules = readFileSync(new URL('../src/game/itemRules.ts', import.meta.url), 'utf8');
const database = readFileSync(new URL('../src/database/db.ts', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');

test('katalog kostiumów zachowuje rozdział stroju i fryzury oraz źródłowe APPLY', () => {
  assert.equal(costumes.length, 654, 'zmieniła się liczba ITEM_COSTUME — sprawdź źródło przed aktualizacją testu');
  assert.deepEqual([...new Set(costumes.map(item => item.subtype))].sort(), ['COSTUME_BODY', 'COSTUME_HAIR']);
  assert.ok(costumes.every(item => item.wear === 'NONE'), 'kostiumy w tym dumpie nie mają klasycznych flag WEAR_*');
  const withBonuses = costumes.filter(item => (item.applies ?? []).some(apply =>
    apply.type !== 'APPLY_NONE' && Number.isFinite(Number(apply.value)) && Number(apply.value) !== 0
  ));
  assert.equal(withBonuses.length, 156, 'zmieniła się liczba kostiumów z bonusami APPLY');
  const tengu = costumes.find(item => item.id === 45143);
  assert.ok(tengu, 'brak źródłowego kostiumu Maska Tengu+');
  assert.deepEqual(tengu.applies.slice(0, 2), [
    { type: 'APPLY_CAST_SPEED', value: 20 },
    { type: 'APPLY_ATTBONUS_MONSTER', value: 30 }
  ]);
});

test('dump nie deklaruje osobnego podtypu nakładki na broń', () => {
  assert.ok(costumes.every(item => item.subtype === 'COSTUME_BODY' || item.subtype === 'COSTUME_HAIR'));
});

test('sloty kosmetyczne są obecne w modelu zapisu, regułach i interfejsie', () => {
  assert.match(database, /'costumeBody'\s*\|\s*'costumeHair'/);
  assert.match(rules, /COSTUME_BODY'\)\s*return 'costumeBody'/);
  assert.match(rules, /COSTUME_HAIR'\)\s*return 'costumeHair'/);
  assert.match(app, /id: 'costumeBody', label: 'Kostium'/);
  assert.match(app, /id: 'costumeHair', label: 'Fryzura'/);
  assert.match(app, /const old = current\.equipment\?\.\[slot\]/);
  assert.match(app, /equipment: \{ \.\.\.\(current\.equipment \?\? \{\}\), \[slot\]:/);
});

test('kostiumy z ograniczeniem czasu są obsługiwane wraz z wygasaniem', () => {
  assert.match(rules, /limit\.type === 'REAL_TIME' \|\| limit\.type === 'REAL_TIME_FIRST_USE'/);
  assert.match(app, /expiryForEquip\(proto, owned\.expiresAt/);
  assert.doesNotMatch(app, /hasUnsupportedTimedEquipmentDuration/);
});
