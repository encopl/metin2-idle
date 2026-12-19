/**
 * Profile postaci do audytu endgame (narzędzie dokumentacyjne, nie część buildu).
 * Rozszerza `combat-audit-lib.ts` — walka, EXP i Yang liczone są prawdziwym silnikiem gry (`simulate`, `simulateBossFight`).
 *
 * Profile (jawne założenia symulacji, wszystkie parametry przedmiotów z item_proto):
 *  A — bez wyposażenia (postać referencyjna z `combat-audit-lib`).
 *  B — podstawowe wyposażenie: w każdym slocie najlepszy przedmiot, który ma źródło w grze (tabele dropu potworów,
 *      szkatułka Wieży Demonów, broń z osiągnięć), dozwolony dla klasy i poziomu; ulepszenie +4; Niebieskie Mikstury PE.
 *  C — rozwinięta postać: jak B, ale +7, Kamienie Duszy +3 we wszystkich gniazdach (rodzaje z dropu), Biolog: zadania
 *      do poziomu postaci, Smocza Alchemia: 6 kamieni klasy „Rzadki” (od poz. 30), chowaniec Boczuś.
 *  D — mocna postać endgame: +9, Kamienie Duszy +4, Biolog jak C, 6 legendarnych Smoczych Kamieni (komplet bonusów),
 *      chowaniec Mini Azrael.
 * Umiejętności we wszystkich profilach jak w postaci referencyjnej (17 punktów podstawowych), aby mierzyć wpływ
 * wyposażenia i systemów, a nie ksiąg umiejętności.
 */
import { readFileSync } from 'node:fs';
import type { CharacterSave, EquippedItem, EquipmentSlot, InventoryEntry, SocketedStone } from '../src/database/db';
import { canEquipItemData, equipmentSlotForItem, nameRefineLevel } from '../src/game/itemRules';
import { socketCapacity, socketedStoneFromProto, socketApplies, type SoulStoneProto } from '../src/game/soulStones';
import { soulStoneVnum } from '../src/game/questItemDrops';
import { DEMON_TOWER_REAPER_CHEST_REWARDS } from '../src/game/demonTower';
import { ACHIEVEMENTS } from '../src/game/achievements';
import { BIOLOGIST_TASKS } from '../src/game/biologistTasks';
import { emptyBiologistSave } from '../src/game/biologist';
import { COMPANIONS } from '../src/game/companions';
import { DRAGON_SOUL_TYPES as DS_TYPES } from '../src/game/dragonSoulAlchemy';
import { emptyAlchemySave } from '../src/game/alchemy';
import { completeDragonSoulAdditionalApplies, rollDragonSoulAdditionalApplies } from '../src/game/dragonSoulApplies';
import { MP_POTIONS } from '../src/game/potions';
import { STORY_QUESTS } from '../src/game/storyQuests';
import { SIDE_QUESTS } from '../src/game/sideQuests';
import { CAMPAIGN_CHAPTERS } from '../src/game/campaign';
import { characterBonuses, isMobNameUsable, rankHuntTargets } from '../src/engine/idle';
import { evolutionOptionsFor, type EvolutionProto } from '../src/game/itemEvolution';
import { mapGrantsRewardsDespiteLevelGap } from '../src/game/huntMaps';
import { bosses, mulberry32, protoMobs, referenceCharacter, runHunt, targetFrom } from './combat-audit-lib';

export type ProtoItem = SoulStoneProto & {
  id: number; name: string | null; type: string; subtype: string; antiFlag?: string; wear?: string; refine: number | null;
  values: (number | string | null)[]; applies: { type: string; value: number | string | null }[];
  limits: { type: string; value: number | string | null }[]; shopBuy?: number | null; shopSell?: number | null;
};
export const protoItems: ProtoItem[] = JSON.parse(readFileSync('public/data/proto_items.json', 'utf8')).records;
export const itemById = new Map(protoItems.map(item => [item.id, item]));
const dropRecords: { mobId: number; type: string | null; killDrop: number | null; levelLimit?: number | null; entries: { itemVnum: number; chanceRaw: number }[] }[] =
  JSON.parse(readFileSync('public/data/drop_tables.json', 'utf8')).records;
const mobById = new Map(protoMobs.map(mob => [mob.id, mob]));

export const requiredLevel = (item: ProtoItem) => (item.limits ?? []).filter(l => l.type === 'LEVEL' && typeof l.value === 'number').reduce((h, l) => Math.max(h, l.value as number), 0);
const isGear = (item: ProtoItem | undefined): item is ProtoItem => !!item && ((item.type === 'ITEM_WEAPON' && item.subtype !== 'WEAPON_ARROW' && item.subtype !== 'WEAPON_MOUNT_SPEAR') || item.type === 'ITEM_ARMOR');
const stem = (name: string | null) => (name ?? '').replace(/\+\d+$/, '');

/** VNUM poziomu +0 rodziny ulepszania (TMP4: kolejne poziomy mają kolejne VNUM-y i nazwy „X+N”). */
export function familyBase(vnum: number): number {
  const item = itemById.get(vnum);
  const level = nameRefineLevel(item?.name) ?? 0;
  const base = itemById.get(vnum - level);
  return base && stem(base.name) === stem(item?.name ?? null) ? vnum - level : vnum;
}
/** VNUM przedmiotu tej rodziny na poziomie +refine (lub najwyższy istniejący poniżej). */
export function familyAt(base: number, refine: number): number {
  for (let level = refine; level > 0; level--) {
    const candidate = itemById.get(base + level);
    if (candidate && stem(candidate.name) === stem(itemById.get(base)?.name ?? null) && nameRefineLevel(candidate.name) === level) return base + level;
  }
  return base;
}

export interface GearSource { kind: 'mob' | 'boss' | 'metin' | 'tower' | 'achievement' | 'evolution'; label: string; level: number | null; chancePercent: number | null }

/** Źródła wyposażenia w grze: tabele dropu (zwykłe moby, bossowie, kamienie Metin), szkatułka Wieży, broń z osiągnięć. */
export function gearSources(): Map<number, GearSource[]> {
  const sources = new Map<number, GearSource[]>();
  const add = (vnum: number, source: GearSource) => {
    if (!isGear(itemById.get(vnum))) return;
    const base = familyBase(vnum);
    sources.set(base, [...(sources.get(base) ?? []), source]);
  };
  for (const record of dropRecords) {
    const mob = mobById.get(record.mobId) as (typeof protoMobs)[number] | undefined;
    // Rekordy-zaślepki („????”, „NoNAme”) są wyłączone z polowania i bossów, więc nie są źródłem przedmiotów.
    if (!mob || !isMobNameUsable(mob.name)) continue;
    const rank = mob?.rank ?? '';
    const kind: GearSource['kind'] = mob?.type === 'STONE' ? 'metin' : rank === 'BOSS' || rank === 'KING' ? 'boss' : 'mob';
    const total = record.entries.reduce((sum, e) => sum + (e.chanceRaw > 0 ? e.chanceRaw : 0), 0);
    for (const entry of record.entries) {
      const chance = record.type === 'drop' ? entry.chanceRaw / 4 : record.type === 'limit' ? entry.chanceRaw
        : record.type === 'kill' && record.killDrop ? (100 / record.killDrop) * (entry.chanceRaw / total) : null;
      add(entry.itemVnum, { kind, label: mob?.name ?? `mob ${record.mobId}`, level: mob?.level ?? null, chancePercent: chance === null ? null : Math.min(100, chance) });
    }
  }
  for (const row of DEMON_TOWER_REAPER_CHEST_REWARDS) if (row.vnum) add(row.vnum, { kind: 'tower', label: 'Szkatułka Wieży Demonów', level: null, chancePercent: null });
  for (const achievement of ACHIEVEMENTS) for (const options of Object.values(achievement.weaponChoice?.byClass ?? {}))
    for (const option of options) add(option.vnum, { kind: 'achievement', label: achievement.title, level: option.requiredLevel, chancePercent: 100 });
  // G1/G2: przedmioty z przerabiania +9 → +0 (receptury Wiki, także alternatywy Angmura), iteracyjnie (65 → 80 → 87, 70 → 90).
  const evoProtos = protoItems as unknown as EvolutionProto[];
  const evoById = new Map(evoProtos.map(p => [p.id, p]));
  for (let changed = true; changed;) {
    changed = false;
    for (const proto of evoProtos) {
      if (!sources.has(familyBase(proto.id))) continue;
      for (const evo of evolutionOptionsFor(proto, evoById)) {
        if (sources.has(evo.target.id)) continue;
        sources.set(evo.target.id, [{ kind: 'evolution', label: `${evo.recipe.npc}: ${proto.name}`, level: null, chancePercent: null }]);
        changed = true;
      }
    }
  }
  return sources;
}
export const GEAR_SOURCES = gearSources();

export const SLOTS: EquipmentSlot[] = ['weapon', 'body', 'head', 'shield', 'bracelet', 'boots', 'necklace', 'earrings'];
const WEAPONS_BY_SPEC: Record<string, string[]> = {
  body: ['WEAPON_TWO_HANDED', 'WEAPON_SWORD'], mental: ['WEAPON_TWO_HANDED', 'WEAPON_SWORD'],
  weapon: ['WEAPON_SWORD'], 'black-magic': ['WEAPON_SWORD'],
  dragon: ['WEAPON_BELL', 'WEAPON_FAN'], healer: ['WEAPON_BELL', 'WEAPON_FAN'],
  blade: ['WEAPON_DAGGER', 'WEAPON_SWORD'], archer: ['WEAPON_BOW']
};
const num = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? value : 0;
const itemScore = (item: ProtoItem) => item.type === 'ITEM_WEAPON' ? (num(item.values[3]) + num(item.values[4])) / 2 + num(item.values[1]) + num(item.values[2])
  : num(item.values[1]) + item.applies.reduce((s, a) => s + (a.type === 'APPLY_MAX_HP' ? num(a.value) / 20 : a.type === 'APPLY_NONE' ? 0 : 1), 0);

/** Najlepsza baza (+0) w slocie, którą postać może założyć i która ma źródło w grze. */
export function bestObtainableBase(classId: CharacterSave['classId'], specializationId: string, level: number, slot: EquipmentSlot): ProtoItem | null {
  let best: ProtoItem | null = null;
  for (const base of GEAR_SOURCES.keys()) {
    const item = itemById.get(base)!;
    if (equipmentSlotForItem(item) !== slot || !canEquipItemData(item, classId, level)) continue;
    if (slot === 'weapon' && !WEAPONS_BY_SPEC[specializationId]?.includes(item.subtype)) continue;
    if (!best || requiredLevel(item) > requiredLevel(best) || (requiredLevel(item) === requiredLevel(best) && itemScore(item) > itemScore(best))) best = item;
  }
  return best;
}
/** Najlepsza baza w slocie spośród wszystkich przedmiotów item_proto (bez względu na źródło). */
export function bestProtoBase(classId: CharacterSave['classId'], specializationId: string, level: number, slot: EquipmentSlot): ProtoItem | null {
  let best: ProtoItem | null = null;
  for (const item of protoItems) {
    if (!isGear(item) || (nameRefineLevel(item.name) ?? 0) !== 0 || equipmentSlotForItem(item) !== slot || !canEquipItemData(item, classId, level)) continue;
    if (slot === 'weapon' && !WEAPONS_BY_SPEC[specializationId]?.includes(item.subtype)) continue;
    if (!best || requiredLevel(item) > requiredLevel(best) || (requiredLevel(item) === requiredLevel(best) && itemScore(item) > itemScore(best))) best = item;
  }
  return best;
}

/** Ten sam kształt co `equipItem` w App.tsx: bonusy z item_proto + bonusy osadzonych kamieni. */
export function equippedFromProto(item: ProtoItem, refineLevel: number, sockets: SocketedStone[] = []): EquippedItem {
  const slot = equipmentSlotForItem(item)!;
  return {
    vnum: item.id, name: item.name ?? `Przedmiot ${item.id}`, slot, ...(slot === 'weapon' ? { weaponType: item.subtype } : {}),
    applies: [...item.applies.filter(a => a.type !== 'APPLY_NONE' && typeof a.value === 'number' && a.value !== 0).map(a => ({ type: a.type, value: a.value as number })), ...socketApplies(sockets)],
    values: item.values.map(v => typeof v === 'number' ? v : 0), refineLevel, ...(sockets.length ? { sockets } : {})
  };
}

export type ProfileId = 'A' | 'B' | 'C' | 'D';
export const PROFILES: Record<ProfileId, { label: string; refine: number | null; stoneGrade: number | null; alchemyGrade: number | null; biologist: boolean; companion: string | null; potions: boolean }> = {
  A: { label: 'A — bez wyposażenia', refine: null, stoneGrade: null, alchemyGrade: null, biologist: false, companion: null, potions: false },
  B: { label: 'B — podstawowe (+4)', refine: 4, stoneGrade: null, alchemyGrade: null, biologist: false, companion: null, potions: true },
  C: { label: 'C — rozwinięta (+7, kamienie +3, Biolog, alchemia Rzadka, Boczuś)', refine: 7, stoneGrade: 3, alchemyGrade: 2, biologist: true, companion: 'boczus', potions: true },
  D: { label: 'D — endgame (+9, kamienie +4, Biolog, alchemia Legendarna, Mini Azrael)', refine: 9, stoneGrade: 4, alchemyGrade: 4, biologist: true, companion: 'mini-azrael', potions: true }
};
/** Kolejność wypełniania gniazd: rodzaje Kamieni Duszy, które wypadają w grze (decyzja 18.12). */
const WEAPON_STONES = [37, 31, 30]; // Potwora, Śmierci, Penetr.
const BODY_STONES = [42, 39, 38]; // Obrony, Uniku, Uchylenia
export const POTION_STOCK = 100_000;
const FAR_FUTURE = Date.UTC(2100, 0, 1);

export interface BuildOptions {
  /** Poziom, dla którego dobierane są przedmioty (opóźnienie zdobywania: gearLevel < level). null = bez wyposażenia. */
  gearLevel: number | null;
  refine: number;
  /** Ulepszenie per slot (nadpisuje `refine`), np. z symulacji wydatków Yang. */
  refineBySlot?: Partial<Record<EquipmentSlot, number>>;
  stoneGrade: number | null;
  alchemyGrade: number | null;
  /** Zadania Biologa ukończone do tego poziomu wymagań (null = brak). */
  biologistUpTo: number | null;
  companion: string | null;
  potions: boolean;
  pool?: 'obtainable' | 'proto';
  /** Czy postać ma rozdane punkty umiejętności (domyślnie tak). */
  skills?: boolean;
}

export function equipmentFor(classId: CharacterSave['classId'], specializationId: string, o: BuildOptions) {
  const equipment: Partial<Record<EquipmentSlot, EquippedItem>> = {};
  if (o.gearLevel === null) return equipment;
  for (const slot of SLOTS) {
    const base = (o.pool ?? 'obtainable') === 'obtainable' ? bestObtainableBase(classId, specializationId, o.gearLevel, slot) : bestProtoBase(classId, specializationId, o.gearLevel, slot);
    if (!base) continue;
    const item = itemById.get(familyAt(base.id, o.refineBySlot?.[slot] ?? o.refine))!;
    const refine = nameRefineLevel(item.name) ?? 0;
    const capacity = o.stoneGrade === null ? 0 : socketCapacity(item);
    const kinds = slot === 'weapon' ? WEAPON_STONES : BODY_STONES;
    const sockets = kinds.slice(0, capacity).map(offset => socketedStoneFromProto(itemById.get(soulStoneVnum(offset, o.stoneGrade!))!));
    equipment[slot] = equippedFromProto(item, refine, sockets);
  }
  return equipment;
}

export function buildCharacter(classId: CharacterSave['classId'], specializationId: string, level: number, o: BuildOptions): CharacterSave {
  const c = referenceCharacter(classId, specializationId, level, o.skills ?? true);
  // Pomiar mierzy samo polowanie: saga, zadania poboczne i kampania są oznaczone jako ukończone, inaczej świeża postać
  // kończyłaby je w trakcie godziny pomiaru i ich nagrody EXP zawyżałyby tempo (EXP z misji dolicza progression-sim).
  c.storyQuests = { activeQuestId: null, progress: 0, completedIds: STORY_QUESTS.map(q => q.id), pendingDecisionId: null, decisions: {} };
  c.sideQuests = { activeQuestId: null, progress: 0, completedIds: SIDE_QUESTS.map(q => q.id) };
  c.campaign = { completedChapterIds: CAMPAIGN_CHAPTERS.map(q => q.id), activeChapterId: null, progress: 0 };
  c.equipment = equipmentFor(classId, specializationId, o);
  const inventory: InventoryEntry[] = [];
  if (o.potions) inventory.push({ id: 'audit-mp', name: MP_POTIONS[2].name, quantity: POTION_STOCK, source: 'server-proto', vnum: MP_POTIONS[2].vnum });
  if (o.alchemyGrade !== null && level >= 30) {
    const alchemy = emptyAlchemySave(0);
    DS_TYPES.forEach((type, index) => {
      const id = `audit-ds-${type.id}`;
      const applies = o.alchemyGrade! >= 4 ? completeDragonSoulAdditionalApplies(type.id) : rollDragonSoulAdditionalApplies(type.id, o.alchemyGrade!, mulberry32(500 + index));
      inventory.push({ id, name: type.name, quantity: 1, source: 'server-proto', vnum: type.baseVnum + o.alchemyGrade! * 1_000, dragonSoulAdditionalApplies: applies });
      alchemy.equippedStoneIds[type.id] = id;
    });
    c.alchemy = alchemy;
  }
  if (o.biologistUpTo !== null) {
    const save = emptyBiologistSave();
    for (const task of BIOLOGIST_TASKS.filter(t => t.levelRequired <= Math.min(level, o.biologistUpTo!))) {
      save.completedTaskIds.push(task.id);
      for (const [key, value] of Object.entries(task.reward)) (save.permanentBonus as Record<string, number>)[key] = ((save.permanentBonus as Record<string, number>)[key] ?? 0) + (value as number);
    }
    c.biologist = save;
  }
  if (o.companion) {
    const pet = COMPANIONS.find(entry => entry.id === o.companion)!;
    c.timedExpeditionBuffs = [{ id: pet.id, name: pet.name, expiresAt: FAR_FUTURE, maxHp: pet.maxHp, monsterDamagePercent: pet.monsterDamagePercent }];
    c.activeCompanionId = pet.id;
  }
  c.inventory = inventory;
  c.autoMpPotions = o.potions;
  const bonuses = characterBonuses(c, 0);
  c.hp = c.maxHp + bonuses.maxHp; c.mp = c.maxMp + bonuses.maxMp;
  return c;
}

export function profileCharacter(classId: CharacterSave['classId'], specializationId: string, level: number, profile: ProfileId, pool: 'obtainable' | 'proto' = 'obtainable'): CharacterSave {
  const p = PROFILES[profile];
  return buildCharacter(classId, specializationId, level, {
    gearLevel: p.refine === null ? null : level, refine: p.refine ?? 0, stoneGrade: p.stoneGrade, alchemyGrade: p.alchemyGrade,
    biologistUpTo: p.biologist ? level : null, companion: p.companion, potions: p.potions, pool
  });
}

/** Najlepszy cel dla danej postaci (ranking gry) wśród zwykłych potworów, które dają nagrody (różnica < 20 poz.). */
export function bestTarget(c: CharacterSave) {
  const band = protoMobs.filter(m => m.type === 'MONSTER' && m.rank !== 'BOSS' && m.rank !== 'KING' && m.level !== null && m.hp && m.hp > 0 && ((m.level ?? 0) > c.level - 20 || mapGrantsRewardsDespiteLevelGap(c.level, m.id)) && (m.level ?? 0) <= c.level + 10);
  const ranked = rankHuntTargets(c, band, 0);
  return ranked.find(r => r.sustainable)?.mob ?? ranked[0]?.mob ?? null;
}
export function nearestBoss(level: number) {
  return bosses.filter(b => b.level !== null && Math.abs(b.level - level) <= 8).sort((a, b) => Math.abs(a.level! - level) - Math.abs(b.level! - level))[0] ?? null;
}
export const potionsLeft = (c: CharacterSave) => c.inventory.filter(e => e.id === 'audit-mp').reduce((s, e) => s + e.quantity, 0);

/** Cena Niebieskiej Mikstury (D) — `shopBuy` z item_proto. */
export const POTION_PRICE = 700;

/** 1 h polowania na najlepszym celu: zabicia, śmierci, EXP, Yang (brutto i netto po miksturach PE). */
export function measure(c: CharacterSave, seed: number) {
  const mob = bestTarget(c);
  if (!mob) return null;
  const startPotions = potionsLeft(c);
  const run = runHunt(c, targetFrom(mob), 3600, seed, 1);
  const potions = startPotions - potionsLeft(run.c);
  const yang = run.c.yang - c.yang;
  return { mob, kills: run.stats.kills, deaths: run.stats.deaths, exp: run.stats.exp, yang, potions, netYang: yang - potions * POTION_PRICE, casts: run.stats.casts };
}
