import Dexie, { type Table } from 'dexie';
import { initialStatus, statusPointsForLevel, type CharacterStatus } from '../game/status';

export interface BattleEvent { at: string; text: string; kind: 'hit' | 'reward' | 'level' | 'death' | 'info' }
export interface InventoryEntry { id: string; name: string; quantity: number; source: 'game-balance' | 'wiki' | 'server-proto'; vnum?: number }
export type EquipmentSlot = 'weapon' | 'body' | 'head' | 'shield' | 'bracelet' | 'boots' | 'necklace' | 'earrings' | 'belt';
export interface EquippedItem { vnum: number; name: string; slot: EquipmentSlot; applies: { type: string; value: number }[]; values: number[] }
export type EquipmentSave = Partial<Record<EquipmentSlot, EquippedItem | null>>;
export interface ExpeditionSave { id: string; name: string; startedAt: number; endsAt: number; durationSeconds: number }
export interface BossFightSave { bossId: string; bossHp: number; playerClock: number; bossClock: number; skillClock?: number }
export interface BossRecord { id: string; name: string; level: number | null; hp: number | null; attack_min: number | null; attack_max: number | null; defense: number | null; exp: number | null; yang: number | null; source: { url: string; page_id: number | null }; }
export interface MobDropEntry { itemVnum: number; itemName: string | null; quantity: number; chanceRaw: number; extraRaw: number[]; }
export interface MobDropGroup { type: 'drop' | 'kill'; killDrop: number | null; entries: MobDropEntry[]; }
export interface MobCombatTarget { id: number; name: string; level: number | null; hp: number; damageMin: number; damageMax: number; defense: number; exp: number; goldMin: number; goldMax: number; battleType?: string; resistances?: Record<string, number | null>; drops?: MobDropGroup[]; }
export interface CombatState { enemyHp: number; playerClock: number; enemyClock: number; skillClock: number; respawn: number; mpRegenClock?: number }
export interface CharacterSave {
  id: string; name: string; classId: 'warrior' | 'sura' | 'shaman' | 'ninja'; specializationId: string;
  level: number; exp: number; skillPoints: number; skillLevel: number; skillMastery: 'basic' | 'master' | 'grand-master' | 'perfect'; skillBookSuccesses: number; skillStoneSuccesses: number; skillNextBookAt: number; createdAt: string; updatedAt: string;
  hp: number; maxHp: number; mp: number; maxMp: number; status: CharacterStatus; statusPoints: number; attack: number; defense: number; magicAttack: number; magicDefense: number; yang: number; kills: number;
  lastSimulatedAt: number; totalOfflineSeconds: number; battleLog: BattleEvent[];
  inventory: InventoryEntry[]; equipment?: EquipmentSave; expedition: ExpeditionSave | null; autoCombat: boolean; combatState: CombatState;
  bossCooldowns?: Record<string, number>; activeBossFight?: BossFightSave | null; targetMob?: MobCombatTarget | null;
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
  }
}
export const db = new GameDatabase();
