// @ts-ignore -- node:fs bez @types/node; testy uruchamia Vitest w Node.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { CharacterSave, InventoryEntry } from '../database/db';
import { normalizeCharacter } from '../database/save';
import { grantExp } from '../engine/idle';
import {
  ACHIEVEMENTS, claimAchievementReward, claimAllAchievementRewards, evaluateAchievements, syncedAchievementSave
} from './achievements';
import { EVOLUTION_RECIPES, evolveInventoryItem, OWNER_JEWELRY_CHAINS, OWNER_JEWELRY_RECIPE_ID, type EvolutionProto } from './itemEvolution';
import { MAX_CHARACTER_LEVEL } from './expCurve';
import { bossHpThresholdQuestion, HP_POTIONS, hpPotionStock } from './potions';
import { buildGuidance, endgameGoalAtCap } from './playerGuidance';
import { STORY_QUESTS } from './storyQuests';
import { initialStatus } from './status';

/**
 * Stage 11A (19.12.2026): regresja zmian Stage 10 (D-10-0…D-10-4) działających razem — jednorazowość nagród,
 * brak duplikacji, brak ujemnego Yang, stare zapisy 120 / 121+ i osiągnięcia końca sag.
 */
const protos: (EvolutionProto & { shopBuy?: number | null })[] = JSON.parse(readFileSync('public/data/proto_items.json', 'utf8')).records;
const byId = new Map(protos.map(p => [p.id, p]));
const bossIds = new Set((JSON.parse(readFileSync('public/data/bosses.json', 'utf8')) as { id: string }[]).map(b => String(b.id)));

function character(overrides: Partial<CharacterSave> = {}): CharacterSave {
  return {
    id: 's11', name: 'S11', classId: 'warrior', specializationId: 'body', level: 120, exp: 0, skillPoints: 0, skillLevel: 0, skillMastery: 'basic',
    skillBookSuccesses: 0, skillStoneSuccesses: 0, skillNextBookAt: 0, createdAt: '', updatedAt: '', hp: 100, maxHp: 100, mp: 10, maxMp: 10,
    status: initialStatus('warrior'), statusPoints: 0, attack: 10, defense: 10, magicAttack: 10, magicDefense: 10, yang: 0, kills: 0,
    lastSimulatedAt: 0, totalOfflineSeconds: 0, battleLog: [], inventory: [], equipment: {}, expedition: null, autoCombat: false,
    combatState: { enemyHp: 1, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 }, ...overrides
  };
}
const story = (count: number) => ({ activeQuestId: null, progress: 0, completedIds: STORY_QUESTS.slice(0, count).map(q => q.id), pendingDecisionId: null, decisions: {} });
const jewelryMaterials = (times = 1): InventoryEntry[] => EVOLUTION_RECIPES[OWNER_JEWELRY_RECIPE_ID].materials.map(m => ({ id: `m-${m.vnum}`, name: m.name, quantity: m.quantity * times, source: 'server-proto', vnum: m.vnum }));
const neck9 = (): InventoryEntry => ({ id: 'neck', name: byId.get(16209)!.name!, quantity: 1, source: 'server-proto', vnum: 16209, refineLevel: 9 });

describe('Stage 11A: osiągnięcia — dane i jednorazowość', () => {
  it('identyfikatory unikalne, nagrody nieujemne i całkowite, przedmioty nagród istnieją w item_proto pod tą samą nazwą', () => {
    expect(new Set(ACHIEVEMENTS.map(a => a.id)).size).toBe(ACHIEVEMENTS.length);
    for (const a of ACHIEVEMENTS) {
      expect(Number.isSafeInteger(a.rewardExp) && a.rewardExp >= 0, a.id).toBe(true);
      expect(Number.isSafeInteger(a.rewardYang) && a.rewardYang >= 0, a.id).toBe(true);
      for (const item of a.rewardItems ?? []) {
        expect(byId.get(item.vnum)?.name, `${a.id} → ${item.vnum}`).toBe(item.name);
        expect(Number.isSafeInteger(item.quantity) && item.quantity > 0).toBe(true);
      }
    }
  });

  it('osiągnięcia bossowe wskazują bossów z danych gry', () => {
    for (const a of ACHIEVEMENTS) if (a.rule.kind === 'bossVictory') expect(bossIds.has(a.rule.bossId), a.id).toBe(true);
  });

  it('progi końca sag odpowiadają liczbie misji (52 = koniec Sagi II, 60 = wszystkie), poziom 120 = limit', () => {
    expect(STORY_QUESTS).toHaveLength(60);
    const byIdA = new Map(ACHIEVEMENTS.map(a => [a.id, a]));
    expect(byIdA.get('dragon-fires')!.rule).toEqual({ kind: 'story', value: 52 });
    expect(byIdA.get('dragon-awakening')!.rule).toEqual({ kind: 'story', value: 60 });
    expect(byIdA.get('max-level')!.rule).toEqual({ kind: 'level', value: MAX_CHARACTER_LEVEL });
    // Misja 53 otwiera Sagę III (poziom 120), więc 52 misje to dokładnie koniec Sagi II.
    expect(STORY_QUESTS[52].levelRequired).toBe(MAX_CHARACTER_LEVEL);
    expect(STORY_QUESTS[51].levelRequired).toBeLessThan(MAX_CHARACTER_LEVEL);
    // Osiągnięcia dostępne tylko na 120 nie mają EXP (D-C1).
    expect(byIdA.get('dragon-awakening')!.rewardExp).toBe(0);
    expect(byIdA.get('max-level')!.rewardExp).toBe(0);
  });

  it('pojedynczy odbiór i „odbierz wszystkie” nie przyznają nagrody dwa razy', () => {
    const c = character({ level: 120, storyQuests: story(60) });
    const save = syncedAchievementSave(c);
    const first = claimAchievementReward(save, 'max-level', 'warrior');
    expect(first?.grantBaseReward).toBe(true);
    expect(first?.rewardItems.length).toBeGreaterThan(0);
    expect(claimAchievementReward(first!.save, 'max-level', 'warrior')).toBeNull();
    const all = claimAllAchievementRewards(first!.save)!;
    expect(all.achievements.map(a => a.id)).not.toContain('max-level');
    expect(all.achievements.map(a => a.id)).toEqual(expect.arrayContaining(['dragon-fires', 'dragon-awakening']));
    expect(claimAllAchievementRewards(all.save)).toBeNull();
    expect(claimAchievementReward(all.save, 'dragon-awakening', 'warrior')).toBeNull();
  });

  it('osiągnięcie z wyborem broni nie jest odbierane przez „odbierz wszystkie” (wymaga wyboru)', () => {
    const save = syncedAchievementSave(character({ level: 120 }));
    const all = claimAllAchievementRewards(save)!;
    expect(all.achievements.some(a => a.weaponChoice)).toBe(false);
    expect(claimAchievementReward(all.save, 'weapon-75', 'warrior', 'poison-sword')?.rewardItems.map(i => i.vnum)).toContain(180);
  });
});

describe('Stage 11A: stare zapisy — osiągnięcia widoczne i odbieralne bez czekania na zabicie potwora', () => {
  it('zapis 120 sprzed D-10-2: panel/odbiór widzą „Szczyt potęgi” od razu, bez zmiany oryginalnego zapisu', () => {
    const old = character({ level: 120, achievements: { unlockedIds: ['first-steps'], claimedIds: ['first-steps'], claimedItemIds: ['first-steps'] } });
    expect(claimAchievementReward(old.achievements, 'max-level', 'warrior')).toBeNull();
    const synced = syncedAchievementSave(old);
    expect(synced.unlockedIds).toContain('max-level');
    expect(synced.claimedIds).toEqual(['first-steps']);
    expect(old.achievements!.unlockedIds).toEqual(['first-steps']);
    expect(claimAchievementReward(synced, 'max-level', 'warrior')?.grantBaseReward).toBe(true);
    // Już odebrane nie wracają.
    expect(claimAchievementReward(synced, 'first-steps', 'warrior')).toBeNull();
  });

  it('import zapisu z poziomem 123 (sprzed limitu): poziom zachowany, EXP 0, osiągnięcie 120 dostępne', () => {
    const imported = normalizeCharacter({ ...character({ level: 123, exp: 777 }), achievements: undefined });
    expect(imported.level).toBe(123);
    expect(imported.exp).toBe(0);
    expect(syncedAchievementSave(imported).unlockedIds).toContain('max-level');
  });

  it('import zapisu z 52 / 60 misjami odblokowuje osiągnięcia końca Sagi II / III', () => {
    const s52 = syncedAchievementSave(normalizeCharacter(character({ level: 116, storyQuests: story(52) })));
    expect(s52.unlockedIds).toContain('dragon-fires');
    expect(s52.unlockedIds).not.toContain('dragon-awakening');
    const s60 = syncedAchievementSave(normalizeCharacter(character({ level: 120, storyQuests: story(60) })));
    expect(s60.unlockedIds).toEqual(expect.arrayContaining(['dragon-fires', 'dragon-awakening', 'max-level']));
  });

  it('zapis bez claimedItemIds (sprzed nagród przedmiotowych): odbiór daje tylko przedmioty, bez drugiego Yang/EXP', () => {
    const c = normalizeCharacter({ ...character({ level: 120 }), achievements: { unlockedIds: ['max-level'], claimedIds: ['max-level'] } });
    const result = claimAchievementReward(c.achievements, 'max-level', 'warrior');
    expect(result?.grantBaseReward).toBe(false);
    expect(result?.rewardItems.length).toBeGreaterThan(0);
    expect(claimAchievementReward(result!.save, 'max-level', 'warrior')).toBeNull();
  });

  it('synchronizacja jest idempotentna i zgodna z evaluateAchievements', () => {
    const c = character({ level: 120, kills: 6000, storyQuests: story(60) });
    const once = syncedAchievementSave(c);
    const twice = syncedAchievementSave({ ...c, achievements: once });
    expect(new Set(twice.unlockedIds)).toEqual(new Set(once.unlockedIds));
    expect(evaluateAchievements({ ...c, achievements: once }).unlocked).toEqual([]);
  });

  it('EXP z osiągnięcia Sagi II na poziomie 120 nie jest naliczany (D-C1)', () => {
    const c = grantExp(character({ level: 120, exp: 0 }), 1_000_000, 0);
    expect(c.level).toBe(120);
    expect(c.exp).toBe(0);
  });
});

describe('Stage 11A: przerabianie biżuterii — Yang, materiały i brak duplikacji', () => {
  it('saldo dokładnie 5 mln: przerobienie udane, saldo 0 (nigdy ujemne)', () => {
    const result = evolveInventoryItem(character({ yang: 5_000_000, inventory: [neck9(), ...jewelryMaterials()] }), 'neck', byId, 1);
    expect(result.ok && result.character.yang).toBe(0);
  });

  it('za mało Yang albo uszkodzone saldo (NaN, ujemne): odmowa, nic nie zużyto', () => {
    for (const yang of [4_999_999, Number.NaN, -1]) {
      const c = character({ yang, inventory: [neck9(), ...jewelryMaterials()] });
      const result = evolveInventoryItem(c, 'neck', byId, 1);
      expect(result.ok, String(yang)).toBe(false);
    }
  });

  it('brak materiałów: odmowa, przedmiot +9 zostaje', () => {
    const c = character({ yang: 9_000_000, inventory: [neck9()] });
    expect(evolveInventoryItem(c, 'neck', byId, 1).ok).toBe(false);
    expect(c.inventory).toHaveLength(1);
  });

  it('drugie przerobienie tego samego wpisu nie duplikuje przedmiotu', () => {
    const first = evolveInventoryItem(character({ yang: 20_000_000, inventory: [neck9(), ...jewelryMaterials(2)] }), 'neck', byId, 1);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(evolveInventoryItem(first.character, 'neck', byId, 1).ok).toBe(false);
    expect(first.character.inventory.filter(e => e.vnum === 16500)).toHaveLength(1);
    expect(first.character.inventory.some(e => e.vnum === 16209)).toBe(false);
    expect(first.character.yang).toBe(15_000_000);
  });

  it('pełna ścieżka biżuterii 54 → 100: 4 przerobienia na slot, 12 łącznie = 60 mln Yang (bez kosztów ulepszania +0 → +9)', () => {
    const recipe = EVOLUTION_RECIPES[OWNER_JEWELRY_RECIPE_ID];
    const steps = OWNER_JEWELRY_CHAINS.reduce((sum, chain) => sum + chain.bases.length - 1, 0);
    expect(steps).toBe(12);
    expect(steps * recipe.yangCost).toBe(60_000_000);
  });
});

describe('Stage 11A/11F: pytanie o próg mikstur przed walką z bossem', () => {
  it('pokazuje zapas Czerwonych Mikstur albo informuje o ich braku', () => {
    expect(bossHpThresholdQuestion({ autoHpPotionPercent: 50 }, 0)).toContain('Nie masz Czerwonych Mikstur');
    expect(bossHpThresholdQuestion({ autoHpPotionPercent: 50 }, 40)).toContain('Masz 40 Czerwonych Mikstur');
    expect(bossHpThresholdQuestion({ autoHpPotionPercent: 50 })).not.toContain('Czerwonych Mikstur —');
  });

  it('hpPotionStock liczy tylko mikstury, których automat może użyć', () => {
    const [m, s, d] = HP_POTIONS;
    const inventory: InventoryEntry[] = [
      { id: 'a', name: m.name, quantity: 3, source: 'server-proto', vnum: m.vnum },
      { id: 'b', name: s.name, quantity: 2, source: 'server-proto', vnum: s.vnum },
      { id: 'c', name: d.name, quantity: 5, source: 'server-proto', vnum: d.vnum, expiresAt: 1 },
      { id: 'd', name: 'Miecz', quantity: 1, source: 'server-proto', vnum: 10 }
    ];
    expect(hpPotionStock(inventory)).toBe(5);
    expect(hpPotionStock([])).toBe(0);
  });
});

describe('Stage 11F: „Co dalej?” na endgame', () => {
  const guide = (c: CharacterSave) => buildGuidance(c, { mobsById: new Map(), now: 0 });

  it('przypomina o nieodebranych nagrodach osiągnięć (także ze starego zapisu) i znika po odbiorze', () => {
    const c = character({ level: 120, storyQuests: story(60) });
    const item = guide(c).objectives.find(o => o.id === 'achievement-rewards');
    expect(item?.kind).toBe('achievement');
    expect(item?.tab).toBe('questy');
    expect(item?.detail).toContain('Szczyt potęgi');
    const save = syncedAchievementSave(c);
    const claimedAll = { unlockedIds: save.unlockedIds, claimedIds: save.unlockedIds, claimedItemIds: save.unlockedIds };
    expect(guide({ ...c, achievements: claimedAll }).objectives.some(o => o.id === 'achievement-rewards')).toBe(false);
  });

  it('od 90 cel długoterminowy wskazuje kowali Przylądka, na 120 — biżuterię do Szafirowej u Angmura', () => {
    const fresh = { achievements: undefined };
    expect(guide(character({ level: 89, ...fresh })).longTermGoal).not.toContain('Angmur');
    expect(guide(character({ level: 95, ...fresh })).longTermGoal).toContain('Admirał Angmur');
    expect(guide(character({ level: 120, ...fresh })).longTermGoal).toContain('Szafirowej (100) u Admirała Angmura');
    expect(endgameGoalAtCap(true)).toContain('Admirała Angmura');
  });

  it('„Co dalej?” nie zmienia zapisu postaci', () => {
    const c = character({ level: 120, storyQuests: story(60) });
    const snapshot = JSON.stringify(c);
    guide(c);
    expect(JSON.stringify(c)).toBe(snapshot);
  });
});

describe('D-11-1: osiągnięcia poziomowe 90 i 105', () => {
  const byIdA = new Map(ACHIEVEMENTS.map(a => [a.id, a]));
  const l90 = byIdA.get('level-90')!;
  const l105 = byIdA.get('level-105')!;

  it('istnieją z progami 90 i 105, w kategorii Postęp, bez wyboru broni', () => {
    expect(l90.rule).toEqual({ kind: 'level', value: 90 });
    expect(l105.rule).toEqual({ kind: 'level', value: 105 });
    expect([l90.category, l105.category]).toEqual(['Postęp', 'Postęp']);
    expect(l90.weaponChoice ?? l105.weaponChoice).toBeUndefined();
  });

  it('nagrody: EXP symboliczny (< 0,5% poziomu), Yang ≤ 1% kosztu pełnego gearu, materiały na dokładnie jedno przerobienie biżuterii', () => {
    expect(grantExp(character({ level: 90, exp: 0 }), l90.rewardExp, 0).level).toBe(90);
    expect(grantExp(character({ level: 105, exp: 0 }), l105.rewardExp, 0).level).toBe(105);
    expect(l90.rewardExp + l105.rewardExp).toBeLessThan(100_000);
    expect(l90.rewardYang + l105.rewardYang).toBeLessThanOrEqual(1_000_000);
    const total = (vnum: number) => [l90, l105].flatMap(a => a.rewardItems ?? []).filter(i => i.vnum === vnum).reduce((s, i) => s + i.quantity, 0);
    const evolutions = Math.min(...EVOLUTION_RECIPES[OWNER_JEWELRY_RECIPE_ID].materials.map(m => Math.floor(total(m.vnum) / m.quantity)));
    expect(evolutions).toBe(1);
  });

  it('odblokowanie dokładnie na progu, także ze starego zapisu, i jednorazowy odbiór', () => {
    expect(syncedAchievementSave(character({ level: 89, achievements: undefined })).unlockedIds).not.toContain('level-90');
    const at105 = syncedAchievementSave(character({ level: 105, achievements: undefined }));
    expect(at105.unlockedIds).toEqual(expect.arrayContaining(['level-90', 'level-105']));
    expect(at105.unlockedIds).not.toContain('max-level');
    const old = syncedAchievementSave(normalizeCharacter(character({ level: 123, achievements: { unlockedIds: ['max-level'], claimedIds: ['max-level'], claimedItemIds: ['max-level'] } })));
    expect(old.unlockedIds).toEqual(expect.arrayContaining(['level-90', 'level-105']));
    const first = claimAchievementReward(old, 'level-105', 'warrior')!;
    expect(first.grantBaseReward).toBe(true);
    expect(claimAchievementReward(first.save, 'level-105', 'warrior')).toBeNull();
    const all = claimAllAchievementRewards(first.save)!;
    expect(all.achievements.map(a => a.id)).toContain('level-90');
    expect(all.achievements.map(a => a.id)).not.toContain('level-105');
  });
});
