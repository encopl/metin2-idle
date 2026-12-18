import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const read = path => JSON.parse(readFileSync(new URL(`../public/data/${path}`, import.meta.url), 'utf8'));
const { icons } = read('wiki_icons.json');

test('ścieżki ikon Wiki mają poprawny skrót MediaWiki', () => {
  for (const path of Object.values(icons)) {
    const [a, ab, file] = path.split('/');
    const hash = createHash('md5').update(decodeURIComponent(file), 'utf8').digest('hex');
    assert.equal(a, hash[0]); assert.equal(ab, hash.slice(0, 2));
  }
});

test('znane ikony z Wiki (zweryfikowane adresy)', () => {
  assert.equal(icons['Amija'], '5/52/Amija.png');
  assert.equal(icons['Futro Wilka+'], '3/39/Futro_Wilka_%2B.png');
  assert.equal(icons['Niedźwiedzia Skóra+'], '3/37/Nied%C5%BAwiedzia_Sk%C3%B3ra_%2B.png');
});

test('każda nazwa z item_proto ma wpis', () => {
  const missing = read('proto_items.json').records
    .filter(row => row?.name && row.name !== 'By TMP4')
    .map(row => row.name.replace(/\s*\+\d+$/, '').trim())
    .filter(name => !icons[name]);
  assert.deepEqual([...new Set(missing)], []);
});
