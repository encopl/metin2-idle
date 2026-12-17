import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const json = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const items = new Map((await json('../public/data/proto_items.json')).records.map(item => [item.id, item]));
const mobs = new Map((await json('../public/data/proto_mobs.json')).records.map(mob => [mob.id, mob]));
const bosses = new Set((await json('../public/data/bosses.json')).map(boss => String(boss.id)));
const achievements = await readFile(new URL('../src/game/achievements.ts', import.meta.url), 'utf8');

test('values[5] to rosnąca premia ulepszenia użyta przez silnik', () => {
  assert.deepEqual(items.get(180).values, [0, 0, 0, 100, 140, 0]);
  assert.equal(items.get(189).values[5], 137);
  assert.equal(items.get(11299).values[5] - items.get(11290).values[5], 27);
});

test('każde osiągnięcie bossowe wskazuje istniejącego, walczącego bossa', () => {
  const ids = [
    ...achievements.matchAll(/kind:'bossVictory',bossId:'(\d+)'/g),
    ...achievements.matchAll(/^ {4}\['[a-z-]+', '(\d+)', /gm)
  ].map(match => match[1]);
  assert.ok(ids.length > 11);
  for (const id of new Set(ids)) {
    assert.ok(bosses.has(id), `brak w bosses.json: ${id}`);
    assert.equal(mobs.get(Number(id))?.type, 'MONSTER', `nie jest potworem: ${id}`);
  }
});
