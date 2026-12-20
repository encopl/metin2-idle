// @ts-ignore -- node:fs bez @types/node; testy uruchamia Vitest w Node.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { CharacterSave, InventoryEntry } from '../database/db';
import { ACHIEVEMENTS, evaluateAchievements } from './achievements';
import { EVOLUTION_RECIPES, evolutionFor, evolveInventoryItem, OWNER_JEWELRY_CHAINS, OWNER_JEWELRY_RECIPE_ID, type EvolutionProto } from './itemEvolution';
import { mapGrantsRewardsDespiteLevelGap } from './huntMaps';
import { bossHpThresholdQuestion, MAX_HP_POTION_THRESHOLD, shouldAskForBossHpThreshold } from './potions';
import { STORY_QUESTS } from './storyQuests';
import { initialStatus } from './status';

/** Decyzje właściciela po Stage 10 (19.12.2026): D-10-0, D-10-1, D-10-2, D-10-3. */
const protos: (EvolutionProto & { antiFlag?: string })[] = JSON.parse(readFileSync('public/data/proto_items.json', 'utf8')).records;
const byId = new Map(protos.map(p => [p.id, p]));
const levelOf = (p: EvolutionProto) => Math.max(0, ...(p.limits ?? []).filter(l => l.type === 'LEVEL' && typeof l.value === 'number').map(l => l.value as number));

function character(overrides: Partial<CharacterSave> = {}): CharacterSave {
  return {
    id: 'd10', name: 'D10', classId: 'warrior', specializationId: 'body', level: 95, exp: 0, skillPoints: 0, skillLevel: 0, skillMastery: 'basic',
    skillBookSuccesses: 0, skillStoneSuccesses: 0, skillNextBookAt: 0, createdAt: '', updatedAt: '', hp: 100, maxHp: 100, mp: 10, maxMp: 10,
    status: initialStatus('warrior'), statusPoints: 0, attack: 10, defense: 10, magicAttack: 10, magicDefense: 10, yang: 6_000_000, kills: 0,
    lastSimulatedAt: 0, totalOfflineSeconds: 0, battleLog: [], inventory: [], equipment: {}, expedition: null, autoCombat: false,
    combatState: { enemyHp: 1, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 }, ...overrides
  };
}
const materials = (): InventoryEntry[] => EVOLUTION_RECIPES[OWNER_JEWELRY_RECIPE_ID].materials.map(m => ({ id: `m-${m.vnum}`, name: m.name, quantity: m.quantity, source: 'server-proto', vnum: m.vnum }));

describe('D-10-3: przerabianie biżuterii Z Niebiańskich Łez +9 na lepszą', () => {
  it('receptura z istniejących przedmiotów item_proto, koszt jak u Angmura', () => {
    const recipe = EVOLUTION_RECIPES[OWNER_JEWELRY_RECIPE_ID];
    expect(recipe).toMatchObject({ npc: 'Admirał Angmur', minCharacterLevel: 90, yangCost: 5_000_000, successChance: 100 });
    for (const m of recipe.materials) expect(byId.get(m.vnum)?.name).toBe(m.name);
  });

  it('łańcuch dla bransolety, naszyjnika i kolczyków: 54 → 85 → 90 → 95 → 100, ten sam slot, nazwy +0/+9 zgodne z item_proto', () => {
    for (const chain of OWNER_JEWELRY_CHAINS) {
      expect(chain.bases.map(base => levelOf(byId.get(base)!))).toEqual([54, 85, 90, 95, 100]);
      expect(byId.get(chain.bases[0])!.name).toContain('Niebiań.Łez+0');
      for (let i = 0; i < chain.bases.length - 1; i++) {
        const from = byId.get(chain.bases[i] + 9)!;
        expect(from.name).toMatch(/\+9$/);
        const option = evolutionFor(from, byId);
        expect(option?.target.id, from.name!).toBe(chain.bases[i + 1]);
        expect(option?.target.subtype).toBe(from.subtype);
        expect(option?.recipe.id).toBe(OWNER_JEWELRY_RECIPE_ID);
        expect(option?.ownerRule).toContain('D-10-3');
      }
      // Ostatni model (Szafirowy, 100) nie ma dalszego przerobienia.
      expect(evolutionFor(byId.get(chain.bases[4] + 9), byId)).toBeNull();
    }
  });

  it('przerabia Naszyjnik Z Niebiańskich Łez +9 na Rubinowy Naszyjnik +0, zużywa materiały i Yang', () => {
    const item: InventoryEntry = { id: 'neck', name: byId.get(16209)!.name!, quantity: 1, source: 'server-proto', vnum: 16209, refineLevel: 9 };
    const result = evolveInventoryItem(character({ inventory: [item, ...materials()] }), 'neck', byId, 1);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.character.yang).toBe(1_000_000);
    expect(result.character.inventory.map(e => e.vnum)).toEqual([16500]);
    expect(result.character.inventory[0]).toMatchObject({ name: 'Rubinowy Naszyjnik+0', refineLevel: 0 });
  });

  it('bez materiałów, poniżej +9 lub poniżej poz. 90 — odmowa bez utraty przedmiotu', () => {
    const item = (refineLevel: number): InventoryEntry => ({ id: 'w', name: byId.get(14200 + refineLevel)!.name!, quantity: 1, source: 'server-proto', vnum: 14200 + refineLevel, refineLevel });
    expect(evolveInventoryItem(character({ inventory: [item(9)] }), 'w', byId).ok).toBe(false);
    expect(evolveInventoryItem(character({ inventory: [item(8), ...materials()] }), 'w', byId).ok).toBe(false);
    expect(evolveInventoryItem(character({ level: 80, inventory: [item(9), ...materials()] }), 'w', byId).ok).toBe(false);
  });
});

describe('D-10-1: stare zapisy powyżej poziomu 120 na Przylądku', () => {
  it('nagrody mapy dla 120 i wyżej; inne mapy bez zmian', () => {
    for (const level of [119, 120, 121, 135]) expect(mapGrantsRewardsDespiteLevelGap(level, 3501)).toBe(true);
    expect(mapGrantsRewardsDespiteLevelGap(125, 101)).toBe(false);
  });
});

describe('D-10-2: osiągnięcia Sagi II, Sagi III i poziomu 120', () => {
  const byAchievementId = (id: string) => ACHIEVEMENTS.find(row => row.id === id)!;
  it('istnieją z nagrodami Yang i materiałami do przerabiania; poziom-120 bez EXP', () => {
    const saga2 = byAchievementId('dragon-fires');
    const saga3 = byAchievementId('dragon-awakening');
    const cap = byAchievementId('max-level');
    expect(saga2.rule).toEqual({ kind: 'story', value: 52 });
    expect(saga3.rule).toEqual({ kind: 'story', value: STORY_QUESTS.length });
    expect(cap.rule).toEqual({ kind: 'level', value: 120 });
    expect(saga2.rewardYang).toBeGreaterThanOrEqual(3_000_000);
    expect(saga3.rewardYang).toBeGreaterThanOrEqual(10_000_000);
    expect(cap.rewardYang).toBeGreaterThanOrEqual(10_000_000);
    expect(saga3.rewardExp).toBe(0);
    expect(cap.rewardExp).toBe(0);
    for (const row of [saga2, saga3, cap]) {
      expect(row.rewardItems?.some(item => item.vnum === 51001)).toBe(true);
      for (const item of row.rewardItems ?? []) expect(byId.get(item.vnum)?.name).toBe(item.name);
    }
  });

  it('odblokowują się po 52 / 60 misjach i na poziomie 120', () => {
    const completed = (n: number) => ({ activeQuestId: null, progress: 0, completedIds: STORY_QUESTS.slice(0, n).map(q => q.id) });
    const ids = (c: CharacterSave) => evaluateAchievements(c).unlocked.map(row => row.id);
    expect(ids(character({ level: 116, storyQuests: completed(51) }))).not.toContain('dragon-fires');
    expect(ids(character({ level: 116, storyQuests: completed(52) }))).toContain('dragon-fires');
    expect(ids(character({ level: 120, storyQuests: completed(59) }))).not.toContain('dragon-awakening');
    const done = ids(character({ level: 120, storyQuests: completed(60) }));
    expect(done).toEqual(expect.arrayContaining(['dragon-fires', 'dragon-awakening', 'max-level']));
    expect(ids(character({ level: 119 }))).not.toContain('max-level');
  });
});

describe('D-10-0: pytanie o próg mikstur przed walką z bossem', () => {
  it('pyta raz na sesję tylko przy progu poniżej 90%', () => {
    expect(shouldAskForBossHpThreshold({ autoHpPotionPercent: undefined }, false)).toBe(true); // domyślne 50%
    expect(shouldAskForBossHpThreshold({ autoHpPotionPercent: 50 }, true)).toBe(false);
    expect(shouldAskForBossHpThreshold({ autoHpPotionPercent: MAX_HP_POTION_THRESHOLD }, false)).toBe(false);
    expect(bossHpThresholdQuestion({ autoHpPotionPercent: 50 })).toContain('50%');
    expect(bossHpThresholdQuestion({ autoHpPotionPercent: 50 })).toContain(`${MAX_HP_POTION_THRESHOLD}%`);
  });
});

describe('D-10-4: kalibracja bossów 103–110 po biżuterii 85–100', () => {
  it('bossowie 103–110 mają nowe mnożniki; Razador silniejszy; bossowie spoza zakresu i Beran bez zmian', async () => {
    const { BOSS_POWER } = await import('./bossPower');
    expect(BOSS_POWER['6091']).toBe(7.49); // Razador (108), kalibracja na +9 (D-B1) i alchemię Rzadką (R3)
    // R3 (20.12.2026): 103–110 przeliczone na +7 i Smoczą Alchemię klasy Rzadkiej.
    expect(BOSS_POWER['3090']).toBe(9.98); // Gnoll Lord (103)
    expect(BOSS_POWER['3591']).toBe(10.12); // Czerwony Wódz (105)
    expect(BOSS_POWER['693']).toBe(7.39); // Wódz Orków (50) — bez zmian
    expect(BOSS_POWER['691']).toBe(14.15); // bez zmian
    expect(BOSS_POWER['2493']).toBe(9.57); // Beran-Setaou — bez zmian
  });
});
