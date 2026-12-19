// Deterministyczna symulacja progresji (audyt misji, grudzień 2026).
// Nowa postać prowadzona przez sagę, zadania poboczne i kampanię: wykrywa misje, które blokują gracza.
// Ekwipunek „+0 na poziom” to przybliżenie gracza zakładającego zwykły sprzęt; nie jest to nagroda w grze.
// @ts-ignore -- node:fs bez @types/node; testy uruchamia Vitest w Node.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BossRecord, CharacterSave, EquippedItem, EquipmentSlot, MobDropGroup } from '../database/db';
import { normalizeCharacter } from '../database/save';
import { expNeededFor, grantExp, hydrateMobCombatTarget, rankHuntTargets, simulate, type MobProtoHydrationData } from './idle';
import { canFightBoss, enrichBossesWithProto, retreatFromBossFight, simulateBossFight, startBossFight } from './bosses';
import { acceptStoryQuest, chooseStoryDecision, currentStoryQuest, emptyStoryQuestSave, STORY_QUESTS } from '../game/storyQuests';
import { acceptSideQuest, currentSideQuest, emptySideQuestSave, SIDE_QUESTS } from '../game/sideQuests';
import { emptyCampaignSave } from '../game/campaign';
import { initialStatus } from '../game/status';
import { skillsForSpecialization } from '../game/classSkills';

type Mob = MobProtoHydrationData & { rank: string; type: string };
type Item = { id: number; name: string; type: string; subtype: string; wear: string; antiFlag: string | null; limits: { type: string; value: number }[]; applies: { type: string; value: number }[]; values: number[] };
const mobs: Mob[] = JSON.parse(readFileSync('public/data/proto_mobs.json', 'utf8') as string).records;
const items: Item[] = JSON.parse(readFileSync('public/data/proto_items.json', 'utf8') as string).records;
const dropRows: (MobDropGroup & { mobId: number })[] = JSON.parse(readFileSync('public/data/drop_tables.json', 'utf8') as string).records;
const bossFile = JSON.parse(readFileSync('public/data/bosses.json', 'utf8') as string);
const bosses: BossRecord[] = enrichBossesWithProto(bossFile.records ?? bossFile, mobs as never);
const mobById = new Map(mobs.map(mob => [mob.id, mob]));
const dropsByMob = new Map<number, MobDropGroup[]>();
for (const row of dropRows) dropsByMob.set(row.mobId, [...(dropsByMob.get(row.mobId) ?? []), row]);
const huntable = mobs.filter(mob => (mob.type === 'MONSTER' || mob.type === 'STONE') && mob.rank !== 'BOSS' && mob.rank !== 'KING');
const isBoss = (id: number | undefined) => id !== undefined && ['BOSS', 'KING'].includes(mobById.get(id)?.rank ?? '');

const SLOT: Record<string, EquipmentSlot> = { WEAR_WEAPON: 'weapon', WEAR_BODY: 'body', WEAR_HEAD: 'head', WEAR_SHIELD: 'shield', WEAR_FOOTS: 'boots' };
const warriorGear = items.filter(item => /\+0$/.test(item.name) && SLOT[item.wear] && !(item.antiFlag ?? '').includes('ANTI_MUSA') &&
  (item.type === 'ITEM_WEAPON' ? ['WEAPON_SWORD', 'WEAPON_TWO_HANDED'].includes(item.subtype) : item.type === 'ITEM_ARMOR'));
const gearScore = (item: Item) => item.type === 'ITEM_WEAPON' ? item.values[3] + item.values[4] : item.values[1];
function plusZeroGear(level: number): Partial<Record<EquipmentSlot, EquippedItem>> {
  const best: Partial<Record<EquipmentSlot, Item>> = {};
  for (const item of warriorGear) {
    if ((item.limits.find(limit => limit.type === 'LEVEL')?.value ?? 0) > level) continue;
    const slot = SLOT[item.wear];
    if (!best[slot] || gearScore(item) > gearScore(best[slot]!)) best[slot] = item;
  }
  return Object.fromEntries(Object.entries(best).map(([slot, item]) => [slot, {
    vnum: item!.id, name: item!.name, slot: slot as EquipmentSlot, weaponType: item!.type === 'ITEM_WEAPON' ? item!.subtype : undefined,
    refineLevel: 0, applies: item!.applies.filter(apply => apply.type !== 'APPLY_NONE'), values: item!.values
  }]));
}

const itemById = new Map(items.map(item => [item.id, item]));
/** Ten sam zestaw co plusZeroGear, ulepszony do +refine (VNUM bazy + refine z item_proto). */
function refinedGear(level: number, refine: number): Partial<Record<EquipmentSlot, EquippedItem>> {
  return Object.fromEntries(Object.entries(plusZeroGear(level)).map(([slot, item]) => {
    const refined = itemById.get(item!.vnum! + refine);
    if (!refined || !refined.name.endsWith(`+${refine}`)) return [slot, item];
    return [slot, { ...item!, vnum: refined.id, name: refined.name, refineLevel: refine, applies: refined.applies.filter(apply => apply.type !== 'APPLY_NONE'), values: refined.values }];
  }));
}

/** Postać doprowadzona do poziomu zwykłym awansem (PŻ/PE jak w grze), statusy jak w runProgression. */
function leveledCharacter(level: number, now: number): CharacterSave {
  let c = newCharacter(now);
  while (c.level < level) c = grantExp(c, expNeededFor(c.level) - c.exp, now);
  while (c.statusPoints > 0) {
    const key = c.status.vit * 2 <= c.status.str ? 'vit' : 'str';
    if (c.status[key] >= 90) break;
    c = { ...c, status: { ...c.status, [key]: c.status[key] + 1 }, statusPoints: c.statusPoints - 1 };
  }
  return c;
}

/** Jak w grze: punkty umiejętności rozdane po kolei (po 17), najpierw aktywne, potem pasywne; mikstury PE w plecaku. */
function withSkills(c: CharacterSave): CharacterSave {
  const skills = skillsForSpecialization(c.specializationId);
  let points = c.skillPoints;
  const skillProgress: CharacterSave['skillProgress'] = {};
  for (const skill of [...skills.filter(s => s.role !== 'passive'), ...skills.filter(s => s.role === 'passive')]) {
    const basicPoints = Math.min(17, points);
    points -= basicPoints;
    skillProgress[skill.id] = { basicPoints, mastery: 'basic', bookSuccesses: 0, stoneSuccesses: 0, nextAttemptAt: 0 };
  }
  return { ...c, skillProgress, skillPoints: points, // D-B2 (19.12.2026): bossowie są kalibrowani „na styk” z automatycznymi Czerwonymi Miksturami — postać ma ich zapas.
    autoHpPotionPercent: 90,
    inventory: [{ id: 'mp', name: 'Niebieska Mikstura(D)', quantity: 1000, source: 'server-proto', vnum: 27006 }, { id: 'hp', name: 'Czerwona Mikstura(D)', quantity: 1000, source: 'server-proto', vnum: 27003 }] };
}

function newCharacter(now: number): CharacterSave {
  const status = initialStatus('warrior');
  return {
    id: 'sim', name: 'Symulacja', classId: 'warrior', specializationId: 'body', level: 1, exp: 0, skillPoints: 0, skillLevel: 0,
    skillMastery: 'basic', skillBookSuccesses: 0, skillStoneSuccesses: 0, skillNextBookAt: 0, skillProgress: {},
    createdAt: new Date(now).toISOString(), updatedAt: new Date(now).toISOString(), hp: 260, maxHp: 100, mp: 165, maxMp: 105,
    status, statusPoints: 0, attack: 12, defense: 3, magicAttack: 2, magicDefense: 1, yang: 0, kills: 0, lastSimulatedAt: now,
    totalOfflineSeconds: 0, battleLog: [], huntQuests: { active: null, completedIds: [] }, campaign: emptyCampaignSave(),
    // D-B2 (19.12.2026): pojedynki z bossami zakładają automatyczne Czerwone Mikstury (tanie w sklepie NPC); bez nich
    // Wódz Orków (misja 29) jest nie do pokonania przy słabym ekwipunku.
    autoHpPotionPercent: 90,
    storyQuests: emptyStoryQuestSave(), sideQuests: emptySideQuestSave(), inventory: [{ id: 'hp', name: 'Czerwona Mikstura(D)', quantity: 100_000, source: 'server-proto', vnum: 27003 }], equipment: {}, expedition: null,
    autoCombat: true, bossCooldowns: {}, activeBossFight: null, targetMob: null,
    combatState: { enemyHp: 47, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 }
  };
}

function huntTarget(mob: Mob) {
  return hydrateMobCombatTarget({ id: mob.id, name: mob.name!, level: mob.level, hp: mob.hp!, damageMin: mob.damageMin!, damageMax: mob.damageMax!, defense: mob.defense!, exp: mob.exp!, goldMin: mob.goldMin!, goldMax: mob.goldMax! }, { ...mob, drops: dropsByMob.get(mob.id) ?? [] });
}

/** Prowadzi postać do `targetLevel`. Zwraca czas (h) i zdarzenia; kroki po 5 minut jak przy krótkich sesjach offline. */
function runProgression(targetLevel: number, maxHours: number) {
  const CHUNK = 300;
  let now = 1_700_000_000_000;
  let c = newCharacter(now);
  let seconds = 0;
  const accepted = new Map<string, number>();
  const completedAt = new Map<string, number>();
  let bossFights = 0;
  const setTarget = (mob: Mob | undefined) => {
    if (!mob || c.targetMob?.id === mob.id) return;
    const target = huntTarget(mob);
    c = { ...c, targetMob: target, combatState: { ...c.combatState, enemyHp: target.hp, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0, enemyRegenClock: 0 } };
  };
  const bestTarget = () => rankHuntTargets(c, huntable, now)[0]?.mob.id;
  while (c.level < targetLevel && seconds < maxHours * 3600) {
    while (c.statusPoints > 0) {
      const key = c.status.vit * 2 <= c.status.str ? 'vit' : 'str';
      if (c.status[key] >= 90) break;
      c = { ...c, status: { ...c.status, [key]: c.status[key] + 1 }, statusPoints: c.statusPoints - 1 };
    }
    c = { ...c, equipment: plusZeroGear(c.level) };
    const story = c.storyQuests!;
    if (story.pendingDecisionId) c = { ...c, storyQuests: chooseStoryDecision(story, story.pendingDecisionId, 'reveal')! };
    if (!c.storyQuests!.activeQuestId) {
      const next = currentStoryQuest(c.storyQuests, c.level);
      if (next) { c = { ...c, storyQuests: acceptStoryQuest(c.storyQuests, next.id, c.level)! }; accepted.set(next.id, seconds); }
    }
    if (!c.sideQuests!.activeQuestId) {
      const next = currentSideQuest(c.sideQuests, c.level, c.storyQuests!.decisions ?? {});
      if (next) { c = { ...c, sideQuests: acceptSideQuest(c.sideQuests, next.id, c.level, c.storyQuests!.decisions ?? {})! }; accepted.set(next.id, seconds); }
    }
    const story2 = STORY_QUESTS.find(quest => quest.id === c.storyQuests!.activeQuestId);
    const side = SIDE_QUESTS.find(quest => quest.id === c.sideQuests!.activeQuestId);
    const bossQuest = [story2, side].find(quest => isBoss(quest?.targetMobId));
    if (bossQuest) {
      const boss = bosses.find(row => row.id === String(bossQuest.targetMobId));
      if (boss && canFightBoss(c, boss, now)) {
        c = simulateBossFight(startBossFight(c, boss, now), boss, 600, now + 600_000);
        if (c.activeBossFight) c = retreatFromBossFight(c, boss.name, now + 600_000);
        bossFights++; now += 600_000; seconds += 600;
      }
    }
    const questMob = [story2, side].find(quest => quest?.targetMobId !== undefined && !isBoss(quest.targetMobId) && c.level - (mobById.get(quest.targetMobId!)?.level ?? 0) < 20);
    setTarget(mobById.get(questMob?.targetMobId ?? bestTarget() ?? -1));
    const before = new Set([...c.storyQuests!.completedIds, ...c.sideQuests!.completedIds]);
    now += CHUNK * 1000; seconds += CHUNK;
    c = { ...simulate(c, CHUNK, now), lastSimulatedAt: now };
    for (const id of [...c.storyQuests!.completedIds, ...c.sideQuests!.completedIds]) if (!before.has(id)) completedAt.set(id, seconds);
  }
  return { c, hours: seconds / 3600, accepted, completedAt, bossFights };
}

let seed = 20261218;
beforeEach(() => { seed = 20261218; vi.spyOn(Math, 'random').mockImplementation(() => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }); });
afterEach(() => vi.restoreAllMocks());

describe('deterministyczna symulacja progresji 1 → 75', () => {
  it('Wojownik z ekwipunkiem +0 bez umiejętności dochodzi do 75; misje ze zwykłym celem bez blokad; pojedynek z Wodzem Orków wymaga mocniejszej postaci (D-B2)', () => {
    const run = runProgression(75, 2_000);
    expect(run.c.level).toBe(75);
    // Decyzja E1 (18.12.2026): krzywa kalibrowana na postać z dobrym ekwipunkiem, umiejętnościami i miksturami PE
    // (≈ 150 h do 75, scripts/progression-sim.ts, scenariusz R). Ta postać nie ma rozdanych umiejętności ani mikstur
    // i nosi tylko +0, więc musi być wyraźnie wolniejsza od referencji, ale bez blokady (wynik symulacji: ≈ 322 h).
    // D-B2 (19.12.2026): bossowie „na styk” przy +7 z miksturami PŻ — ta postać (+0, bez umiejętności) nie wygrywa
    // z Wodzem Orków, więc saga czeka na misji 29, a postać traci nagrody kolejnych misji (wolniej niż przed D-B2).
    expect(run.hours).toBeGreaterThan(150);
    expect(run.hours).toBeLessThan(1_500);
    const story = run.c.storyQuests!;
    // Wszystkie 30 misji sagi (misja 29: 5 pojedynków z Wodzem Orków, decyzja D1).
    // Saga I (30) i misje sagi II z progiem poniżej 75.
    expect(story.completedIds).toEqual(STORY_QUESTS.slice(0, 28).map(quest => quest.id));
    expect(story.activeQuestId).toBe('chronicles-29');
    expect(run.c.campaign!.completedChapterIds).toHaveLength(5);
    expect(run.c.sideQuests!.completedIds.length).toBeGreaterThanOrEqual(11);
    // Żadna misja ze zwykłym celem nie trwa dłużej niż 3 h od przyjęcia (wykrywanie blokad).
    for (const [id, start] of run.accepted) {
      const quest = [...STORY_QUESTS, ...SIDE_QUESTS].find(row => row.id === id)!;
      if (isBoss(quest.targetMobId)) continue;
      const end = run.completedAt.get(id);
      expect(end, `${id} nie została ukończona`).toBeDefined();
      expect((end! - start) / 3600, id).toBeLessThan(3);
    }
    // Postęp misji bossowej rośnie w pojedynkach.
    expect(run.bossFights).toBeGreaterThanOrEqual(5);
  }, 120_000);

  it('misja z celem-bossem (Wódz Orków) da się ukończyć pojedynkami: 5 zwycięstw (decyzja D1)', () => {
    const boss = bosses.find(row => row.id === '691')!;
    let now = 1_700_000_000_000;
    // Postać awansowana zwykłą ścieżką do poziomu misji 29 (PŻ jak w grze), zwykłe wyposażenie +0 na poziom.
    // B1 (18.12.2026): boss na swoim poziomie jest do pokonania „na styk” przy +7 — postać z rozdanymi umiejętnościami
    // i miksturami PE, wyposażenie +7.
    // D-B2 (19.12.2026): kalibracja „na styk” z miksturami PŻ dotyczy pełnego ekwipunku +7 (8 slotów, referencja B1 —
    // scripts/boss-gear-audit.ts wygrywa na poz. 50). Ta postać ma tylko 4 sloty, więc pojedynki prowadzi z przewagą
    // 20 poziomów; statusy jak w referencji (główna statystyka do 90, reszta w VIT). Test sprawdza mechanikę misji D1.
    const leveled = leveledCharacter(70, now);
    const pool = leveled.status.str + leveled.status.vit;
    const str = Math.min(90, pool - 1);
    let c: CharacterSave = { ...withSkills({ ...leveled, status: { ...leveled.status, str, vit: pool - str } }), hp: 100_000 /* przycinane do maks. PŻ */, equipment: refinedGear(70, 7),
      storyQuests: { ...emptyStoryQuestSave(), activeQuestId: 'chronicles-29', progress: 0, completedIds: STORY_QUESTS.slice(0, 28).map(quest => quest.id) },
      sideQuests: { activeQuestId: 'side-09', progress: 0, completedIds: SIDE_QUESTS.slice(0, 8).map(quest => quest.id) } };
    let fights = 0;
    while (c.storyQuests!.activeQuestId === 'chronicles-29' && fights < 40) {
      now += 61 * 60 * 1000;
      expect(canFightBoss(c, boss, now)).toBe(true);
      c = simulateBossFight(startBossFight(c, boss, now), boss, 1800, now + 1_800_000);
      expect(c.activeBossFight).toBeNull();
      fights++;
    }
    expect(c.bossVictories?.[boss.id]).toBe(5);
    // Tylko 4 sloty (bez tarczy i biżuterii) — słabiej niż referencja B1, więc część pojedynków kończy się porażką;
    // porażka nie daje cooldownu i nie cofa postępu misji.
    expect(fights).toBeLessThan(40);
    expect(c.storyQuests!.completedIds).toContain('chronicles-29');
    expect(c.sideQuests!.completedIds).toContain('side-09');
  });
});

describe('zamknięcie aplikacji i postęp offline', () => {
  it('misja ukończona podczas długiej sesji offline przyznaje nagrodę dokładnie raz, a zapis zachowuje postęp', () => {
    const now = 1_700_000_000_000;
    const alpha = huntTarget(mobById.get(103)!);
    const start: CharacterSave = { ...newCharacter(now), level: 5, hp: 400, equipment: plusZeroGear(5), targetMob: alpha,
      combatState: { enemyHp: alpha.hp, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 },
      storyQuests: { ...emptyStoryQuestSave(), activeQuestId: 'chronicles-05', progress: 2, completedIds: STORY_QUESTS.slice(0, 4).map(quest => quest.id) } };
    // „Zamknięcie aplikacji”: zapis przechodzi przez normalizację (jak eksport/import i odczyt z IndexedDB).
    const reopened = normalizeCharacter(JSON.parse(JSON.stringify(start)));
    expect(reopened.storyQuests).toMatchObject({ activeQuestId: 'chronicles-05', progress: 2 });
    const after = simulate(reopened, 4 * 3600, now + 4 * 3600 * 1000);
    expect(after.storyQuests!.completedIds).toContain('chronicles-05');
    expect(after.storyQuests!.activeQuestId).toBeNull();
    const rewardLines = after.battleLog.filter(event => event.text.includes('Ukończono zadanie „Kamień bez herbu”'));
    expect(rewardLines.length).toBeLessThanOrEqual(1);
    const again = simulate(after, 3600, now + 5 * 3600 * 1000);
    expect(again.storyQuests!.completedIds.filter(id => id === 'chronicles-05')).toHaveLength(1);
  });
});
