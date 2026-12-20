import type { CharacterSave, DemonTowerSave, InventoryEntry } from '../database/db';
import { addInventoryUnitSafely } from './inventory';
import { grantExp, addYangReward, hydrateMobCombatTarget, simulate, IDLE_BALANCE } from '../engine/idle';
import { evaluateAchievements } from './achievements';
import { copyRefinementMetadata } from './refineRecipes';
import { effectiveRefineLevel, effectiveWearFlags } from './itemRules';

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
  raceFlags?: string | null;
  regenCycle?: number | null;
  regenPercent?: number | null;
  battleType?: string;
  resistances?: Record<string, number | null>;
  enchant?: { curse?: number; slow?: number; poison?: number; stun?: number; critical?: number; penetrate?: number } | null;
  drops?: import('../database/db').MobDropGroup[];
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
/** Zatwierdzony balans Wieży (17.12.2026) zakłada próg 16 poziomów; globalny próg Idle wynosi 20. */
export const DEMON_TOWER_OVERLEVEL_GAP = 16;
export const DEMON_TOWER_RUN_COOLDOWN_MS = 30 * 60 * 1000;

export function demonTowerCooldownRemaining(save: DemonTowerSave | null | undefined, now = Date.now()): number {
  const completedAt = save?.lastCompletedAt;
  if (!Number.isSafeInteger(now) || now < 0 || !Number.isSafeInteger(completedAt) || completedAt! < 0) return 0;
  return Math.max(0, completedAt! + DEMON_TOWER_RUN_COOLDOWN_MS - now);
}
export const DEMON_TOWER_POST_BLACKSMITH_LEVEL = 75;
export const DEMON_TOWER_REAPER_CHEST_NAME = 'Szkat. Umarłego Rozpruw.';
export const DEMON_TOWER_REAPER_CHEST_VNUM = 50082;
export const DEMON_TOWER_REAPER_CHEST_ID = 'game:demon-tower:reaper-chest';

export const DEMON_TOWER_REAPER_CHEST_REWARDS: readonly { vnum: number | null; name: string; weight: number }[] = [
  { vnum: 11490, name: "Ubranie Czarn. Wiatru+0", weight: 2.975 },
  { vnum: 11690, name: "Zbr. Płyt. Czar. Magii+0", weight: 2.975 },
  { vnum: 11890, name: "Czarna Szata+0", weight: 2.975 },
  { vnum: 21070, name: "Zbroja Nocnego Cienia+0", weight: 2.975 },
  { vnum: 11290, name: "Zbroja Z Czarnej Stali+0", weight: 2.975 },
  { vnum: 11683, name: "Duchowa Zbroja Płyt.+3", weight: 2.687 },
  { vnum: 11883, name: "Szata Baronów+3", weight: 2.687 },
  { vnum: 11483, name: "Ubranie Fuksyjne+3", weight: 2.687 },
  { vnum: 11283, name: "Zbroja Boga Smoków+3", weight: 2.687 },
  { vnum: 21063, name: "Zbroja Płytowa Firello+3", weight: 2.687 },
  { vnum: 80019, name: "Delikatne Sukno", weight: 2.399 },
  { vnum: 152, name: "Miecz Szponu Ducha+2", weight: 2.111 },
  { vnum: 3132, name: "Partyzana+2", weight: 2.111 },
  { vnum: 1102, name: "Smoczy Nóż+2", weight: 2.111 },
  { vnum: 6042, name: "Szpon Gryfa+2", weight: 2.111 },
  { vnum: 5092, name: "Dzwon Burzowego Ptaka+2", weight: 2.111 },
  { vnum: 142, name: "Miecz Bojowy+2", weight: 2.111 },
  { vnum: 7132, name: "Niebiań. Ptasi Wachl.+2", weight: 2.111 },
  { vnum: 2142, name: "Olbrz. Łuk Żółt. Smoka+2", weight: 2.111 },
  { vnum: 6052, name: "Szpon Skarabeusza+2", weight: 2.111 },
  { vnum: 11682, name: "Duchowa Zbroja Płyt.+2", weight: 1.823 },
  { vnum: 11882, name: "Szata Baronów+2", weight: 1.823 },
  { vnum: 11482, name: "Ubranie Fuksyjne+2", weight: 1.823 },
  { vnum: 11282, name: "Zbroja Boga Smoków+2", weight: 1.823 },
  { vnum: 21062, name: "Zbroja Płytowa Firello+2", weight: 1.823 },
  { vnum: 250, name: "Demoniczne Ostrze+0", weight: 1.536 },
  { vnum: 1120, name: "Nóż Siamese+0", weight: 1.536 },
  { vnum: 2180, name: "Łuk Niebieskiego Smoka+0", weight: 1.536 },
  { vnum: 3150, name: "Złodziej Dusz+0", weight: 1.536 },
  { vnum: 7150, name: "Ekstazyjny Wachlarz+0", weight: 1.536 },
  { vnum: 6060, name: "Jastrzębi Szpon+0", weight: 1.536 },
  { vnum: 153, name: "Miecz Szponu Ducha+3", weight: 1.536 },
  { vnum: 5093, name: "Dzwon Burzowego Ptaka+3", weight: 1.536 },
  { vnum: 143, name: "Miecz Bojowy+3", weight: 1.536 },
  { vnum: 1103, name: "Smoczy Nóż+3", weight: 1.536 },
  { vnum: 7133, name: "Niebiań. Ptasi Wachl.+3", weight: 1.536 },
  { vnum: 2143, name: "Olbrz. Łuk Żółt. Smoka+3", weight: 1.536 },
  { vnum: 6043, name: "Szpon Gryfa+3", weight: 1.536 },
  { vnum: 6053, name: "Szpon Skarabeusza+3", weight: 1.536 },
  { vnum: 170, name: "Miecz Żądło+0", weight: 1.536 },
  { vnum: 3133, name: "Partyzana+3", weight: 1.536 },
  { vnum: 11291, name: "Zbroja Z Czarnej Stali+1", weight: 1.44 },
  { vnum: 11491, name: "Ubranie Czarn. Wiatru+1", weight: 1.44 },
  { vnum: 11691, name: "Zbr. Płyt. Czar. Magii+1", weight: 1.44 },
  { vnum: 21071, name: "Zbroja Nocnego Cienia+1", weight: 1.44 },
  { vnum: 38060, name: "Torba Emocji", weight: 1.44 },
  { vnum: 11891, name: "Czarna Szata+1", weight: 1.44 },
  { vnum: 11484, name: "Ubranie Fuksyjne+4", weight: 0.96 },
  { vnum: 11284, name: "Zbroja Boga Smoków+4", weight: 0.96 },
  { vnum: null, name: "Zbroja Płytowa Firello+4", weight: 0.96 },
  { vnum: 11684, name: "Duchowa Zbroja Płyt.+4", weight: 0.96 },
  { vnum: 11884, name: "Szata Baronów+4", weight: 0.96 },
  { vnum: 60004, name: "Szkło Detekcji", weight: 0.48 },
  { vnum: 190, name: "Lwi Miecz+0", weight: 0.384 },
  { vnum: 1130, name: "Skrzydła Demona Chakr.+0", weight: 0.384 },
  { vnum: 2170, name: "Stalowy Łuk Kruka+0", weight: 0.384 },
  { vnum: 5120, name: "Bambusowy Dzwon+0", weight: 0.384 },
  { vnum: 6070, name: "Kolczasty Szpon+0", weight: 0.384 },
  { vnum: 180, name: "Zatruty miecz+0", weight: 0.384 },
  { vnum: 3160, name: "Miecz Żalu+0", weight: 0.384 }
] as const;

/**
 * Opens the Reaper chest using source-derived weights. The local item_proto currently
 * contains 46 of the 60 listed rewards; missing or name-mismatched VNUMs are excluded and the
 * remaining source weights are normalized so every opening grants one real item.
 */
export function openDemonTowerReaperChest(
  character: CharacterSave,
  entryId: string,
  protoItems: readonly DemonTowerItem[],
  roll: number
): { character: CharacterSave; reward: InventoryEntry } | null {
  if (!Number.isFinite(roll) || roll < 0 || roll >= 1 || !hasUniqueTowerInventoryIds(character.inventory)) return null;
  const chest = character.inventory.find(item =>
    item.id === entryId && item.vnum === DEMON_TOWER_REAPER_CHEST_VNUM &&
    item.name === DEMON_TOWER_REAPER_CHEST_NAME && item.source === 'server-proto' &&
    Number.isSafeInteger(item.quantity) && item.quantity > 0 && item.expiresAt === undefined &&
    (item.refineLevel ?? 0) === 0 && !item.dragonSoulAdditionalApplies?.length
  );
  if (!chest) return null;
  const available = DEMON_TOWER_REAPER_CHEST_REWARDS.flatMap(row => {
    if (row.vnum === null) return [];
    const proto = protoItems.find(item => item.id === row.vnum && item.name === row.name);
    return proto?.name ? [row as typeof row & { vnum: number }] : [];
  });
  const totalWeight = available.reduce((sum, row) => sum + row.weight, 0);
  if (!available.length || !Number.isFinite(totalWeight) || totalWeight <= 0) return null;
  let cursor = roll * totalWeight;
  const selected = available.find(row => (cursor -= row.weight) < 0) ?? available[available.length - 1];
  const refineLevel = Number(selected.name.match(/\+(\d+)$/)?.[1] ?? 0);
  const reward: InventoryEntry = {
    id: '',
    name: selected.name,
    quantity: 1,
    source: 'server-proto',
    vnum: selected.vnum,
    refineLevel
  };
  const inventory = character.inventory.flatMap(item => item.id !== chest.id ? [item] : item.quantity > 1 ? [{ ...item, quantity: item.quantity - 1 }] : []);
  return {
    character: { ...character, inventory: addInventoryUnitSafely(inventory, reward, { stackable: false }), lastSimulatedAt: Date.now() },
    reward: { ...reward, id: 'generated' }
  };
}

export const DEMON_TOWER_OPENING_STONE_VNUM = 50084;
export const DEMON_TOWER_ZIN_BONG_IN_KEY_VNUM = 30304;
export const DEMON_TOWER_ZIN_SA_GUI_MAP_VNUM = 30302;
export const DEMON_TOWER_UPGRADE_BONUS = 10;

export const DEMON_TOWER_STAGES: readonly DemonTowerStage[] = [
  { floor: 0, id: 'hardness-metin', title: 'Metin Twardości', description: 'Zniszcz Metin Twardości na parterze i otwórz drogę do wieży.', mobIds: [8015] },
  { floor: 1, id: 'demon-wave', title: 'Demoni strażnicy', description: 'Pokonaj wszystkie demony na pierwszym piętrze.', mobIds: [1001, 1002, 1003, 1004] },
  { floor: 2, id: 'demon-king', title: 'Król Demonów', description: 'Pokonaj dwa Podłe Demonie Szamany, trzy Latające Czaszki i Króla Demonów.', mobIds: [1034, 1034, 1039, 1039, 1039, 1091], bossId: '1091' },
  { floor: 3, id: 'devil-metin', title: 'Metin Diabła i Metin Upadku', description: 'Zniszcz Metin Diabła, a następnie Metin Upadku, aby odblokować dalszą drogę.', mobIds: [8016, 8017] },
  { floor: 4, id: 'ancient-seals', title: 'Pięć pieczęci', description: 'Pokonaj pięciu Brutalnych Demonicznych Łuczników. Każdy pozostawia Kamień Otwarcia; zużyj komplet pięciu, aby odblokować przejście.', mobIds: [1062, 1062, 1062, 1062, 1062] },
  { floor: 5, id: 'elite-demon-king', title: 'Elit. Król Demonów', description: 'Pokonaj demonicznych strażników i Elitarnego Króla Demonów. Po zwycięstwie pojawi się jeden losowy kowal.', mobIds: [1031, 1032, 1033, 1034, 1092], bossId: '1092' },
  { floor: 6, id: 'death-metins', title: 'Metiny Śmierci i Morderstwa', description: 'Zniszcz cztery Metiny Śmierci, pokonaj demony i rozbij Metin Morderstwa. Zdobędziesz Mapę Wieży Zin-Sa-Gui, potrzebną do przejścia dalej.', mobIds: [8018, 8018, 8018, 8018, 1031, 1032, 1033, 1034, 8019], requiresLevel: DEMON_TOWER_POST_BLACKSMITH_LEVEL },
  { floor: 7, id: 'zin-bong-in-key', title: 'Klucz Zin-Bong-In', description: 'Użyj Mapy Wieży Zin-Sa-Gui, pokonaj Nieśmiałego Ducha i zdobądź Klucz Zin-Bong-In, który otwiera przejście do Umarłego Rozpruwacza.', mobIds: [1040] },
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
      !Number.isSafeInteger(now) || now < 0 ||
      !Number.isSafeInteger(state.completedRuns) || state.completedRuns < 0 ||
      (state.lastCompletedAt !== undefined && (!Number.isSafeInteger(state.lastCompletedAt) || state.lastCompletedAt < 0 ||
        now < state.lastCompletedAt || now - state.lastCompletedAt < DEMON_TOWER_RUN_COOLDOWN_MS))) return null;
  return { ...state, status: 'active', stageIndex: 0, stageProgress: 0, startedAt: now, upgradeUsed: false, blacksmith: null };
}

/**
 * Opuszczenie trwającego runu (Stage 18, decyzja właściciela 20.12.2026 — Wieża jest osobną aktywnością).
 * Run przepada bez nagrody i bez 30-minutowej przerwy; zdobyte wcześniej łupy, zwycięstwa i ukończone runy zostają.
 */
export function leaveDemonTower(save: DemonTowerSave | null | undefined): DemonTowerSave | null {
  if (!save || save.status !== 'active') return null;
  return { ...save, status: 'idle', stageIndex: 0, stageProgress: 0, startedAt: null, upgradeUsed: false, blacksmith: null };
}

export function currentDemonTowerStage(save: DemonTowerSave | null | undefined): DemonTowerStage | null {
  const state = save ?? emptyDemonTowerSave();
  if (state.status !== 'active' || !Number.isSafeInteger(state.stageIndex) ||
      state.stageIndex < 0 || state.stageIndex >= DEMON_TOWER_STAGES.length ||
      !Number.isSafeInteger(state.completedRuns) || state.completedRuns < 0 ||
      state.startedAt === null || !Number.isSafeInteger(state.startedAt) || state.startedAt < 0) return null;
  const stage = DEMON_TOWER_STAGES[state.stageIndex];
  // Never reinterpret a corrupt progress counter as zero: that could replay
  // an already-cleared floor or award its rewards again after save corruption.
  if (!Number.isSafeInteger(state.stageProgress) || state.stageProgress < 0 ||
      state.stageProgress >= stage.mobIds.length) return null;
  return stage;
}


export function demonTowerItemQuantity(character: Pick<CharacterSave, 'inventory'>, vnum: number): number {
  // Quest keys and seals are generated from the server-proto source. Custom or
  // temporary entries with a copied VNUM must never satisfy Tower gates.
  return character.inventory.reduce((total, item) =>
    item.vnum === vnum && item.source === 'server-proto' &&
    Number.isSafeInteger(item.quantity) && item.quantity > 0
      ? Math.min(Number.MAX_SAFE_INTEGER, total + item.quantity)
      : total, 0);
}

function consumeDemonTowerItem(character: CharacterSave, vnum: number, quantity: number): CharacterSave | null {
  if (!Number.isSafeInteger(quantity) || quantity <= 0 || demonTowerItemQuantity(character, vnum) < quantity) return null;
  let remaining = quantity;
  const inventory = character.inventory.flatMap(item => {
    if (item.vnum !== vnum || item.source !== 'server-proto' || remaining <= 0 ||
        !Number.isSafeInteger(item.quantity) || item.quantity <= 0) return [item];
    const take = Math.min(item.quantity, remaining);
    remaining -= take;
    return item.quantity > take ? [{ ...item, quantity: item.quantity - take }] : [];
  });
  return remaining === 0 ? { ...character, inventory } : null;
}

function grantDemonTowerQuestItem(character: CharacterSave, vnum: number, name: string, now: number): CharacterSave {
  return {
    ...character,
    inventory: addInventoryUnitSafely(character.inventory, {
      id: '',
      name,
      quantity: 1,
      source: 'server-proto',
      vnum
    }),
    battleLog: [...character.battleLog, {
      at: new Date(now).toISOString(),
      text: `Zdobyto przedmiot Wieży Demonów: ${name}.`,
      kind: 'loot' as const
    }].slice(-30)
  };
}

export function completeDemonTowerStage(
  character: CharacterSave,
  mobs: readonly DemonTowerMob[],
  now = Date.now(),
  random = Math.random,
  combatResolved = false,
  reaperChestDropped = false
): { character: CharacterSave; completedStage: DemonTowerStage; nextStage: DemonTowerStage | null; completedRun: boolean; stageCompleted: boolean; target: DemonTowerMob } | null {
  const state = character.demonTower ?? emptyDemonTowerSave();
  const stage = currentDemonTowerStage(state);
  const progress = Number.isSafeInteger(state.stageProgress) && state.stageProgress >= 0 ? state.stageProgress : 0;
  if (!stage || progress >= stage.mobIds.length || !Number.isSafeInteger(now) || now < 0 ||
      (stage.requiresLevel !== undefined && character.level < stage.requiresLevel)) return null;
  const byId = new Map(mobs.map(mob => [mob.id, mob]));
  const target = byId.get(stage.mobIds[progress]);
  if (!target || target.hp === null || target.exp === null || target.goldMin === null || target.goldMax === null) return null;

  let nextCharacter: CharacterSave = { ...character };
  if (!combatResolved) {
    nextCharacter.kills = Math.min(Number.MAX_SAFE_INTEGER, nextCharacter.kills + 1);
    nextCharacter = grantExp(nextCharacter, target.exp, now);
    nextCharacter.yang = addYangReward(nextCharacter.yang, Math.floor((target.goldMin + target.goldMax) / 2));
  }
  if (stage.bossId && progress === stage.mobIds.length - 1) {
    const bossVictories = { ...(nextCharacter.bossVictories ?? {}) };
    bossVictories[stage.bossId] = Math.min(Number.MAX_SAFE_INTEGER, (bossVictories[stage.bossId] ?? 0) + 1);
    nextCharacter.bossVictories = bossVictories;
  }

  if (target.id === 1062) nextCharacter = grantDemonTowerQuestItem(nextCharacter, DEMON_TOWER_OPENING_STONE_VNUM, 'Kamień Otwarcia', now);
  if (target.id === 8019) nextCharacter = grantDemonTowerQuestItem(nextCharacter, DEMON_TOWER_ZIN_SA_GUI_MAP_VNUM, 'Mapa Wieży Zin-Sa-Gui', now);
  if (target.id === 1040) nextCharacter = grantDemonTowerQuestItem(nextCharacter, DEMON_TOWER_ZIN_BONG_IN_KEY_VNUM, 'Klucz Zin-Bong-In', now);

  const nextProgress = progress + 1;
  const stageCompleted = nextProgress >= stage.mobIds.length;
  if (stage.id === 'ancient-seals' && stageCompleted) {
    const opened = consumeDemonTowerItem(nextCharacter, DEMON_TOWER_OPENING_STONE_VNUM, 5);
    if (!opened) return null;
    nextCharacter = opened;
  }
  if (stage.id === 'zin-bong-in-key' && stageCompleted) {
    const unlocked = consumeDemonTowerItem(nextCharacter, DEMON_TOWER_ZIN_SA_GUI_MAP_VNUM, 1);
    if (!unlocked) return null;
    nextCharacter = unlocked;
  }
  if (stage.id === 'grim-reaper' && stageCompleted) {
    const unlocked = consumeDemonTowerItem(nextCharacter, DEMON_TOWER_ZIN_BONG_IN_KEY_VNUM, 1);
    if (!unlocked) return null;
    nextCharacter = unlocked;
  }
  const nextIndex = state.stageIndex + (stageCompleted ? 1 : 0);
  const completedRun = stageCompleted && nextIndex >= DEMON_TOWER_STAGES.length;
  // Do not wrap or silently corrupt a lifetime run counter at its numeric limit.
  if (completedRun && state.completedRuns >= Number.MAX_SAFE_INTEGER) return null;
  const randomValue = random();
  const safeRandom = Number.isFinite(randomValue) ? Math.max(0, Math.min(0.999999, randomValue)) : 0;
  const blacksmith = stageCompleted && stage.id === 'elite-demon-king'
    ? DEMON_TOWER_BLACKSMITHS[Math.floor(safeRandom * 3)].id
    : state.blacksmith;
  if (stage.id === 'grim-reaper' && stageCompleted && !reaperChestDropped) {
    const chest: InventoryEntry = {
      id: DEMON_TOWER_REAPER_CHEST_ID + ':' + (state.completedRuns + 1),
      name: DEMON_TOWER_REAPER_CHEST_NAME,
      quantity: 1,
      source: 'server-proto',
      vnum: DEMON_TOWER_REAPER_CHEST_VNUM
    };
    nextCharacter.inventory = addInventoryUnitSafely(nextCharacter.inventory, chest);
  }
  const nextState: DemonTowerSave = {
    ...state,
    status: completedRun ? 'completed' : 'active',
    stageIndex: completedRun ? DEMON_TOWER_STAGES.length : nextIndex,
    stageProgress: stageCompleted ? 0 : nextProgress,
    blacksmith,
    completedRuns: state.completedRuns + (completedRun ? 1 : 0),
    ...(completedRun ? { lastCompletedAt: now } : {})
  };
  nextCharacter.demonTower = nextState;
  const achievementResult = evaluateAchievements(nextCharacter);
  nextCharacter.achievements = achievementResult.save;
  if (achievementResult.unlocked.length) {
    nextCharacter.battleLog = [...nextCharacter.battleLog, ...achievementResult.unlocked.map(achievement => ({
      at: new Date(now).toISOString(),
      text: `🏆 Odblokowano osiągnięcie „${achievement.title}”. Odbierz nagrodę w dzienniku dokonań.`,
      kind: 'info' as const
    }))].slice(-30);
  }
  nextCharacter.lastSimulatedAt = now;
  const nextStage = currentDemonTowerStage(nextState);
  return { character: nextCharacter, completedStage: stage, nextStage, completedRun, stageCompleted, target };
}


/**
 * Runs the existing Idle combat engine against the current Tower target.
 * The loop advances one simulated second at a time and stops on the first kill,
 * so one button press cannot farm the same Tower enemy repeatedly.
 */

function countReaperChests(inventory: readonly InventoryEntry[]): number {
  return inventory.reduce((total, item) =>
    item.vnum === DEMON_TOWER_REAPER_CHEST_VNUM &&
    item.name === DEMON_TOWER_REAPER_CHEST_NAME &&
    item.source === 'server-proto' &&
    Number.isSafeInteger(item.quantity) && item.quantity > 0
      ? total + item.quantity
      : total, 0);
}

/**
 * A Tower fight is resolved instantly, so it may only start while the character is
 * free. Otherwise the combat engine would skip every tick (boss hunt) or finish a
 * running expedition ahead of its real end time.
 */
export function demonTowerFightBlocker(character: CharacterSave): string | null {
  if (character.expedition) return 'Postać jest na wyprawie. Wróć do Wieży Demonów po jej zakończeniu.';
  if (character.activeBossFight) return 'Trwa polowanie na bossa. Zakończ je przed walką w Wieży Demonów.';
  if (!(character.hp > 0)) return 'Postać odzyskuje siły (w razie potrzeby włącz Auto Combat) i spróbuj ponownie.';
  return null;
}

export type DemonTowerVictory = NonNullable<ReturnType<typeof completeDemonTowerStage>> & { defeated?: false };
export type DemonTowerDefeat = { defeated: true; character: CharacterSave; target: DemonTowerMob };
export type DemonTowerFightResult = DemonTowerVictory | DemonTowerDefeat | null;

export function simulateDemonTowerFight(
  character: CharacterSave,
  mobs: readonly DemonTowerMob[],
  now = Date.now(),
  random = Math.random,
  maxFightSeconds = 1800
): DemonTowerFightResult {
  const state = character.demonTower ?? emptyDemonTowerSave();
  const stage = currentDemonTowerStage(state);
  const progress = Number.isSafeInteger(state.stageProgress) && state.stageProgress >= 0 ? state.stageProgress : 0;
  if (!stage || progress >= stage.mobIds.length || !Number.isSafeInteger(now) || now < 0 ||
      !Number.isSafeInteger(maxFightSeconds) || maxFightSeconds < 1 || maxFightSeconds > 1800 ||
      demonTowerFightBlocker(character)) return null;
  if (stage.requiresLevel !== undefined && character.level < stage.requiresLevel) return null;
  if (stage.id === 'zin-bong-in-key' && demonTowerItemQuantity(character, DEMON_TOWER_ZIN_SA_GUI_MAP_VNUM) < 1) return null;
  if (stage.id === 'grim-reaper' && demonTowerItemQuantity(character, DEMON_TOWER_ZIN_BONG_IN_KEY_VNUM) < 1) return null;
  const proto = mobs.find(mob => mob.id === stage.mobIds[progress]);
  if (!proto || proto.hp === null || proto.damageMin === null || proto.damageMax === null ||
      proto.defense === null || proto.exp === null || proto.goldMin === null || proto.goldMax === null ||
      !Number.isSafeInteger(proto.hp) || proto.hp <= 0) return null;

  const target = hydrateMobCombatTarget({
    id: proto.id,
    name: proto.name ?? `Przeciwnik ${proto.id}`,
    mobType: proto.type,
    level: proto.level,
    hp: proto.hp,
    damageMin: proto.damageMin,
    damageMax: proto.damageMax,
    defense: proto.defense,
    exp: proto.exp,
    goldMin: proto.goldMin,
    goldMax: proto.goldMax
  }, { ...proto, regenCycle: proto.regenCycle ?? null, regenPercent: proto.regenPercent ?? null });
  const startingKills = character.kills;
  const startingReaperChests = countReaperChests(character.inventory);
  // The fight starts from a clean enemy state: effects of the interrupted hunting
  // target (poison, stun, clocks) must not leak onto the Tower opponent.
  let fighter: CharacterSave = {
    ...character,
    autoCombat: true,
    targetMob: target,
    // Grupa polowania (Stage 14) nie bierze udziału w walce w Wieży; wraca po jej zakończeniu.
    huntGroup: null,
    combatState: {
      enemyHp: target.hp,
      playerClock: 0,
      enemyClock: 0,
      skillClock: 0,
      respawn: 0,
      mpRegenClock: character.combatState.mpRegenClock ?? 0,
      skillClocks: { ...(character.combatState.skillClocks ?? {}) }
    }
  };

  for (let second = 1; second <= maxFightSeconds; second++) {
    // Every tick uses the real wall clock. Advancing into the future would expire
    // timed items early and freeze idle training until the clock caught up.
    // Regeneracja PŻ gracza i przeciwnika jest w Wieży wyłączona (zatwierdzony balans Wieży).
    fighter = simulate(fighter, 1, now, { disableEnemyRegeneration: true, overlevelGap: DEMON_TOWER_OVERLEVEL_GAP, disablePlayerRegeneration: true, towerFight: true });
    // Decyzja właściciela 18.12.2026: śmierć postaci kończy walkę w Wieży porażką. Postęp piętra się nie zmienia,
    // postać odradza się jak po zwykłej śmierci, a zużyte PE i mikstury przepadają.
    if (fighter.hp <= 0 || (fighter.combatState.respawn ?? 0) > 0) {
      return {
        defeated: true,
        target: proto,
        character: {
          ...fighter,
          hp: 0,
          autoCombat: character.autoCombat,
          targetMob: character.targetMob ?? null,
          huntGroup: character.huntGroup ?? null,
          lastSimulatedAt: character.lastSimulatedAt,
          demonTower: character.demonTower,
          combatState: { ...character.combatState, respawn: IDLE_BALANCE.respawnSeconds, playerPoisonTicksRemaining: 0, playerStunSeconds: 0 }
        }
      };
    }
    if (fighter.kills > startingKills) {
      const reaperChestDropped = countReaperChests(fighter.inventory) > startingReaperChests;
      const result = completeDemonTowerStage(fighter, mobs, now, random, true, reaperChestDropped);
      if (!result) return null;
      // Restore the hunt the player had selected, including its progress and the
      // offline watermark, so the Tower never consumes pending idle time.
      const nextCharacter: CharacterSave = {
        ...result.character,
        autoCombat: character.autoCombat,
        targetMob: character.targetMob ?? null,
        huntGroup: character.huntGroup ?? null,
        lastSimulatedAt: character.lastSimulatedAt,
        combatState: result.character.hp > 0
          ? { ...character.combatState }
          : { ...character.combatState, respawn: IDLE_BALANCE.respawnSeconds }
      };
      return { ...result, character: nextCharacter };
    }
    if (fighter.demonTower?.status !== 'active') return null;
  }
  return null;
}

export function demonTowerSmithForItem(blacksmith: DemonTowerBlacksmith | null, item: DemonTowerItem): boolean {
  if (!blacksmith || !Number.isSafeInteger(item.id) || item.id <= 0 || !Number.isSafeInteger(item.refine) || (item.refine ?? 0) <= 0) return false;
  const smith = DEMON_TOWER_BLACKSMITHS.find(row => row.id === blacksmith);
  // Tarcze mają w item_proto WEAR_UNIQUE; flaga założenia wynika z podtypu (effectiveWearFlags).
  return Boolean(smith && effectiveWearFlags(item).some(flag => smith.wears.includes(flag)));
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

/** The single eligibility rule shared by the smith action and the panel list. */
export function demonTowerUpgradeCandidate(
  entry: InventoryEntry,
  protoItems: readonly DemonTowerItem[],
  blacksmith: DemonTowerBlacksmith | null
): { proto: DemonTowerItem; nextProto: DemonTowerItem & { name: string }; level: number } | null {
  if (entry.quantity !== 1 || !entry.vnum || entry.source !== 'server-proto' || entry.expiresAt !== undefined) return null;
  const proto = protoItems.find(item => item.id === entry.vnum);
  // Never turn a similarly numbered custom/temporary item into a server-proto
  // equipment upgrade. Both VNUM and canonical proto name must match.
  if (!proto || entry.name !== proto.name || !demonTowerSmithForItem(blacksmith, proto)) return null;
  const level = effectiveRefineLevel(proto.name, entry.refineLevel);
  if (!Number.isSafeInteger(level) || level < 0 || level > 8) return null;
  const nextProto = protoItems.find(item => item.id === proto.refine && item.type === proto.type);
  if (!nextProto?.name) return null;
  return { proto, nextProto: { ...nextProto, name: nextProto.name }, level };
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
  const entry = character.inventory.find(item => item.id === entryId);
  const candidate = entry ? demonTowerUpgradeCandidate(entry, protoItems, state.blacksmith) : null;
  if (!entry || !candidate) return null;
  const { nextProto, level } = candidate;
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
