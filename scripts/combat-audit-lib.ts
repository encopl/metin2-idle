/**
 * Symulacja audytowa walki dla 8 specjalizacji (narzędzie dokumentacyjne, nie część buildu).
 * Uruchomienie: `npx tsx scripts/combat-audit.ts [--quick]`
 *
 * Postać referencyjna: bez ekwipunku, statystyka główna klasy rozwijana do 90, potem VIT,
 * punkty umiejętności rozdzielane po 17 na kolejne umiejętności ataku/leczenia, potem pasywne.
 * Cele: najlepszy bezpieczny cel z rankHuntTargets (to, co wybrałby gracz), cel +5 poziomów,
 * cel z najwyższą odpornością na magię w paśmie poziomów oraz boss z bosses.json.
 * RNG jest deterministyczny (mulberry32), więc wyniki są powtarzalne.
 */
import { readFileSync } from 'node:fs';
import type { BossRecord, CharacterSave, MobCombatTarget } from '../src/database/db';
import { skillsForSpecialization } from '../src/game/classSkills';
import { initialStatus, statusPointsForLevel } from '../src/game/status';
import { specializationBonuses } from '../src/game/specializationRules';
import { expNeededFor, grantExp, hydrateMobCombatTarget, rankHuntTargets, simulate, characterBonuses, type MobProtoHydrationData } from '../src/engine/idle';
import { enrichBossesWithProto, isBossCombatDataValid, simulateBossFight, startBossFight } from '../src/engine/bosses';

const protoRaw = JSON.parse(readFileSync('public/data/proto_mobs.json', 'utf8'));
export const protoMobs: (MobProtoHydrationData & { rank?: string; aiFlags?: string | null })[] = Array.isArray(protoRaw) ? protoRaw : protoRaw.records;
const bossRows: BossRecord[] = JSON.parse(readFileSync('public/data/bosses.json', 'utf8'));
export const bosses = enrichBossesWithProto(bossRows, protoMobs as never).filter(isBossCombatDataValid);

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function withSeed<T>(seed: number, fn: () => T): T {
  const original = Math.random;
  Math.random = mulberry32(seed);
  try { return fn(); } finally { Math.random = original; }
}

const MAIN_STAT = { warrior: 'str', sura: 'str', shaman: 'int', ninja: 'dex' } as const;
const SPEC_MAIN_STAT: Record<string, 'str' | 'int' | 'dex'> = { 'black-magic': 'int' };

export function referenceCharacter(classId: CharacterSave['classId'], specializationId: string, level: number, withSkills = true): CharacterSave {
  const status = initialStatus(classId);
  const base = {
    id: 'audit', name: 'Audyt', classId, specializationId, level: 1, exp: 0, skillPoints: 0, skillLevel: 0, skillMastery: 'basic', skillBookSuccesses: 0,
    skillStoneSuccesses: 0, skillNextBookAt: 0, skillProgress: {}, createdAt: '', updatedAt: '',
    hp: 100 + specializationBonuses({ specializationId }).maxHp + status.vit * 40, maxHp: 100, mp: 105 + status.int * 20, maxMp: 105,
    status, statusPoints: 0, attack: 12, defense: 3, magicAttack: 2, magicDefense: 1, yang: 0, kills: 0, lastSimulatedAt: 0, totalOfflineSeconds: 0,
    battleLog: [], huntQuests: { active: null, completedIds: [] }, inventory: [], equipment: {}, expedition: null, autoCombat: true,
    bossCooldowns: {}, activeBossFight: null, targetMob: null, combatState: { enemyHp: 47, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 }
  } as unknown as CharacterSave;
  let exp = 0;
  for (let l = 1; l < level; l++) exp += expNeededFor(l);
  const c = grantExp(base, exp, 0);
  // Rozdziel punkty statusu: główna statystyka do 90, potem VIT.
  const main = SPEC_MAIN_STAT[specializationId] ?? MAIN_STAT[classId];
  let points = statusPointsForLevel(level);
  const next = { ...c.status };
  while (points > 0 && next[main] < 90) { next[main]++; points--; }
  while (points > 0 && next.vit < 90) { next.vit++; points--; }
  c.status = next; c.statusPoints = 0;
  // Rozdziel punkty umiejętności: ataki/leczenie po 17, potem pasywne.
  const skills = skillsForSpecialization(specializationId);
  const ordered = [...skills.filter(s => s.role !== 'passive'), ...skills.filter(s => s.role === 'passive')];
  let skillPoints = withSkills ? c.skillPoints : 0;
  const progress: CharacterSave['skillProgress'] = {};
  for (const skill of ordered) {
    const pts = Math.min(17, skillPoints);
    skillPoints -= pts;
    progress![skill.id] = { basicPoints: pts, mastery: 'basic', bookSuccesses: 0, stoneSuccesses: 0, nextAttemptAt: 0 };
  }
  c.skillProgress = progress; c.skillPoints = skillPoints;
  const bonuses = characterBonuses(c, 0);
  c.hp = c.maxHp + bonuses.maxHp; c.mp = c.maxMp + bonuses.maxMp;
  return c;
}

export function targetFrom(mob: MobProtoHydrationData): MobCombatTarget {
  return hydrateMobCombatTarget({ id: mob.id, name: mob.name ?? `Mob ${mob.id}`, level: mob.level, hp: mob.hp!, damageMin: mob.damageMin!, damageMax: mob.damageMax!, defense: mob.defense!, exp: mob.exp!, goldMin: mob.goldMin!, goldMax: mob.goldMax! }, mob);
}

export interface RunStats { kills: number; deaths: number; exp: number; casts: number; mpSpent: number; heals: number; minMp: number; nanOrNegative: boolean }

/** Online-like: one simulate() call per second, counting new log events. */
export function runHunt(c0: CharacterSave, target: MobCombatTarget | null, seconds: number, seed: number, step = 1): { c: CharacterSave; stats: RunStats } {
  return withSeed(seed, () => {
    let c: CharacterSave = { ...c0, targetMob: target, lastSimulatedAt: 0, combatState: { enemyHp: target?.hp ?? 47, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 } };
    const stats: RunStats = { kills: 0, deaths: 0, exp: 0, casts: 0, mpSpent: 0, heals: 0, minMp: c.mp, nanOrNegative: false };
    const startLevel = c.level;
    let expBefore = 0; for (let l = 1; l < startLevel; l++) expBefore += expNeededFor(l);
    for (let s = step; s <= seconds; s += step) {
      const before = c.battleLog.length ? c.battleLog[c.battleLog.length - 1] : null;
      c = simulate(c, step, s * 1000);
      const startIndex = before ? c.battleLog.lastIndexOf(before) + 1 : 0;
      for (const event of c.battleLog.slice(startIndex)) {
        if (event.kind === 'death') stats.deaths++;
        const cast = /^Użyto umiejętności: .*\(-(\d+) PE\)/.exec(event.text);
        if (cast) { stats.casts++; stats.mpSpent += Number(cast[1]); }
        if (event.text.startsWith('✚ Leczenie')) stats.heals++;
      }
      stats.minMp = Math.min(stats.minMp, c.mp);
      if (!Number.isFinite(c.hp) || !Number.isFinite(c.mp) || c.mp < 0 || !Number.isFinite(c.combatState.enemyHp)) stats.nanOrNegative = true;
    }
    stats.kills = c.kills - c0.kills;
    let expAfter = c.exp; for (let l = 1; l < c.level; l++) expAfter += expNeededFor(l);
    stats.exp = expAfter - (expBefore + c0.exp);
    return { c, stats };
  });
}

export function pickTargets(c: CharacterSave) {
  const band = protoMobs.filter(m => (m.type === 'MONSTER') && m.rank !== 'BOSS' && m.rank !== 'KING' && m.level !== null && m.hp && m.hp > 0);
  const near = band.filter(m => Math.abs((m.level ?? 0) - c.level) <= 10);
  // Powyżej najwyższego poziomu potworów (107) bierzemy najlepszy dostępny cel z całego zakresu.
  const ranked = rankHuntTargets(c, near.length ? near : band, 0);
  const best = ranked.find(r => r.sustainable)?.mob ?? ranked[0]?.mob;
  const stronger = band.filter(m => (m.level ?? 0) >= c.level + 4 && (m.level ?? 0) <= c.level + 6).sort((a, b) => (b.exp ?? 0) - (a.exp ?? 0))[0];
  const resistant = band.filter(m => Math.abs((m.level ?? 0) - c.level) <= 5).sort((a, b) => ((b.resistances?.magic ?? 0) - (a.resistances?.magic ?? 0)) || ((b.hp ?? 0) - (a.hp ?? 0)))[0];
  const boss = bosses.filter(b => b.level !== null && Math.abs(b.level - c.level) <= 8).sort((a, b) => Math.abs(a.level! - c.level) - Math.abs(b.level! - c.level))[0];
  return { best, stronger, resistant, boss };
}

export function bossRun(c0: CharacterSave, boss: BossRecord, seed: number) {
  return withSeed(seed, () => {
    let c = startBossFight({ ...c0, lastSimulatedAt: 0 }, boss, 0);
    let seconds = 0;
    while (c.activeBossFight && seconds < 3600) { seconds++; c = simulateBossFight(c, boss, 1, seconds * 1000); }
    const won = (c.bossVictories?.[boss.id] ?? 0) > 0;
    return { won, seconds, hpLeft: c.hp };
  });
}

