import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const proto = JSON.parse(readFileSync(new URL('../public/data/proto_items.json', import.meta.url), 'utf8'));
const records = Array.isArray(proto) ? proto : proto.records;
const items = new Map(records.filter(item => Number.isSafeInteger(item.id)).map(item => [item.id, item]));
const refineSource = readFileSync(new URL('../src/game/refineScrollDrops.ts', import.meta.url), 'utf8');
const specialSource = readFileSync(new URL('../src/game/specialMaterialDrops.ts', import.meta.url), 'utf8');

function expectedStackable(item) {
  const wear = (item.wear ?? '').split('|').map(flag => flag.trim());
  if (item.type === 'ITEM_WEAPON' || item.type === 'ITEM_ARMOR' ||
      wear.some(flag => flag.startsWith('WEAR_') && flag !== 'WEAR_NONE')) return false;
  return !(item.antiFlag ?? '').split('|').some(flag => flag.trim() === 'ANTI_STACK');
}

test('specjalne zwoje dropu mają zgodny VNUM, nazwę, typ i zasady stackowania z item_proto', () => {
  const block = refineSource.match(/REFINE_SCROLL_ITEMS[^=]*=\s*\{([\s\S]*?)\n\};/);
  assert.ok(block, 'nie można odczytać tabeli REFINE_SCROLL_ITEMS');
  const entries = [...block[1].matchAll(/(?:'([^']+)'|([a-z][a-z-]*)):\s*\{[^}]*?name:\s*'([^']+)'[^}]*?vnum:\s*(\d+)[^}]*?stackable:\s*(true|false)/g)];
  assert.equal(entries.length, 6, 'oczekiwano sześciu zwojów opartych na item_proto');
  const checked = new Set();
  for (const [, quotedKey, bareKey, expectedName, rawVnum, rawStackable] of entries) {
    const key = quotedKey ?? bareKey;
    const vnum = Number(rawVnum);
    const item = items.get(vnum);
    assert.ok(item, key + ': brak VNUM ' + vnum + ' w item_proto');
    assert.equal(item.name, expectedName, key + ': nazwa nie zgadza się z item_proto');
    assert.equal(item.type, 'ITEM_USE', key + ': zwój musi być ITEM_USE');
    assert.equal(rawStackable === 'true', expectedStackable(item), key + ': błędna flaga stackowania względem antiFlag/wear');
    checked.add(vnum);
  }
  for (const [vnum, name] of [[70027, 'Notatka Kowala'], [70028, 'Notatka Mędrca']]) {
    const item = items.get(vnum);
    assert.ok(item, 'brak notatki VNUM ' + vnum);
    assert.equal(item.name, name);
    assert.equal(item.type, 'ITEM_USE');
    assert.equal(expectedStackable(item), false, 'notatki ANTI_STACK muszą pozostać osobnymi egzemplarzami');
    checked.add(vnum);
  }
  assert.equal(checked.size, 8);
});

test('Pamiątka Po Demonie ma prawidłowy VNUM, nazwę i stackowalny typ materiału', () => {
  const vnumMatch = specialSource.match(/DEMON_MEMORIAL_VNUM\s*=\s*(\d+)/);
  const nameMatch = specialSource.match(/DEMON_MEMORIAL_NAME\s*=\s*'([^']+)'/);
  assert.ok(vnumMatch && nameMatch, 'brak definicji Pamiątki Po Demonie');
  const vnum = Number(vnumMatch[1]);
  const item = items.get(vnum);
  assert.ok(item, 'brak Pamiątki Po Demonie w item_proto');
  assert.equal(item.name, nameMatch[1]);
  assert.equal(item.type, 'ITEM_MATERIAL');
  assert.equal(expectedStackable(item), true);
  assert.match(specialSource, /source:\s*'server-proto'[\s\S]*?vnum:\s*DEMON_MEMORIAL_VNUM/);
});
