import Dexie, { type Table } from 'dexie';
import { initialStatus, statusPointsForLevel, type CharacterStatus } from '../game/status';

export interface BattleEvent { at: string; text: string; kind: 'hit' | 'damage' | 'heal' | 'critical' | 'loot' | 'reward' | 'level' | 'death' | 'info' }
/** Osadzony Kamień Duszy (VNUM i bonusy skopiowane z item_proto w chwili osadzenia). */
export interface SocketedStone { vnum: number; name: string; applies: { type: string; value: number }[] }
export interface InventoryEntry { id: string; name: string; quantity: number; source: 'game-balance' | 'wiki' | 'server-proto'; vnum?: number; refineLevel?: number; expiresAt?: number; dragonSoulAdditionalApplies?: { type: string; value: number ; sockets?: SocketedStone[] }[] ; sockets?: SocketedStone[] }
export type EquipmentSlot = 'weapon' | 'body' | 'head' | 'shield' | 'bracelet' | 'boots' | 'necklace' | 'earrings' | 'belt' | 'costumeBody' | 'costumeHair';
export interface EquippedItem { expiresAt?: number; vnum: number; name: string; slot: EquipmentSlot; weaponType?: string; refineLevel?: number; applies: { type: string; value: number }[]; values: number[]; sockets?: SocketedStone[] }
export type EquipmentSave = Partial<Record<EquipmentSlot, EquippedItem | null>>;
export type ExpeditionKind = 'training' | 'exploration' | 'hunt';
export type ExpeditionDifficulty = 'normal' | 'hard' | 'elite';
export interface ExpeditionSave { id: string; name: string; kind: ExpeditionKind; difficulty: ExpeditionDifficulty; startedAt: number; endsAt: number; durationSeconds: number }
export interface TimedExpeditionBuff { id: string; name: string; expiresAt: number; maxHp: number; monsterDamagePercent: number }
export interface BossFightSave { bossId: string; bossHp: number; playerClock: number; bossClock: number; bossRegenClock?: number; skillClock?: number; skillClocks?: Record<string, number>; poisonSeconds?: number; burnSeconds?: number; stunSeconds?: number; slowSeconds?: number; effectClock?: number; playerPoisonTicksRemaining?: number; playerPoisonClock?: number; playerStunSeconds?: number }
export interface SkillProgressSave { basicPoints: number; mastery: 'basic' | 'master' | 'grand-master' | 'perfect'; bookSuccesses: number; stoneSuccesses: number; nextAttemptAt: number }
export type BossRaceBonus = 'APPLY_ATTBONUS_UNDEAD' | 'APPLY_ATTBONUS_DEVIL' | 'APPLY_ATTBONUS_ANIMAL' | 'APPLY_ATTBONUS_ORC' | 'APPLY_ATTBONUS_MILGYO' | 'APPLY_ATTBONUS_INSECT' | 'APPLY_ATTBONUS_DESERT' | 'APPLY_ATTBONUS_HUMAN' | 'APPLY_ATTBONUS_MONSTER';
export type BossElement = 'fire' | 'wind' | 'lightning' | 'ice' | 'earth' | 'dark' | 'neutral';
export interface BossRecord { id: string; name: string; mobType?: string; aiFlags?: string | null; level: number | null; hp: number | null; attack_min: number | null; attack_max: number | null; defense: number | null; exp: number | null; yang: number | null; regenCycle?: number | null; regenPercent?: number | null; raceBonus?: BossRaceBonus | null; element?: BossElement | null; battleType?: string; resistances?: Record<string, number | null>; enchant?: Partial<Record<'curse' | 'slow' | 'poison' | 'stun' | 'critical' | 'penetrate', number>> | null; drops?: MobDropGroup[]; source: { url: string; page_id: number | null }; }
export interface MobDropEntry { itemVnum: number; itemName: string | null; quantity: number; chanceRaw: number; extraRaw: number[]; stackable?: boolean; }
export interface MobDropGroup { type: 'drop' | 'kill' | 'limit'; killDrop: number | null; levelLimit?: number; entries: MobDropEntry[]; }
/** Członek grupy czekający w walce (nie aktywny cel): jego PŻ i zegar ataku. */
export interface HuntGroupMemberSave { targetId: number; hp: number; enemyClock: number }
/** Grupa polowania: 1–3 wybrane rodzaje potworów, zawsze 3 przeciwników w walce; po pokonaniu wszystkich grupa wraca po `respawn` s. */
export interface HuntGroupSave { targets: MobCombatTarget[]; members: HuntGroupMemberSave[]; respawn: number }
export interface MobCombatTarget { id: number; name: string; mobType?: string; level: number | null; hp: number; damageMin: number; damageMax: number; defense: number; exp: number; goldMin: number; goldMax: number; regenCycle?: number | null; regenPercent?: number | null; battleType?: string; raceBonus?: BossRaceBonus | null; element?: BossElement | null; resistances?: Record<string, number | null>; enchant?: Partial<Record<'curse' | 'slow' | 'poison' | 'stun' | 'critical' | 'penetrate', number>> | null; drops?: MobDropGroup[]; }
/** Bilans sesji walki: zabicia, EXP i Yang z potworów oraz zużyte mikstury PE (VNUM → sztuki). */
export interface LootSessionStats { kills: number; exp: number; yang: number; mpPotions: { vnum: number; count: number }[] }
export interface LootSessionSave { since: number; items: { vnum: number; name: string; quantity: number }[]; stats?: LootSessionStats }
export interface CombatState { enemyHp: number; playerClock: number; enemyClock: number; skillClock: number; respawn: number; mpRegenClock?: number; hpRegenClock?: number; enemyRegenClock?: number; skillClocks?: Record<string, number>; poisonSeconds?: number; burnSeconds?: number; stunSeconds?: number; slowSeconds?: number; effectClock?: number; playerPoisonTicksRemaining?: number; playerPoisonClock?: number; playerStunSeconds?: number }
export interface HuntQuestContractSave {
  id: string;
  mobId: number;
  mobName: string;
  mobLevel: number;
  requiredKills: number;
  progress: number;
  rewardExp: number;
  rewardYang: number;
}
export interface HuntQuestSave {
  active: HuntQuestContractSave | null;
  completedIds: string[];
}
export interface CampaignSave { completedChapterIds: string[]; activeChapterId: string | null; progress: number }
export interface StoryQuestSave { activeQuestId: string | null; progress: number; completedIds: string[]; pendingDecisionId?: string | null; decisions?: Record<string, string> }
export interface SideQuestSave { activeQuestId: string | null; progress: number; completedIds: string[] }
export interface AchievementSave { unlockedIds: string[]; claimedIds: string[]; claimedItemIds: string[] }
export interface DemonTowerSave { status: 'idle' | 'active' | 'completed'; stageIndex: number; stageProgress: number; startedAt: number | null; upgradeUsed: boolean; blacksmith: 'jeweler' | 'weaponsmith' | 'armorer' | null; completedRuns: number; lastCompletedAt?: number }
export interface CharacterSave {
  biologist?: import('../game/biologist').BiologistSave;
  huntQuests?: HuntQuestSave;
  campaign?: CampaignSave;
  storyQuests?: StoryQuestSave;
  sideQuests?: SideQuestSave;
  achievements?: AchievementSave;
  demonTower?: DemonTowerSave;
  alchemy?: import('../game/alchemy').AlchemySave;
  id: string; name: string; classId: 'warrior' | 'sura' | 'shaman' | 'ninja'; specializationId: string;
  level: number; exp: number; skillPoints: number; skillLevel: number; skillMastery: 'basic' | 'master' | 'grand-master' | 'perfect'; skillBookSuccesses: number; skillStoneSuccesses: number; skillNextBookAt: number; skillProgress?: Record<string, SkillProgressSave>; createdAt: string; updatedAt: string;
  hp: number; maxHp: number; mp: number; maxMp: number; status: CharacterStatus; statusPoints: number; attack: number; defense: number; magicAttack: number; magicDefense: number; yang: number; kills: number;
  lastSimulatedAt: number; totalOfflineSeconds: number; battleLog: BattleEvent[];
  inventory: InventoryEntry[]; equipment?: EquipmentSave; weaponSkinId?: string | null; bossVictories?: Record<string, number>; expedition: ExpeditionSave | null; autoCombat: boolean; combatState: CombatState; autoMpPotions?: boolean; /** Y5: próg automatycznych mikstur PŻ w % maks. PŻ (0 = wyłączone, brak = 50). */ autoHpPotionPercent?: number; lootSession?: LootSessionSave | null; activeCompanionId?: string | null;
  bossCooldowns?: Record<string, number>; activeBossFight?: BossFightSave | null; targetMob?: MobCombatTarget | null;
  /** Stage 14: walka z grupą 3 przeciwników (aktywny jest `targetMob`, tu pozostali członkowie grupy). */
  huntGroup?: HuntGroupSave | null; timedExpeditionBuffs?: TimedExpeditionBuff[];
  /** Stage 18A: Kolekcja Odkrywcy — pokonania zwykłych potworów i odwiedzeni NPC (pole opcjonalne, nieindeksowane). */
  discovery?: import('../game/discovery').DiscoverySave;
  /** Stage 18C: wybrany tytuł kosmetyczny (bez wpływu na statystyki). */
  titleId?: string | null;
}
class GameDatabase extends Dexie {
  characters!: Table<CharacterSave, string>;
  constructor() {
    super('metin2-idle-local');
    this.version(1).stores({ characters: 'id, name, updatedAt' });
    this.version(2).stores({ characters: 'id, name, updatedAt' }).upgrade(async tx => {
      await tx.table('characters').toCollection().modify((c: Partial<CharacterSave>) => {
        c.hp ??= 100; c.maxHp ??= 100; c.attack ??= 10; c.defense ??= 2; c.yang ??= 0; c.kills ??= 0;
        c.lastSimulatedAt ??= Date.now(); c.totalOfflineSeconds ??= 0; c.battleLog ??= []; c.inventory ??= [];
        c.expedition ??= null; c.autoCombat ??= true; c.combatState ??= { enemyHp: 47, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 };
      });
    });
    this.version(3).stores({ characters: 'id, name, updatedAt' }).upgrade(async tx => {
      await tx.table('characters').toCollection().modify((c: Partial<CharacterSave>) => {
        c.bossCooldowns ??= {}; c.activeBossFight ??= null;
      });
    });
    this.version(4).stores({ characters: 'id, name, updatedAt' }).upgrade(async tx => {
      await tx.table('characters').toCollection().modify((c: Partial<CharacterSave>) => { c.equipment ??= {}; });
    });
    this.version(5).stores({ characters: 'id, name, updatedAt' }).upgrade(async tx => {
      await tx.table('characters').toCollection().modify((c: Partial<CharacterSave>) => {
        c.maxMp ??= 100 + Math.max(1, c.level ?? 1) * 5;
        c.mp ??= c.maxMp;
        if (c.combatState) c.combatState.mpRegenClock ??= 0;
      });
    });
    this.version(6).stores({ characters: 'id, name, updatedAt' }).upgrade(async tx => {
      await tx.table('characters').toCollection().modify((c: Partial<CharacterSave>) => {
        const classId = c.classId ?? 'warrior';
        c.status ??= initialStatus(classId);
        c.statusPoints ??= statusPointsForLevel(c.level ?? 1);
      });
    });
    this.version(7).stores({ characters: 'id, name, updatedAt' }).upgrade(async tx => {
      await tx.table('characters').toCollection().modify((c: Partial<CharacterSave>) => {
        c.magicAttack ??= Math.max(1, c.level ?? 1) * 2;
        c.magicDefense ??= Math.max(1, c.level ?? 1);
      });
    });
    this.version(8).stores({ characters: 'id, name, updatedAt' }).upgrade(async tx => {
      await tx.table('characters').toCollection().modify((c: Partial<CharacterSave>) => {
        c.skillPoints ??= Math.max(0, (c.level ?? 1) - 1);
        c.skillLevel ??= 0;
      });
    });
    this.version(9).stores({ characters: 'id, name, updatedAt' }).upgrade(async tx => {
      await tx.table('characters').toCollection().modify((c: Partial<CharacterSave>) => {
        c.skillMastery ??= (c.skillLevel ?? 0) >= 20 ? 'master' : 'basic';
        c.skillBookSuccesses ??= 0;
        c.skillNextBookAt ??= 0;
      });
    });
    this.version(10).stores({ characters: 'id, name, updatedAt' }).upgrade(async tx => {
      await tx.table('characters').toCollection().modify((c: Partial<CharacterSave>) => {
        c.skillLevel = Math.min(17, c.skillLevel ?? 0);
        c.skillMastery ??= 'basic';
        if (c.skillMastery === 'basic' && (c.skillLevel ?? 0) >= 17) c.skillMastery = 'master';
        c.skillStoneSuccesses ??= 0;
      });
    });
    this.version(11).stores({ characters: 'id, name, updatedAt' }).upgrade(async tx => {
      await tx.table('characters').toCollection().modify((c: Partial<CharacterSave>) => {
        const legacyIds: Record<string, string> = { body: 'mw:366', mental: 'mw:1706', weapon: 'mw:2515', 'black-magic': 'mw:201', dragon: 'mw:307', healer: 'mw:4493', blade: 'mw:2457', archer: 'mw:1934' };
        c.skillProgress ??= {};
        const legacyId = legacyIds[c.specializationId ?? ''];
        if (legacyId && !c.skillProgress[legacyId] && ((c.skillLevel ?? 0) > 0 || c.skillMastery !== 'basic')) {
          c.skillProgress[legacyId] = { basicPoints: Math.min(17, c.skillLevel ?? 0), mastery: c.skillMastery ?? 'basic', bookSuccesses: c.skillBookSuccesses ?? 0, stoneSuccesses: c.skillStoneSuccesses ?? 0, nextAttemptAt: c.skillNextBookAt ?? 0 };
        }
        if (c.combatState) c.combatState.skillClocks ??= {};
        if (c.activeBossFight) c.activeBossFight.skillClocks ??= {};
      });
    });
    this.version(12).stores({ characters: 'id, name, updatedAt' }).upgrade(async tx => {
      await tx.table('characters').toCollection().modify((c: Partial<CharacterSave>) => {
        c.inventory ??= [];
        c.inventory.forEach(item => { item.refineLevel ??= 0; });
        Object.values(c.equipment ?? {}).forEach(item => { if (item) item.refineLevel ??= 0; });
      });
    });
    this.version(13).stores({ characters: 'id, name, updatedAt' }).upgrade(async tx => {
      await tx.table('characters').toCollection().modify((c: Partial<CharacterSave>) => {
        c.biologist ??= { taskId: null, acceptedCount: 0, nextAttemptAt: 0, completedTaskIds: [], permanentBonus: { attack: 0, attackPercent: 0, defense: 0, maxHp: 0, maxMp: 0, moveSpeedPercent: 0, attackSpeedPercent: 0, monsterDamageReductionPercent: 0, playerDamageReductionPercent: 0, playerDamageBonusPercent: 0 } };
      });
    });
    this.version(14).stores({ characters: 'id, name, updatedAt' }).upgrade(async tx => {
      await tx.table('characters').toCollection().modify((c: Partial<CharacterSave>) => {
        if (c.biologist) c.biologist.permanentBonus = {
          attack: c.biologist.permanentBonus.attack ?? 0,
          attackPercent: c.biologist.permanentBonus.attackPercent ?? 0,
          monsterDamageReductionPercent: c.biologist.permanentBonus.monsterDamageReductionPercent ?? 0,
          playerDamageReductionPercent: c.biologist.permanentBonus.playerDamageReductionPercent ?? 0,
          playerDamageBonusPercent: c.biologist.permanentBonus.playerDamageBonusPercent ?? 0,
          defense: c.biologist.permanentBonus.defense ?? 0,
          maxHp: c.biologist.permanentBonus.maxHp ?? 0,
          maxMp: c.biologist.permanentBonus.maxMp ?? 0,
          moveSpeedPercent: c.biologist.permanentBonus.moveSpeedPercent ?? 0,
          attackSpeedPercent: c.biologist.permanentBonus.attackSpeedPercent ?? 0
        };
      });
    });
    this.version(15).stores({ characters: 'id, name, updatedAt' }).upgrade(async tx => {
      await tx.table('characters').toCollection().modify((c: Partial<CharacterSave>) => {
        // Remove legacy cooldowns that could have been applied after rejected submissions.
        if (c.biologist) c.biologist.nextAttemptAt = 0;
      });
    });
    this.version(16).stores({ characters: 'id, name, updatedAt' }).upgrade(async tx => {
      await tx.table('characters').toCollection().modify((c: Partial<CharacterSave>) => {
        if (c.biologist) c.biologist.permanentBonus = {
          ...c.biologist.permanentBonus,
          attackPercent: c.biologist.permanentBonus.attackPercent ?? 0,
          monsterDamageReductionPercent: c.biologist.permanentBonus.monsterDamageReductionPercent ?? 0
        };
      });
    });
    this.version(17).stores({ characters: 'id, name, updatedAt' }).upgrade(async tx => {
      await tx.table('characters').toCollection().modify((c: Partial<CharacterSave>) => {
        if (c.biologist) c.biologist.permanentBonus = {
          ...c.biologist.permanentBonus,
          playerDamageReductionPercent: c.biologist.permanentBonus.playerDamageReductionPercent ?? 0,
          playerDamageBonusPercent: c.biologist.permanentBonus.playerDamageBonusPercent ?? 0
        };
      });
    });
    this.version(18).stores({ characters: 'id, name, updatedAt' }).upgrade(async tx => {
      await tx.table('characters').toCollection().modify((c: Partial<CharacterSave>) => {
        c.alchemy ??= { dailyResetAt: 0, dailyFragmentsExchanged: 0, activeUntil: 0, equippedStoneIds: {} };
      });
    });
    this.version(19).stores({ characters: 'id, name, updatedAt' }).upgrade(async tx => {
      await tx.table('characters').toCollection().modify((c: Partial<CharacterSave>) => {
        c.huntQuests ??= { active: null, completedIds: [] };
      });
    });
    this.version(20).stores({ characters: 'id, name, updatedAt' }).upgrade(async tx => {
      await tx.table('characters').toCollection().modify((c: Partial<CharacterSave>) => {
        c.campaign ??= { completedChapterIds: [], activeChapterId: null, progress: 0 };
      });
    });
    this.version(21).stores({ characters: 'id, name, updatedAt' }).upgrade(async tx => {
      await tx.table('characters').toCollection().modify((c: Partial<CharacterSave>) => {
        c.storyQuests ??= { activeQuestId: null, progress: 0, completedIds: [] };
      });
    });
    this.version(22).stores({ characters: 'id, name, updatedAt' }).upgrade(async tx => {
      await tx.table('characters').toCollection().modify((c: Partial<CharacterSave>) => {
        if (c.storyQuests) {
          c.storyQuests.pendingDecisionId ??= null;
          c.storyQuests.decisions ??= {};
        }
      });
    });
    this.version(23).stores({ characters: 'id, name, updatedAt' }).upgrade(async tx => {
      await tx.table('characters').toCollection().modify((c: Partial<CharacterSave>) => {
        c.sideQuests ??= { activeQuestId: null, progress: 0, completedIds: [] };
      });
    });
    this.version(24).stores({ characters: 'id, name, updatedAt' }).upgrade(async tx => {
      await tx.table('characters').toCollection().modify((c: Partial<CharacterSave>) => {
        c.achievements ??= { unlockedIds: [], claimedIds: [], claimedItemIds: [] };
        c.achievements.claimedIds ??= [];
        c.achievements.claimedItemIds ??= [];
      });
    });
    this.version(25).stores({ characters: 'id, name, updatedAt' }).upgrade(async tx => {
      await tx.table('characters').toCollection().modify((c: Partial<CharacterSave>) => {
        c.achievements ??= { unlockedIds: [], claimedIds: [], claimedItemIds: [] };
        c.achievements.claimedIds ??= [];
        c.achievements.claimedItemIds ??= [];
      });
    });
  }
}
export const db = new GameDatabase();
