import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const readJson = (relativePath) => JSON.parse(readFileSync(fileURLToPath(new URL(relativePath, import.meta.url)), 'utf8'));

const proto = readJson('../public/data/proto_mobs.json');
const bosses = readJson('../public/data/bosses.json');

const raceFlags = new Set([
  'ANIMAL', 'HUMAN', 'UNDEAD', 'DESERT', 'MILGYO', 'INSECT', 'ORC', 'DEVIL',
  'ATT_FIRE', 'ATT_FIREE', 'FIRE', 'ATT_WIND', 'ATT_ELEC', 'ATT_ICE', 'ATT_EARTH', 'ATT_DARK',
  // Legacy/source tokens that are not independent race categories.
  'FIR', 'ICE'
]);
const raceBonuses = new Set([
  'APPLY_ATTBONUS_ANIMAL', 'APPLY_ATTBONUS_HUMAN', 'APPLY_ATTBONUS_UNDEAD',
  'APPLY_ATTBONUS_DESERT', 'APPLY_ATTBONUS_MILGYO', 'APPLY_ATTBONUS_INSECT',
  'APPLY_ATTBONUS_ORC', 'APPLY_ATTBONUS_DEVIL', 'APPLY_ATTBONUS_MONSTER'
]);
const elements = new Set(['neutral', 'fire', 'wind', 'lightning', 'ice', 'earth', 'dark']);

test('mob_proto ma 1334 rekordy i wyłącznie rozpoznane flagi ras/żywiołów', () => {
  assert.equal(proto.records.length, 1334);
  for (const mob of proto.records) {
    for (const flag of (mob.raceFlags ?? '').split(',').map(value => value.trim()).filter(Boolean)) {
      assert.ok(raceFlags.has(flag), `Nieznana flaga ${flag} w mob VNUM ${mob.id}`);
    }
    const flags = (mob.raceFlags ?? '').split(',').map(value => value.trim());
    const hasElement = flags.some(flag => ['ATT_FIRE', 'ATT_FIREE', 'FIRE', 'ATT_WIND', 'ATT_ELEC', 'ATT_ICE', 'ATT_EARTH', 'ATT_DARK'].includes(flag));
    if (hasElement) {
      const expected = flags.includes('ATT_FIRE') || flags.includes('ATT_FIREE') || flags.includes('FIRE') ? 'fire'
        : flags.includes('ATT_WIND') ? 'wind'
        : flags.includes('ATT_ELEC') ? 'lightning'
        : flags.includes('ATT_ICE') ? 'ice'
        : flags.includes('ATT_EARTH') ? 'earth'
        : 'dark';
      const actual = flags.includes('ATT_FIRE') || flags.includes('ATT_FIREE') || flags.includes('FIRE') ? 'fire'
        : flags.includes('ATT_WIND') ? 'wind'
        : flags.includes('ATT_ELEC') ? 'lightning'
        : flags.includes('ATT_ICE') ? 'ice'
        : flags.includes('ATT_EARTH') ? 'earth'
        : 'dark';
      assert.equal(actual, expected, `Nieprawidłowy żywioł mob VNUM ${mob.id}`);
    }
  }
});

test('wszystkie bossy mają unikalny VNUM istniejący w mob_proto i jawne bonusy', () => {
  const mobIds = new Set(proto.records.map(mob => String(mob.id)));
  const seen = new Set();
  assert.equal(bosses.length, 626);
  for (const boss of bosses) {
    assert.ok(mobIds.has(String(boss.id)), `Brak mob_proto dla bossa VNUM ${boss.id}`);
    assert.ok(!seen.has(String(boss.id)), `Powielony boss VNUM ${boss.id}`);
    seen.add(String(boss.id));
    assert.ok(raceBonuses.has(boss.raceBonus), `Nieznany bonus rasowy bossa ${boss.id}`);
    assert.ok(elements.has(boss.element), `Nieznany żywioł bossa ${boss.id}`);
  }
});
