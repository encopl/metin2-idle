import type { CharacterSave, DemonTowerSave, InventoryEntry } from '../database/db';
import { addInventoryUnitSafely } from './inventory';
import { grantExp, addYangReward } from '../engine/idle';
import { evaluateAchievements } from './achievements';
import { copyRefinementMetadata } from './refineRecipes';

export type DemonTowerBlacksmith = 'jeweler' | 'weaponsmith' | 'armorer';
export type DemonTowerStatus = 'idle' | 'active' | 'completed';

export interface DemonTowerMob {
  id: number;
  name: string | null;
  type: string;
  level: number | null;
  hp: number | null;
  damageMin: number | null;
  damageMax: number | null;
  defense: number | null;
  exp: number | null;
  goldMin: number | null;
  goldMax: number | null;
  refine?: number | null;
}

export interface DemonTowerItem {
  id: number;
  name: string | null;
  type: string;
  subtype: string;
  wear?: string;
  refine: number | null;
  refineSet: number | null;
  shopBuy?: number | null;
}

export interface DemonTowerStage {
  floor: number;
  id: string;
  title: string;
  description: string;
  mobIds: number[];
  bossId?: string;
  requiresLevel?: number;
}

export const DEMON_TOWER_ENTRY_LEVEL = 40;
export const DEMON_TOWER_POST_BLACKSMITH_LEVEL = 75;
export const DEMON_TOWER_REAPER_CHEST_NAME = 'Szkatułka Umarłego Rozpruwacza';
export const DEMON_TOWER_REAPER_CHEST_ID = 'game:demon-tower:reaper-chest';
export const DEMON_TOWER_UPGRADE_BONUS = 10;

export const DEMON_TOWER_STAGES: readonly DemonTowerStage[] = [
  { floor: 0, id: 'hardness-metin', title: 'Metin Twardości', description: 'Zniszcz Metin Twardości na parterze i otwórz drogę do wieży.', mobIds: [8015] },
  { floor: 1, id: 'demon-wave', title: 'Demoni strażnicy', description: 'Pokonaj wszystkie demony na pierwszym piętrze.', mobIds: [1001, 1002, 1003, 1004] },
  { floor: 2, id: 'demon-king', title: 'Król Demonów', description: 'Pokonaj dwa Podłe Demonie Szamany, trzy Latające Czaszki i Króla Demonów.', mobIds: [1034, 1034, 1039, 1039, 1039, 1091], bossId: '1091' },
  { floor: 3, id: 'devil-metin', title: 'Metin Diabła i Metiny Upadku', description: 'Zniszcz Metin Diabła, a następnie znajdź właściwy Metin Upadku spośród siedmiu.', mobIds: [8016, 8017] },
  { floor: 4, id: 'ancient-seals', title: 'Pięć pieczęci', description: 'Pokonuj Brutalnych Demonich Łuczników, zdobądź pięć Kamieni Otwarcia i odblokuj kolumny.', mobIds: [1062, 1062, 1062, 1062, 1062] },
  { floor: 5, id: 'elite-demon-king', title: 'Elit. Król Demonów', description: 'Pokonaj demonicznych strażników i Elitarnego Króla Demonów. Po zwycięstwie pojawi się jeden losowy kowal.', mobIds: [1031, 1032, 1033, 1034, 1092], bossId: '1092' },
  { floor: 6, id: 'death-metins', title: 'Metiny Śmierci i Morderstwa', description: 'Zniszcz cztery Metiny Śmierci, pokonaj demony i rozbij Metin Morderstwa, aby zdobyć mapę na kolejne piętro.', mobIds: [8018, 8018, 8018, 8018, 1031, 1032, 1033, 1034, 8019], requiresLevel: DEMON_TOWER_POST_BLACKSMITH_LEVEL },
  { floor: 7, id: 'zin-bong-in-key', title: 'Klucz Zin-Bong-In', description: 'Pokonaj Nieśmiałego Ducha i zdobądź właściwy Klucz Zin-Bong-In, który otwiera przejście do Rozpruwacza.', mobIds: [1040] },
  { floor: 8, id: 'grim-reaper', title: 'Umarły Rozpruwacz', description: 'Pokonaj finałowego bossa na ósmym piętrze Wieży Demonów i zdobądź jego szkatułkę.', mobIds: [1093], bossId: '1093' }
] as const;

export const DEMON_TOWER_BLACKSMITHS: readonly { id: DemonTowerBlacksmith; name: string; icon: string; description: string; wears: string[] }[] = [
  { id: 'jeweler', name: 'Jubiler Wieży Demonów', icon: '💍', description: 'Biżuteria i obuwie.', wears: ['WEAR_WRIST', 'WEAR_FOOTS', 'WEAR_NECK', 'WEAR_EAR'] },
  { id: 'weaponsmith', name: 'Brońmistrz Wieży Demonów', icon: '⚔️', description: 'Bronie wszystkich klas.', wears: ['WEAR_WEAPON'] },
  { id: 'armorer', name: 'Płatnerz Wieży Demonów', icon: '🛡️', description: 'Zbroje, tarcze i hełmy.', wears: ['WEAR_BODY', 'WEAR_SHIELD', 'WEAR_HEAD'] }
] as const;

export function emptyDemonTowerSave(): DemonTowerSave {
  return { status: 'idle', stageIndex: 0, stageProgress: 0, startedAt: null, upgradeUsed: false, blacksmith: null, completedRuns: 0 };
}

export function startDemonTower(save: DemonTowerSave | null | undefined, level: number, now = Date.now()): DemonTowerSave | null {
  const state = save ?? emptyDemonTowerSave();
  if (!Number.isSafeInteger(level) || level < DEMON_TOWER_ENTRY_LEVEL || state.status === 'active' ||
      !Number.isSafeInteger(now) || now < 0) return null;
  return { ...state, status: 'active', stageIndex: 0, stageProgress: 0, startedAt: now, upgradeUsed: false, blacksmith: null };
}

export function currentDemonTowerStage(save: DemonTowerSave | null | undefined): DemonTowerStage | null {
  const state = save ?? emptyDemonTowerSave();
  if (state.status !== 'active' || !Number.isSafeInteger(state.stageIndex) ||
      state.stageIndex < 0 || state.stageIndex >= DEMON_TOWER_STAGES.length) return null;
  return DEMON_TOWER_STAGES[state.stageIndex];
}

export function completeDemonTowerStage(
  character: CharacterSave,
  mobs: readonly DemonTowerMob[],
  now = Date.now(),
  random = Math.random
): { character: CharacterSave; completedStage: DemonTowerStage; nextStage: DemonTowerStage | null; completedRun: boolean; stageCompleted: boolean; target: DemonTowerMob } | null {
  const state = character.demonTower ?? emptyDemonTowerSave();
  const stage = currentDemonTowerStage(state);
  const progress = Number.isSafeInteger(state.stageProgress) && state.stageProgress >= 0 ? state.stageProgress : 0;
  if (!stage || progress >= stage.mobIds.length || !Number.isSafeInteger(now) || now < 0 ||
      (stage.requiresLevel !== undefined && character.level < stage.requiresLevel)) return null;
  const byId = new Map(mobs.map(mob => [mob.id, mob]));
  const target = byId.get(stage.mobIds[progress]);
  if (!target || target.hp === null || target.exp === null || target.goldMin === null || target.goldMax === null) return null;

  let nextCharacter: CharacterSave = {
    ...character,
    kills: Math.min(Number.MAX_SAFE_INTEGER, character.kills + 1)
  };
  nextCharacter = grantExp(nextCharacter, target.exp, now);
  nextCharacter.yang = addYangReward(nextCharacter.yang, Math.floor((target.goldMin + target.goldMax) / 2));
  if (stage.bossId && progress === stage.mobIds.length - 1) {
    const bossVictories = { ...(nextCharacter.bossVictories ?? {}) };
    bossVictories[stage.bossId] = Math.min(Number.MAX_SAFE_INTEGER, (bossVictories[stage.bossId] ?? 0) + 1);
    nextCharacter.bossVictories = bossVictories;
  }

  const nextProgress = progress + 1;
  const stageCompleted = nextProgress >= stage.mobIds.length;
  const nextIndex = state.stageIndex + (stageCompleted ? 1 : 0);
  const completedRun = stageCompleted && nextIndex >= DEMON_TOWER_STAGES.length;
  const randomValue = random();
  const safeRandom = Number.isFinite(randomValue) ? Math.max(0, Math.min(0.999999, randomValue)) : 0;
  const blacksmith = stageCompleted && stage.id === 'elite-demon-king'
    ? DEMON_TOWER_BLACKSMITHS[Math.floor(safeRandom * 3)].id
    : state.blacksmith;
  if (stage.id === 'grim-reaper' && stageCompleted) {
    const chest: InventoryEntry = {
      id: DEMON_TOWER_REAPER_CHEST_ID + ':' + (state.completedRuns + 1),
      name: DEMON_TOWER_REAPER_CHEST_NAME,
      quantity: 1,
      source: 'game-balance'
    };
    nextCharacter.inventory = addInventoryUnitSafely(nextCharacter.inventory, chest);
  }
  const nextState: DemonTowerSave = {
    ...state,
    status: completedRun ? 'completed' : 'active',
    stageIndex: completedRun ? DEMON_TOWER_STAGES.length : nextIndex,
    stageProgress: stageCompleted ? 0 : nextProgress,
    blacksmith,
    completedRuns: state.completedRuns + (completedRun ? 1 : 0)
  };
  nextCharacter.demonTower = nextState;
  nextCharacter.achievements = evaluateAchievements(nextCharacter).save;
  nextCharacter.lastSimulatedAt = now;
  const nextStage = currentDemonTowerStage(nextState);
  return { character: nextCharacter, completedStage: stage, nextStage, completedRun, stageCompleted, target };
}

export function demonTowerSmithForItem(blacksmith: DemonTowerBlacksmith | null, item: DemonTowerItem): boolean {
  if (!blacksmith || !Number.isSafeInteger(item.id) || item.id <= 0 || !Number.isSafeInteger(item.refine) || (item.refine ?? 0) <= 0) return false;
  const smith = DEMON_TOWER_BLACKSMITHS.find(row => row.id === blacksmith);
  return Boolean(smith && item.wear && smith.wears.includes(item.wear));
}

export function demonTowerUpgradeChance(refineLevel: number): number {
  if (!Number.isSafeInteger(refineLevel) || refineLevel < 0 || refineLevel > 8) return 0;
  const normalChance = 90 - refineLevel * 10;
  return Math.min(100, normalChance + DEMON_TOWER_UPGRADE_BONUS);
}

export function demonTowerUpgradeYangCost(refineLevel: number): number {
  if (!Number.isSafeInteger(refineLevel) || refineLevel < 0 || refineLevel > 8) return 0;
  return 1_000 * (refineLevel + 1) * (refineLevel + 1);
}

export function attemptDemonTowerUpgrade(
  character: CharacterSave,
  entryId: string,
  protoItems: readonly DemonTowerItem[],
  roll: number
): { character: CharacterSave; success: boolean; message: string } | null {
  const state = character.demonTower ?? emptyDemonTowerSave();
  if (state.status !== 'active' || state.stageIndex !== 6 || state.stageProgress !== 0 || !state.blacksmith || state.upgradeUsed ||
      !Number.isFinite(roll) || roll < 1 || roll > 100 || !hasUniqueTowerInventoryIds(character.inventory)) return null;
  const entry = character.inventory.find(item => item.id === entryId && item.quantity === 1 && item.vnum);
  if (!entry?.vnum) return null;
  const proto = protoItems.find(item => item.id === entry.vnum);
  if (!proto || !demonTowerSmithForItem(state.blacksmith, proto)) return null;
  const level = entry.refineLevel ?? 0;
  if (!Number.isSafeInteger(level) || level < 0 || level > 8) return null;
  const nextProto = protoItems.find(item => item.id === proto.refine && item.type === proto.type);
  if (!nextProto || !nextProto.name) return null;
  const cost = demonTowerUpgradeYangCost(level);
  if (character.yang < cost) return null;

  const success = roll <= demonTowerUpgradeChance(level);
  const remainingInventory = character.inventory.filter(item => item.id !== entry.id);
  const inventory = success
    ? addInventoryUnitSafely(remainingInventory, {
        id: '',
        name: nextProto.name,
        quantity: 1,
        source: 'server-proto',
        vnum: nextProto.id,
        refineLevel: level + 1,
        ...copyRefinementMetadata(entry)
      }, { stackable: false })
    : remainingInventory;
  const nextCharacter: CharacterSave = {
    ...character,
    inventory,
    yang: character.yang - cost,
    demonTower: { ...state, upgradeUsed: true },
    lastSimulatedAt: Date.now(),
    battleLog: [...character.battleLog, {
      at: new Date().toISOString(),
      text: success
        ? `Kowal Wieży: ulepszanie udane — ${nextProto.name} +${level + 1}. Szansa: ${demonTowerUpgradeChance(level)}%. Koszt: ${cost.toLocaleString('pl-PL')} Yang.`
        : `Kowal Wieży: ulepszanie nieudane — przedmiot został utracony. Szansa: ${demonTowerUpgradeChance(level)}%. Koszt: ${cost.toLocaleString('pl-PL')} Yang.`,
      kind: success ? 'reward' as const : 'info' as const
    }].slice(-30)
  };
  return {
    character: nextCharacter,
    success,
    message: success
      ? `Ulepszanie udane: ${nextProto.name} +${level + 1}.`
      : 'Ulepszanie nieudane. Przedmiot został utracony; Yang zostały pobrane.'
  };
}

export function hasUniqueTowerInventoryIds(inventory: readonly InventoryEntry[]): boolean {
  const ids = inventory.map(item => item.id);
  return ids.every(id => typeof id === 'string' && id.length > 0) && new Set(ids).size === ids.length;
}
