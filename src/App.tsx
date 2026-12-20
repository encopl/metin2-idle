import { useEffect, useMemo, useRef, useState } from 'react';
import { classes } from './game/classes';
import { formatBossDropChance } from './game/bossDropChance';
import { expiryForEquip, isEquippedItemExpired } from './game/timedCostumes';
import { canClassUseItem, canEquipItemData, equipmentSlotForItem, hasTimedEquipmentDuration, compareItemBonuses, formatBlockedClasses, isAvailableItemData, isStackableItem } from './game/itemRules';
import { deleteCharacter, exportSave, flushCharacterWrites, getCharacter, importSave, listCharacters, MAX_CHARACTERS, saveCharacter, setActiveCharacterId, updateCharacter } from './database/save';
import type { BossRecord, CharacterSave, EquipmentSlot, EquippedItem, InventoryEntry, MobCombatTarget } from './database/db';
import { bossCooldownLeft, isBossCombatDataValid, isBossNameUsable, bossElementResistance, bossRaceDamageBonus, canFightBoss, enrichBossesFromWiki, enrichBossesWithDropTables, enrichBossesWithProto, equipmentBossBonusSummary, formatCooldown, retreatFromBossFight, simulateBossFight, startBossFight } from './engine/bosses';
import { prepareHpForFight, createHuntGroup, HUNT_GROUP_MAX_KINDS, HUNT_GROUP_SIZE, huntGroupSlots, characterBonuses, grantExp, addYangReward, clampVitalsToEquipment, equipmentBonuses, equipmentApplyResistance, metin2CombatChance, classifyMobRaceFlags, hydrateMobCombatTarget, mobElementResistance, mobRaceDamageBonus, mobWeaponResistance, mobDropChancePercent, rankHuntTargets, expNeededFor, formatDuration, elapsedSimulationSeconds, simulate, startExpedition as createExpedition, expeditionRewards, openPetChest, EXPEDITION_DIFFICULTIES, EXPEDITION_KINDS } from './engine/idle';
import { specializationBonuses } from './game/specializationRules';
import { skillForSpecialization, skillsForSpecialization, skillProgressFor } from './game/classSkills';
import { masteryFromBookSuccesses, masteryFromSpiritStoneSuccesses, SKILL_BOOK_SUCCESS_CHANCE, SKILL_BOOK_VNUM, SKILL_BOOKS_TO_GRAND_MASTER, SPIRIT_STONE_SUCCESS_CHANCE, SPIRIT_STONE_VNUM, SPIRIT_STONES_TO_PERFECT, skillItemCooldownMs, BASIC_SKILL_POINT_CAP } from './game/skillProgression';
import { initialStatus, type StatusKey, STATUS_LIMIT } from './game/status';
import { companionForId, COMPANIONS, effectiveCompanionId, PET_CHEST_TOTAL_DROP_CHANCE } from './game/companions';
import { hasRefinePath, refineStep, resolveRefineRecipe } from './game/refinement';
import { buyShopItem, HP_POTIONS, isSellableEntry, MP_POTIONS, sellItems, shopBuyPrice, shopSellPrice, type SellRequest } from './game/shop';
import { bossHpThresholdQuestion, DEFAULT_HP_POTION_THRESHOLD, hpPotionStock, hpPotionThreshold, MAX_HP_POTION_THRESHOLD, mpPotionCount, shouldAskForBossHpThreshold } from './game/potions';
import { removeFromLootSession } from './game/lootSession';
import { expRewardText, isAtLevelCap, MAX_CHARACTER_LEVEL } from './game/expCurve';
import { bossYangReward, ENDGAME_BOSS_YANG_MULTIPLIER, isEndgameRewardBoss } from './game/bossRewards';
import { energyExtractionFor, evolutionOptionsFor, evolveInventoryItem, extractEnergyShards, EVOLUTION_RECIPES } from './game/itemEvolution';
import { CombatLocationsPanel, HuntGroupStrip } from './CombatLocationsPanel';
import type { LocationMission, WikiMapRecord } from './game/combatLocations';
import { LootSummaryPanel } from './LootSummaryPanel';
import { attemptImportedRefinement, consumeRefineMaterials, copyRefinementMetadata, findRefineRecipe, hasUniqueInventoryIds, isVerifiedRefineRecipeSource, loadRefineRecipes, type RefineRecipe } from './game/refineRecipes';
import { attemptScrollRefinement, refineScrollKindFromProto } from './game/refineScrollUsage';
import { resolveRefineScrollRule } from './game/refineScrolls';
import { addInventoryItem, addInventoryUnitSafely } from './game/inventory';
import { biologistCooldownLeft, emptyBiologistSave, turnInBiologistItem } from './game/biologist';
import { dragonSoulBonusValue, DRAGON_SOUL_FRAGMENT_VNUM, DRAGON_SOUL_FRAGMENTS_PER_COR, DRAGON_SOUL_TYPES, emptyAlchemySave, equipDragonSoul, openRawCor, openBossCor, BOSS_COR_DRACONIS_NAME, RAW_COR_DRACONIS_VNUM, normalizeAlchemySave, unequipDragonSoul } from './game/alchemy';
import { BIOLOGIST_TASKS } from './game/biologistTasks';
import { BIOLOGIST_ITEM_SOURCES } from './game/questItemDrops';
import { abandonHuntContract as abandonHuntContractSave, acceptHuntContract as acceptHuntContractSave, buildHuntContracts, type HuntContract } from './game/huntQuests';
import { CAMPAIGN_CHAPTERS, currentCampaignChapter, emptyCampaignSave } from './game/campaign';
import { findNpcQuestGiver, npcDestinationFor } from './game/npcInteractions';
import { APP_VERSION } from './game/branding';
import { isBossRankMob, unlocksBetween, type GuidanceMob, type GuidanceTab } from './game/playerGuidance';
import { PlayerGuidancePanel } from './PlayerGuidancePanel';
import { CharacterStatsPanel } from './CharacterStatsPanel';
import { SkillsPanel } from './SkillsPanel';
import { AlchemyWheel } from './AlchemyWheel';
import { WeaponSkinAura, WeaponSkinLook } from './WeaponSkinLook';
import { SkillIcon } from './SkillIcon';
import { ArtPic, ItemPic } from './GameArt';
import { artUrl } from './game/iconPack';
import { splitAlchemyInventory, bulkSellRequests, INVENTORY_PAGE_SIZE, loadLockedIds, loadSortMode, pageCount, pageLabel, pageSlice, PAPERDOLL_LAYOUT, saveLockedIds, saveSortMode, sortInventoryForView, toggleId, type InventorySort } from './game/inventoryView';
import { BottomNav, Fold, InnerTabs, MoreButton, StatusBar, SubTabs } from './AppNavigation';
import { badgeCounts, bossFitsLevel, buildDashboardAlerts, defaultViewFor, LIST_STEP, QUEST_TABS, questTabBadges as buildQuestTabBadges, tabForView, VIEW_FOR_GUIDANCE_TAB, VIEW_FOR_NPC_DESTINATION, type MainTab, type QuestTab, type View } from './game/uiNavigation';
import { ItemIcon } from './ItemIcon';
import type { ItemArtKind } from './game/itemArt';
import { socketApplies, socketSoulStone, type SocketTarget } from './game/soulStones';
import { SoulStonePanel } from './SoulStonePanel';
import { IconPackPanel } from './IconPackPanel';
import { acceptStoryQuest as acceptStoryQuestSave, chooseStoryDecision, currentStoryQuest, emptyStoryQuestSave, endingForDecision, STORY_CHAPTERS, STORY_DECISIONS, STORY_EPILOGUE, STORY_QUESTS, STORY_SAGAS } from './game/storyQuests';
import { acceptSideQuest as acceptSideQuestSave, currentSideQuest, emptySideQuestSave, SIDE_QUESTS } from './game/sideQuests';
import { ACHIEVEMENTS, achievementProgress, achievementWeaponChoices, claimAchievementReward as claimAchievementRewardSave, claimAllAchievementRewards as claimAllAchievementRewardsSave, syncedAchievementSave } from './game/achievements';
import { dragonSoulAdditionalAppliesForStone } from './game/dragonSoulApplies';
import { dragonSoulRefineAvailable, sameDragonSoulClass, sameDragonSoulStep, dragonSoulStoneForVnum, refineDragonSoulGrade, refineDragonSoulStep, refineDragonSoulStrength, canRefineDragonSoulStrength, DRAGON_SOUL_GRADE_REFINE_RULES, DRAGON_SOUL_STEP_REFINE_RULES, DRAGON_SOUL_STRENGTH_MATERIALS } from './game/dragonSoulAlchemy';
import { isWeaponSkinUnlocked, weaponSkinForId, WEAPON_SKINS } from './game/weaponSkins';
import { openDemonTowerReaperChest, DEMON_TOWER_REAPER_CHEST_VNUM } from './game/demonTower';
import DemonTowerPanel from './DemonTowerPanel';
import { effectiveRefineLevel, itemDisplayName } from './game/itemRules';
import { buildCombatLocations } from './game/combatLocations';
import { activityBlocker, characterActivity } from './game/activity';
import { buildDiscoveryCollection, collectionProgress, defeatsOf, DISCOVERY_CATEGORIES, isMobDiscovered, recordNpcVisit, type DiscoveryCategory } from './game/discovery';
import { buildExplorerGoals, claimableExplorerGoals, claimExplorerGoal, nextExplorerGoals } from './game/explorerGoals';
import { isTitleUnlocked, titleForId, titleRequirement, TITLE_CATEGORIES, TITLES } from './game/titles';
import { bestiaryKindOf, filterBestiary, BESTIARY_KINDS, BESTIARY_LEVEL_BANDS, BESTIARY_STATUSES, type BestiaryFilters } from './game/bestiary';

type ProtoItem = { id:number; name:string|null; type:string; subtype:string; sockets?:number|null; shopBuy?:number|null; shopSell?:number|null; antiFlag?:string; wear?:string; size:number|null; refine:number|null; refineSet:number|null; values:(number|string|null)[]; applies:{type:string;value:number|string|null}[]; limits:{type:string;value:number|string|null}[] };
type ProtoDropEntry = { itemVnum:number; itemName:string|null; quantity:number; chanceRaw:number; extraRaw:number[]; stackable?:boolean };
type ProtoDropGroup = { type:'drop'|'kill'|'limit'; killDrop:number|null; levelLimit?:number; entries:ProtoDropEntry[] };
type ProtoMob = { id:number; name:string|null; rank:string; type:string; aiFlags?:string|null; battleType:string; level:number|null; hp:number|null; damageMin:number|null; damageMax:number|null; defense:number|null; exp:number|null; goldMin:number|null; goldMax:number|null; regenCycle:number|null; regenPercent:number|null; dropItem:number|null; resistances:Record<string,number|null>; enchant?:{curse:number;slow:number;poison:number;stun:number;critical:number;penetrate:number}; raceFlags?:string|null; drops?:ProtoDropGroup[] };
type WikiRecord = { id:string; name:string; source_url?:string; normalized?:Record<string, unknown> };
const equipmentSlots: { id: EquipmentSlot; label: string; wear: string }[] = [
  { id: 'weapon', label: 'Broń', wear: 'WEAR_WEAPON' }, { id: 'body', label: 'Zbroja', wear: 'WEAR_BODY' },
  { id: 'head', label: 'Hełm', wear: 'WEAR_HEAD' }, { id: 'shield', label: 'Tarcza', wear: 'WEAR_SHIELD' },
  { id: 'bracelet', label: 'Bransoleta', wear: 'WEAR_WRIST' }, { id: 'boots', label: 'Buty', wear: 'WEAR_FOOTS' },
  { id: 'necklace', label: 'Naszyjnik', wear: 'WEAR_NECK' }, { id: 'earrings', label: 'Kolczyki', wear: 'WEAR_EAR' },
  { id: 'belt', label: 'Pas', wear: 'WEAR_BELT' },
  { id: 'costumeBody', label: 'Kostium', wear: 'COSTUME_BODY' },
  { id: 'costumeHair', label: 'Fryzura', wear: 'COSTUME_HAIR' }
];
const slotForItem = (item: ProtoItem): EquipmentSlot | null => equipmentSlotForItem(item);
/** Ikony dziennika walki: oryginalne ikony przedmiotów Metin2. */
const LOG_ICON: Partial<Record<string, number>> = { reward: 1, loot: 30300, level: 25040, heal: 27001, critical: 470, damage: 10, hit: 10 };
/** Tekst dziennika bez emoji (ikony zastępuje oryginalna grafika obok wpisu). */
const plainLogText = (text: string) => text.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '').replace(/\s{2,}/g, ' ').trim();
const fmt = (n: number) => Math.floor(n).toLocaleString('pl-PL');
const SLOT_ART: Record<EquipmentSlot, ItemArtKind> = { weapon: 'sword', body: 'armor', head: 'helmet', shield: 'shield', bracelet: 'bracelet', boots: 'boots', necklace: 'necklace', earrings: 'earrings', belt: 'belt', costumeBody: 'costume', costumeHair: 'hair' };
const applyLabel = (type: string) => ({
  APPLY_ATTBONUS_UNDEAD: 'Silny przeciwko Nieumarłym',
  APPLY_ATTBONUS_DEVIL: 'Silny przeciwko Diabłom',
  APPLY_ATTBONUS_ANIMAL: 'Silny przeciwko Zwierzętom',
  APPLY_ATTBONUS_ORC: 'Silny przeciwko Orkom',
  APPLY_ATTBONUS_MILGYO: 'Silny przeciwko Mistykom',
  APPLY_ATTBONUS_INSECT: 'Silny przeciwko Insektom',
  APPLY_ATTBONUS_DESERT: 'Silny przeciwko Potworom Pustyni',
  APPLY_ATTBONUS_HUMAN: 'Silny przeciwko Ludziom',
  APPLY_ATTBONUS_MONSTER: 'Silny przeciwko Potworom',
  APPLY_RESIST_FIRE: 'Odporność na Ogień',
  APPLY_RESIST_WIND: 'Odporność na Wiatr',
  APPLY_RESIST_ELEC: 'Odporność na Błyskawice'
} as Record<string, string>)[type] ?? type.replace('APPLY_', '').replaceAll('_', ' ');

export default function App() {
  const [character, setCharacter] = useState<CharacterSave | null>(null);
  // Stage 12: 6 głównych zakładek + widoki podrzędne (src/game/uiNavigation.ts).
  const [view, setView] = useState<View>('pulpit');
  const [lastViews, setLastViews] = useState<Partial<Record<MainTab, View>>>({});
  const mainTab = tabForView(view);
  function openView(next: View) {
    setView(next);
    setLastViews(prev => ({ ...prev, [tabForView(next)]: next }));
    setCatalogQuery('');
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') window.scrollTo({ top: 0 });
  }
  function selectTab(next: MainTab) {
    openView(next === mainTab ? defaultViewFor(next) : lastViews[next] ?? defaultViewFor(next));
  }
  const [name, setName] = useState('');
  const [classId, setClassId] = useState<(typeof classes)[number]['id']>('warrior');
  const [specId, setSpecId] = useState('body');
  const [online, setOnline] = useState(navigator.onLine);
  const [message, setMessage] = useState('');
  const [lootSummaryOpen, setLootSummaryOpen] = useState(false);
  // Stage 17: do 4 postaci — lista do przełączania i tryb tworzenia kolejnej postaci.
  const [creatingCharacter, setCreatingCharacter] = useState(false);
  const [roster, setRoster] = useState<CharacterSave[]>([]);
  useEffect(() => { if (view === 'ustawienia' || creatingCharacter) void listCharacters().then(setRoster); }, [view, creatingCharacter, character?.id]);
  // Stage 15: zakładki wewnętrzne i limity długich list (tylko widok, bez wpływu na grę i zapis).
  const [questTab, setQuestTab] = useState<QuestTab>('saga');
  const [achievementCategory, setAchievementCategory] = useState<'Walka' | 'Postęp' | 'Odkrywanie' | 'Łowca'>('Walka');
  const [bossScope, setBossScope] = useState<'level' | 'all'>('level');
  // Stage 18: Kolekcja Odkrywcy, Bestiariusz 2.0 i tytuły (stan widoku; zapis tylko przez updateCharacter).
  const [collectionCategory, setCollectionCategory] = useState<DiscoveryCategory>('maps');
  const [bestiaryFilters, setBestiaryFilters] = useState<BestiaryFilters>({ kind: 'all', mapId: '', level: 'all', status: 'all' });
  const [listLimits, setListLimits] = useState<Record<string, number>>({});
  const limitOf = (key: string, step = LIST_STEP) => listLimits[key] ?? step;
  const moreOf = (key: string, total: number, step = LIST_STEP) => <MoreButton shown={Math.min(total, limitOf(key, step))} total={total} step={step} onMore={() => setListLimits(prev => ({ ...prev, [key]: (prev[key] ?? step) + step }))} />;
  // Stage 13: plecak — strona, tryb (przeglądanie / zaznaczanie / blokowanie), sortowanie i blokady (ustawienia urządzenia).
  const [invPage, setInvPage] = useState(0);
  const [invMode, setInvMode] = useState<'view' | 'select' | 'lock'>('view');
  const [invSelected, setInvSelected] = useState<Set<string>>(() => new Set());
  const [invSort, setInvSort] = useState<InventorySort>(() => loadSortMode());
  const [lockedIds, setLockedIds] = useState<Set<string>>(() => new Set());
  useEffect(() => { if (character?.id) setLockedIds(loadLockedIds(character.id)); }, [character?.id]);
  const [dataCounts, setDataCounts] = useState<Record<string, number>>({});
  const [wikiCatalog, setWikiCatalog] = useState<Record<string, WikiRecord[]>>({});
  const [wikiManifest, setWikiManifest] = useState<{ imported_at?: string; counts?: Record<string, number> }>({});
  const [selectedNpcId, setSelectedNpcId] = useState<string | null>(null);
  const [bosses, setBosses] = useState<BossRecord[]>([]);
  const [protoItems, setProtoItems] = useState<ProtoItem[]>([]);
  const [protoMobs, setProtoMobs] = useState<ProtoMob[]>([]);
  const metinIds = useMemo(() => new Set(protoMobs.filter(mob => mob.type === 'STONE').map(mob => mob.id)), [protoMobs]);
  const isMetinId = (id: number) => metinIds.has(id);
  const [refineRecipes, setRefineRecipes] = useState<RefineRecipe[]>([]);
  const [refineRecipeRejected, setRefineRecipeRejected] = useState(0);
  const [catalogQuery, setCatalogQuery] = useState('');
  const [equipableOnly, setEquipableOnly] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [expeditionName, setExpeditionName] = useState('Wyprawa treningowa');
  const [expeditionDuration, setExpeditionDuration] = useState(3600);
  const [expeditionKind, setExpeditionKind] = useState<keyof typeof EXPEDITION_KINDS>('training');
  const [expeditionDifficulty, setExpeditionDifficulty] = useState<keyof typeof EXPEDITION_DIFFICULTIES>('normal');
  const selectedClass = classes.find(c => c.id === classId)!;
  useEffect(() => {
    fetch('./data/refine_recipes.json').then(response => response.ok ? response.json() : null).then(data => {
      if (!isVerifiedRefineRecipeSource(data)) {
        setRefineRecipes([]);
        setRefineRecipeRejected(0);
        return;
      }
      const loaded = loadRefineRecipes(data);
      setRefineRecipes(loaded.recipes);
      setRefineRecipeRejected(loaded.rejected.length);
    }).catch(() => { setRefineRecipes([]); setRefineRecipeRejected(0); });
  }, []);
  useEffect(() => {
    if (!protoMobs.length || !bosses.length) return;
    const enriched = enrichBossesWithProto(bosses, protoMobs);
    if (enriched.some((boss, index) => boss !== bosses[index])) setBosses(enriched);
  }, [protoMobs, bosses]);
  useEffect(() => {
    const savedTarget = character?.targetMob;
    if (!savedTarget || !protoMobs.length) return;
    const source = protoMobs.find(mob => mob.id === savedTarget.id);
    if (!source) return;
    const hydratedTarget = hydrateMobCombatTarget(savedTarget, source);
    if (JSON.stringify(savedTarget) === JSON.stringify(hydratedTarget)) return;
    void updateCharacter(current => {
      const target = current.targetMob;
      if (!target || target.id !== source.id) return current;
      const hydrated = hydrateMobCombatTarget(target, source);
      if (JSON.stringify(target) === JSON.stringify(hydrated)) return current;
      const regenChanged = target.regenCycle !== hydrated.regenCycle || target.regenPercent !== hydrated.regenPercent;
      return {
        ...current,
        targetMob: hydrated,
        combatState: {
          ...current.combatState,
          enemyHp: Math.min(current.combatState.enemyHp, hydrated.hp),
          enemyRegenClock: regenChanged ? 0 : current.combatState.enemyRegenClock
        }
      };
    }).then(next => { if (next) setCharacter(next); });
  }, [character?.targetMob?.id, character?.targetMob?.regenCycle, character?.targetMob?.regenPercent, protoMobs]);
  useEffect(() => {
    const weapon = character?.equipment?.weapon;
    if (!character || !weapon || weapon.weaponType || !protoItems.length) return;
    const sourceWeapon = protoItems.find(item => item.id === weapon.vnum);
    if (!sourceWeapon?.subtype) return;
    void updateCharacter(current => {
      const currentWeapon = current.equipment?.weapon;
      if (!currentWeapon || currentWeapon.weaponType) return current;
      return { ...current, equipment: { ...(current.equipment ?? {}), weapon: { ...currentWeapon, weaponType: sourceWeapon.subtype } } };
    }).then(next => { if (next) setCharacter(next); });
  }, [character, protoItems]);
  useEffect(() => {
    Promise.all([getCharacter(), fetch('./data/bosses.json').then(r => r.ok ? r.json() : []).catch(() => []), fetch('./data/wiki/monsters.json').then(r => r.ok ? r.json() : []).catch(() => []), fetch('./data/drop_tables.json').then(r => r.ok ? r.json() : null).catch(() => null), fetch('./data/drop_level_limits.json').then(r => r.ok ? r.json() : null).catch(() => null), fetch('./data/proto_mobs.json').then(r => r.ok ? r.json() : null).catch(() => null), fetch('./data/proto_items.json').then(r => r.ok ? r.json() : null).catch(() => null)]).then(async ([saved, bossRows, wikiMonsterRows, dropData, levelLimitsData, protoMobData, protoItemData]) => {
      const protoItemRows = Array.isArray(protoItemData?.records) ? protoItemData.records.filter(isAvailableItemData) : [];
      setProtoItems(protoItemRows);
      const wikiEnrichedBosses = enrichBossesFromWiki(Array.isArray(bossRows) ? bossRows : [], Array.isArray(wikiMonsterRows) ? wikiMonsterRows : []);
      const enrichedBosses = enrichBossesWithProto(wikiEnrichedBosses, Array.isArray(protoMobData?.records) ? protoMobData.records : []);
      const bossLevelLimits = new Map<number, number>((Array.isArray(levelLimitsData?.records) ? levelLimitsData.records : []).map((row: {mobId:number;levelLimit:number}) => [row.mobId, row.levelLimit]));
      const bossDropRows = (Array.isArray(dropData?.records) ? dropData.records : []).map((group: {mobId:number;type:string;entries?:ProtoDropEntry[]}) => ({ ...group, levelLimit: group.type === 'limit' ? bossLevelLimits.get(group.mobId) : undefined, entries: (group.entries ?? []).map((entry: ProtoDropEntry) => { const protoItem = protoItemRows.find((item: ProtoItem) => item.id === entry.itemVnum); return { ...entry, stackable: protoItem ? isStackableItem(protoItem.antiFlag, protoItem.type, protoItem.wear) : false }; }) }));
      const bossesWithDrops = enrichBossesWithDropTables(enrichedBosses, bossDropRows);
      setBosses(bossesWithDrops);
      const protoMobRows = Array.isArray(protoMobData?.records) ? protoMobData.records : [];
      const dropIndex = new Map<number, ProtoDropGroup[]>();
      for (const group of (Array.isArray(dropData?.records) ? dropData.records : [])) {
        const list = dropIndex.get(group.mobId) ?? [];
        list.push({
          type: group.type,
          killDrop: group.killDrop ?? null,
          levelLimit: group.type === 'limit' ? bossLevelLimits.get(group.mobId) : undefined,
          entries: (group.entries ?? []).filter((entry: ProtoDropEntry) => isAvailableItemData({ id: entry.itemVnum, name: entry.itemName })).map((entry: ProtoDropEntry) => {
            const protoItem = protoItemRows.find((item: ProtoItem) => item.id === entry.itemVnum);
            return { ...entry, stackable: protoItem ? isStackableItem(protoItem.antiFlag, protoItem.type, protoItem.wear) : false };
          })
        });
        dropIndex.set(group.mobId, list);
      }
      setProtoMobs(protoMobRows.map((mob: ProtoMob) => ({ ...mob, drops: dropIndex.get(mob.id) ?? [] })));
      if (!saved) return;
      const recoveryTime = Date.now();
      const elapsed = elapsedSimulationSeconds(saved.lastSimulatedAt || recoveryTime, recoveryTime);
      const recovered = await updateCharacter(current => {
        const currentElapsed = elapsedSimulationSeconds(current.lastSimulatedAt || recoveryTime, recoveryTime);
        const sourceTarget = current.targetMob ? protoMobRows.find((mob: { id: number }) => mob.id === current.targetMob?.id) : undefined;
        const hydrateSaved = (target: MobCombatTarget) => { const source = protoMobRows.find((mob: { id: number }) => mob.id === target.id); return source ? hydrateMobCombatTarget(target, { ...source, drops: dropIndex.get(source.id) ?? [] }) : target; };
        const withTarget = sourceTarget && current.targetMob
          ? { ...current, targetMob: hydrateMobCombatTarget(current.targetMob, { ...sourceTarget, drops: dropIndex.get(sourceTarget.id) ?? [] }) }
          : current;
        // Stage 14: cele grupy też dostają aktualne statystyki i tabele dropu.
        const normalized = withTarget.huntGroup ? { ...withTarget, huntGroup: { ...withTarget.huntGroup, targets: withTarget.huntGroup.targets.map(hydrateSaved) } } : withTarget;
        const trained = simulate(normalized, currentElapsed, recoveryTime);
        const activeBoss = bossesWithDrops.find((b: BossRecord) => b.id === trained.activeBossFight?.bossId);
        return simulateBossFight(trained, activeBoss, currentElapsed, recoveryTime);
      });
      if (recovered) setCharacter(recovered);
      if (elapsed > 10) setMessage(`Witaj ponownie! Rozliczono ${formatDuration(elapsed)} postępu offline.`);
      if (elapsed > 10 && recovered?.lootSession?.items.length) setLootSummaryOpen(true);
    }).catch(() => setMessage('Nie udało się odczytać lokalnego zapisu lub danych bossów.'));
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    const files = ['items','weapons','armors','monsters','maps','quests','skills','npcs','drop_tables','drop_level_limits','bosses','proto_items','proto_mobs'];
    Promise.all(files.map(async file => { try { const r = await fetch(`./data/${file}.json`); const j = await r.json(); return [file, Array.isArray(j) ? j.length : Array.isArray(j.records) ? j.records.length : 0] as const; } catch { return [file, 0] as const; } })).then(rows => setDataCounts(Object.fromEntries(rows)));
    fetch('./data/wiki/manifest.json').then(r => r.ok ? r.json() : {}).then((manifest: { imported_at?: string; counts?: Record<string, number> }) => {
      setWikiManifest(manifest);
      if (manifest.counts) setDataCounts(prev => ({ ...prev, ...Object.fromEntries(Object.entries(manifest.counts ?? {}).map(([kind, count]) => ['wiki_' + kind, count])) }));
    }).catch(() => setWikiManifest({}));
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  useEffect(() => { setSpecId(selectedClass.specs[0].id); }, [classId]);
  useEffect(() => {
    // Stage 12: komunikat znika sam po 7 s (nadal można go zamknąć ręcznie).
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(''), 7000);
    return () => window.clearTimeout(timer);
  }, [message]);
  useEffect(() => {
    const kinds = view === 'questy' ? ['quests','npcs'] : view === 'swiat' ? ['maps','skills'] : view === 'polowanie' ? ['maps'] : view === 'mieszkancy' ? ['npcs'] : view === 'przedmioty' ? ['items','weapons','armors'] : view === 'bestiariusz' ? ['monsters','maps'] : view === 'kolekcja' || view === 'osiagniecia' ? ['maps','npcs'] : view === 'pulpit' ? ['maps','npcs'] : [];
    const missing = kinds.filter(kind => !wikiCatalog[kind]);
    if (!missing.length) return;
    Promise.all(missing.map(async kind => {
      try { const response = await fetch('./data/wiki/' + kind + '.json'); return [kind, response.ok ? await response.json() : []] as const; }
      catch { return [kind, []] as const; }
    })).then(rows => setWikiCatalog(prev => ({ ...prev, ...Object.fromEntries(rows) })));
  }, [view, wikiCatalog]);
  useEffect(() => {
    const flushPendingWrites = () => { void flushCharacterWrites(); };
    document.addEventListener('visibilitychange', flushPendingWrites);
    window.addEventListener('pagehide', flushPendingWrites);
    return () => {
      document.removeEventListener('visibilitychange', flushPendingWrites);
      window.removeEventListener('pagehide', flushPendingWrites);
      flushPendingWrites();
    };
  }, []);
  useEffect(() => {
    if (!character) return;
    let active = true;
    const timer = window.setInterval(() => {
      const nowMs = Date.now();
      setNow(nowMs);
      let bossFightEnded = false;
      void updateCharacter(current => {
        // Use the persisted simulation watermark rather than assuming every interval fires exactly once per second.
        const elapsed = elapsedSimulationSeconds(current.lastSimulatedAt || nowMs, nowMs);
        // Do not replay up to eight hours of normal simulation while boss data is still loading
        // (or invalid). Preserve the watermark so the pending boss interval is processed once
        // authoritative boss data becomes available.
        if (current.activeBossFight) {
          const activeBoss = bosses.find(b => b.id === current.activeBossFight?.bossId);
          if (!activeBoss || !isBossCombatDataValid(activeBoss)) return current;
          const afterBoss = simulateBossFight(current, activeBoss, elapsed, nowMs);
          if (!afterBoss.activeBossFight && afterBoss.lootSession?.items.length) bossFightEnded = true;
          return afterBoss;
        }
        const trained = simulate(current, elapsed, nowMs);
        return simulateBossFight(trained, undefined, elapsed, nowMs);
      }).then(next => {
        if (active && next) setCharacter(next);
        if (active && bossFightEnded) setLootSummaryOpen(true);
      }).catch(() => {
        if (active) setMessage('Nie udało się zapisać postępu walki.');
      });
    }, 1000);
    return () => { active = false; window.clearInterval(timer); };
  }, [!!character, bosses]);
  /**
   * Przełączenie postaci. Decyzja właściciela (20.12.2026): wszystkie postacie robią postęp w tym samym czasie — wracająca
   * postać rozlicza czas nieobecności tak jak po zamknięciu gry (walka, wyprawy, walka z bossem; limit offline 8 h).
   */
  async function switchCharacter(id: string) {
    if (character?.id === id) return;
    await flushCharacterWrites();
    setActiveCharacterId(id);
    const switchedAt = Date.now();
    let elapsed = 0;
    const next = await updateCharacter(current => {
      elapsed = elapsedSimulationSeconds(current.lastSimulatedAt || switchedAt, switchedAt);
      const trained = simulate(current, elapsed, switchedAt);
      return simulateBossFight(trained, bosses.find(b => b.id === trained.activeBossFight?.bossId), elapsed, switchedAt);
    });
    if (!next) return;
    setCharacter(next); setCreatingCharacter(false); setView('pulpit');
    setMessage(elapsed > 10 ? `Grasz postacią ${next.name}. Rozliczono ${formatDuration(elapsed)} postępu pod Twoją nieobecność.` : `Grasz postacią ${next.name}.`);
    if (elapsed > 10 && next.lootSession?.items.length) setLootSummaryOpen(true);
    if (typeof window.scrollTo === 'function') window.scrollTo({ top: 0 });
  }
  /** Usunięcie postaci po potwierdzeniu; po usunięciu aktywnej gra przechodzi na inną albo do tworzenia postaci. */
  async function removeCharacter(target: CharacterSave) {
    if (typeof window.confirm === 'function' && !window.confirm(`Usunąć postać ${target.name} (poz. ${target.level})? Postać, jej ekwipunek i postęp zostaną skasowane z tego urządzenia. Tej operacji nie można cofnąć.`)) return;
    await flushCharacterWrites();
    await deleteCharacter(target.id);
    const remaining = await listCharacters();
    setRoster(remaining);
    setMessage(`Usunięto postać ${target.name}.`);
    if (character?.id !== target.id) return;
    const fallback = remaining[0];
    if (fallback) { await switchCharacter(fallback.id); return; }
    setCharacter(null); setCreatingCharacter(false); setView('pulpit');
  }
  async function createCharacter() {
    if (!name.trim()) { setMessage('Wpisz nazwę postaci.'); return; }
    if ((await listCharacters()).length >= MAX_CHARACTERS) { setMessage(`Możesz mieć najwyżej ${MAX_CHARACTERS} postacie.`); return; }
    const nowMs = Date.now();
    const startingStatus = initialStatus(classId);
    const next: CharacterSave = { id: crypto.randomUUID(), name: name.trim(), classId, specializationId: specId, level: 1, exp: 0, skillPoints: 0, skillLevel: 0, skillMastery: 'basic', skillBookSuccesses: 0, skillStoneSuccesses: 0, skillNextBookAt: 0, skillProgress: {}, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), hp: 100 + specializationBonuses({ specializationId: specId }).maxHp + startingStatus.vit * 40, maxHp: 100, mp: 105 + startingStatus.int * 20, maxMp: 105, status: startingStatus, statusPoints: 0, attack: 12, defense: 3, magicAttack: 2, magicDefense: 1, yang: 0, kills: 0, lastSimulatedAt: nowMs, totalOfflineSeconds: 0, battleLog: [{ at: new Date().toISOString(), text: 'Wyruszasz na trening. To autorski obszar testowy, nie lokacja z Wiki.', kind: 'info' }], huntQuests: { active: null, completedIds: [] }, campaign: emptyCampaignSave(), storyQuests: emptyStoryQuestSave(), alchemy: emptyAlchemySave(nowMs), inventory: [{ id: 'starter-weapon', name: classId === 'ninja' ? 'Sztylet+0' : classId === 'shaman' ? 'Wachlarz+0' : 'Miecz+0', quantity: 1, source: 'server-proto', vnum: classId === 'ninja' ? 1000 : classId === 'shaman' ? 7000 : 10 }], equipment: {}, expedition: null, autoCombat: true, bossCooldowns: {}, activeBossFight: null, targetMob: null, combatState: { enemyHp: 47, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 } };
    await saveCharacter(next); setActiveCharacterId(next.id); setCreatingCharacter(false); setName(''); setCharacter(next); setMessage('Postać utworzona. Auto Combat jest aktywny!');
    setView('pulpit'); if (typeof window.scrollTo === 'function') window.scrollTo({ top: 0 });
  }
  async function handleImport(file?: File) {
    if (!file) return;
    try { await importSave(file); const next = await updateCharacter(current => ({ ...current, lastSimulatedAt: Date.now() })); if (next) setCharacter(next); setMessage('Zapis został zaimportowany.'); }
    catch (e) { setMessage(e instanceof Error ? e.message : 'Błąd importu zapisu.'); }
  }
  const soulStoneProtoById = useMemo(() => new Map(protoItems.map(proto => [proto.id, proto])), [protoItems]);
  const guidanceMobs = useMemo(() => new Map<number, GuidanceMob>(protoMobs.map(mob => [mob.id, mob])), [protoMobs]);
  const lastLevelRef = useRef<number | null>(null);
  const bossThresholdAskedRef = useRef(false);
  useEffect(() => {
    // Powiadomienie o nowych możliwościach po awansie (bez popupu: zwykły komunikat u dołu ekranu).
    const level = character?.level ?? null;
    const previous = lastLevelRef.current;
    lastLevelRef.current = level;
    if (level === null || previous === null || level <= previous) return;
    const unlocked = unlocksBetween(previous, level);
    if (unlocked.length) setMessage(`Poziom ${level}! Nowe możliwości: ${unlocked.map(unlock => unlock.name).join(', ')}. Szczegóły w karcie „Co dalej?”.`);
  }, [character?.level]);
  function huntFromGuidance(mobId: number) {
    const mob = protoMobs.find(row => row.id === mobId);
    if (!mob) { setMessage('Nie znaleziono danych tego potwora.'); return; }
    if (isBossRankMob(mob)) { openView('bossowie'); return; }
    void chooseHuntTarget(mob);
  }
  async function chooseHuntTarget(mob: ProtoMob) {
    if (mob.type !== 'MONSTER' && mob.type !== 'STONE') { setMessage('Można wybrać wyłącznie potwora lub kamień Metin.'); return; }
    const busy = character ? activityBlocker(character, 'hunt', isMetinId) : null;
    if (busy) { setMessage(busy); return; }
    if (!character || mob.hp === null || mob.damageMin === null || mob.damageMax === null || mob.defense === null || mob.exp === null || mob.goldMin === null || mob.goldMax === null) { setMessage('Ten potwór nie ma kompletnych statystyk walki w źródłowym prototypie.'); return; }
    const target = hydrateMobCombatTarget({ id: mob.id, name: mob.name ?? `Potwór ${mob.id}`, level: mob.level, hp: mob.hp, damageMin: mob.damageMin, damageMax: mob.damageMax, defense: mob.defense, exp: mob.exp, goldMin: mob.goldMin, goldMax: mob.goldMax }, mob);
    const next = await updateCharacter(current => ({ ...current, targetMob: target, huntGroup: null, combatState: { ...current.combatState, enemyHp: target.hp, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0, enemyRegenClock: 0 }, lastSimulatedAt: Date.now() }));
    if (next) setCharacter(next);
    setMessage(`Wybrano cel polowania: ${target.name}. Auto walka wykorzystuje teraz jego statystyki.`);
  }
  /** Stage 18A: rozmowa z NPC zapisuje odkrycie w Kolekcji Odkrywcy (bez nagród). */
  function talkToNpc(npcId: string) {
    setSelectedNpcId(npcId);
    if (!character || character.discovery?.npcIds.includes(npcId)) return;
    void updateCharacter(current => ({ ...current, discovery: recordNpcVisit(current.discovery, npcId) })).then(next => { if (next) setCharacter(next); });
  }
  /** Stage 18C: wybór tytułu kosmetycznego (null — bez tytułu). Tytuł nie zmienia statystyk. */
  async function chooseTitle(titleId: string | null) {
    if (!character) return;
    const next = await updateCharacter(current => ({ ...current, titleId }));
    if (next) setCharacter(next);
    setMessage(titleId ? `Wybrano tytuł: ${titleForId(titleId)?.name ?? ''}.` : 'Zdjęto tytuł.');
  }
  /** Stage 18B: nagrody celów odkrywcy (decyzja właściciela 20.12.2026) — materiały do plecaka, jak nagrody osiągnięć. */
  async function claimExplorerGoals(goalIds: string[]) {
    if (!character || !goalIds.length) return;
    let granted = 0;
    const next = await updateCharacter(current => {
      let updated = current;
      for (const goalId of goalIds) {
        const result = claimExplorerGoal(updated, explorerGoals, goalId);
        if (!result) continue;
        const inventory = result.items.reduce((items, item) => {
          const protoItem = protoItems.find(proto => proto.id === item.vnum);
          const stackable = protoItem ? isStackableItem(protoItem.antiFlag, protoItem.type, protoItem.wear) : false;
          return addInventoryItem(items, { id: crypto.randomUUID(), name: item.name, quantity: item.quantity, source: 'server-proto', vnum: item.vnum }, { stackable });
        }, updated.inventory);
        granted += result.items.reduce((sum, item) => sum + item.quantity, 0);
        updated = { ...updated, inventory, discovery: result.discovery };
      }
      return updated;
    });
    if (next) setCharacter(next);
    setMessage(granted ? `Odebrano nagrody celów odkrywcy: ${granted} przedm.` : 'Brak nagród do odebrania.');
  }
  async function clearHuntTarget() {
    if (!character) return;
    const next = await updateCharacter(current => ({ ...current, targetMob: null, huntGroup: null, combatState: { ...current.combatState, enemyHp: 34 + current.level * 13, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0, enemyRegenClock: 0 }, lastSimulatedAt: Date.now() }));
    if (next) setCharacter(next);
    setMessage('Wrócono do treningowego przeciwnika.');
  }
  async function openCompanionChest(entryId: string) {
    if (!character) return;
    const nowMs = Date.now();
    let message = 'Nie znaleziono Skrzyni Zwierzaka.';
    const result = await updateCharacter(current => {
      const opened = openPetChest(current, entryId, nowMs);
      if (opened.reward) message = `Ze Skrzyni Zwierzaka dołącza do Ciebie ${opened.reward}! ${(() => { const petId = opened.reward!.startsWith('Boczuś') ? 'boczus' : opened.reward!.startsWith('Fenek') ? 'fenek' : opened.reward!.startsWith('Mini Azrael') ? 'mini-azrael' : ''; const pet = companionForId(petId); return pet?.description ?? 'Nowy kompan dołącza do drużyny.'; })()}`;
      else if (current.inventory.some(item => item.id === entryId && item.name === 'Skrzynia Zwierzaka' && item.quantity > 0)) message = 'Skrzynia Zwierzaka jest pusta. Tym razem żaden kompan nie dołączył do Twojej drużyny. Spróbuj szczęścia z kolejną skrzynią!';
      return opened.character;
    });
    if (result) setCharacter(result);
    setMessage(message);
  }

  async function openDemonTowerChest(entryId: string) {
    if (!character) return;
    let message = 'Nie znaleziono Szkatułki Umarłego Rozpruwacza.';
    const next = await updateCharacter(current => {
      const opened = openDemonTowerReaperChest(current, entryId, protoItems, Math.random());
      if (!opened) return current;
      message = 'Ze Szkatułki Umarłego Rozpruwacza zdobywasz: ' + opened.reward.name + ' (VNUM ' + opened.reward.vnum + ').';
      return opened.character;
    });
    if (next) setCharacter(next);
    setMessage(message);
  }
  async function equipItem(entryId: string) {
    if (!character) return;
    const selected = character.inventory.find(item => item.id === entryId && item.quantity > 0);
    if (!selected?.vnum) { setMessage('Nie znaleziono przedmiotu w plecaku.'); return; }
    const vnum = selected.vnum;
    const proto = protoItems.find(item => item.id === vnum);
    const slot = proto ? slotForItem(proto) : null;
    if (!proto || !slot) { setMessage('Przedmiot nie może być założony.'); return; }
    const equipped: EquippedItem = {
      vnum, name: proto.name ?? 'Przedmiot ' + vnum, slot,
      ...(slot === 'weapon' ? { weaponType: proto.subtype } : {}),
      applies: proto.applies.filter(a => a.type !== 'APPLY_NONE' && typeof a.value === 'number' && a.value !== 0).map(a => ({ type: a.type, value: a.value as number })),
      values: proto.values.map(value => typeof value === 'number' ? value : 0)
    };
    let message = 'Nie udało się założyć przedmiotu.';
    const next = await updateCharacter(current => {
      const owned = current.inventory.find(item => item.id === entryId && item.vnum === vnum && item.quantity > 0);
      if (!owned) { message = 'Przedmiot nie znajduje się w plecaku.'; return current; }
      const equipNow = Date.now();
      const timedExpiry = expiryForEquip(proto, owned.expiresAt, equipNow);
      if (timedExpiry === null) { message = 'Ten czasowy przedmiot już wygasł.'; return current; }
      if (!canClassUseItem(proto.antiFlag, current.classId)) {
        message = `Ta klasa nie może używać tego przedmiotu. Ograniczenie: ${formatBlockedClasses(proto.antiFlag)}.`;
        return current;
      }
      const requiredLevel = proto.limits.filter(limit => limit.type === 'LEVEL' && typeof limit.value === 'number')
        .reduce((highest, limit) => Math.max(highest, limit.value as number), 0);
      if (current.level < requiredLevel) { message = `Ten przedmiot wymaga poziomu ${requiredLevel}. Twoja postać ma poziom ${current.level}.`; return current; }
      let inventory = current.inventory.map(item => item.id === owned.id ? { ...item, quantity: item.quantity - 1 } : item).filter(item => item.quantity > 0);
      const old = current.equipment?.[slot];
      if (old) {
        if (!isEquippedItemExpired(old, equipNow)) inventory = addInventoryItem(inventory, { id: crypto.randomUUID(), name: old.name, quantity: 1, source: 'server-proto', vnum: old.vnum, refineLevel: effectiveRefineLevel(old.name, old.refineLevel), ...(old.sockets?.length ? { sockets: old.sockets } : {}), ...(old.expiresAt !== undefined ? { expiresAt: old.expiresAt } : {}) }, { stackable: false });
      }
      const socketed = owned.sockets?.length ? { sockets: owned.sockets, applies: [...equipped.applies, ...socketApplies(owned.sockets)] } : {};
      const nextBase = { ...current, inventory, equipment: { ...(current.equipment ?? {}), [slot]: { ...equipped, ...socketed, refineLevel: effectiveRefineLevel(owned.name, owned.refineLevel), ...(timedExpiry !== undefined ? { expiresAt: timedExpiry } : {}) } }, lastSimulatedAt: Date.now() };
      message = 'Założono: ' + equipped.name + '.';
      return { ...nextBase, ...clampVitalsToEquipment(nextBase) };
    });
    if (next) setCharacter(next);
    setMessage(message);
  }
  async function socketStone(stoneEntryId: string, target: SocketTarget) {
    if (!character) return;
    const protoById = new Map(protoItems.map(proto => [proto.id, proto]));
    let message = 'Nie udało się osadzić kamienia.';
    const next = await updateCharacter(current => {
      const result = socketSoulStone({ inventory: current.inventory, equipment: current.equipment, stoneEntryId, target, protoById });
      if (!result.ok) {
        message = result.reason === 'full' ? 'Wszystkie gniazda tego przedmiotu są zajęte.' : result.reason === 'wrong-kind' ? 'Ten kamień pasuje do innego rodzaju przedmiotu.' : result.reason === 'no-sockets' ? 'Ten przedmiot nie ma gniazd.' : 'Nie znaleziono kamienia lub przedmiotu.';
        return current;
      }
      message = `Osadzono ${result.stone.name} w: ${result.targetName}. Kamienia nie można wyjąć.`;
      const nextBase = { ...current, inventory: result.inventory, equipment: result.equipment, lastSimulatedAt: Date.now() };
      return { ...nextBase, ...clampVitalsToEquipment(nextBase) };
    });
    if (next) setCharacter(next);
    setMessage(message);
  }
  async function unequipItem(slot: EquipmentSlot) {
    if (!character) return;
    let message = 'Nie znaleziono przedmiotu w tym slocie.';
    const next = await updateCharacter(current => {
      const item = current.equipment?.[slot];
      if (!item) return current;
      const inventory = isEquippedItemExpired(item, Date.now()) ? current.inventory : addInventoryItem(current.inventory, { id: crypto.randomUUID(), name: item.name, quantity: 1, source: 'server-proto', vnum: item.vnum, refineLevel: effectiveRefineLevel(item.name, item.refineLevel), ...(item.sockets?.length ? { sockets: item.sockets } : {}), ...(item.expiresAt !== undefined ? { expiresAt: item.expiresAt } : {}) }, { stackable: false });
      const nextBase = { ...current, inventory, equipment: { ...(current.equipment ?? {}), [slot]: null }, lastSimulatedAt: Date.now() };
      message = 'Zdjęto: ' + item.name + '.';
      return { ...nextBase, ...clampVitalsToEquipment(nextBase) };
    });
    if (next) setCharacter(next);
    setMessage(message);
  }
  async function equipWeaponSkin(skinId: string | null) {
    if (!character) return;
    if (skinId && !isWeaponSkinUnlocked(skinId, character.level, character.achievements?.unlockedIds)) {
      setMessage('Ta nakładka nie jest jeszcze odblokowana na obecnym poziomie.');
      return;
    }
    const selectedSkin = skinId ? weaponSkinForId(skinId) : null;
    const next = await updateCharacter(current => {
      if (skinId && !isWeaponSkinUnlocked(skinId, current.level, current.achievements?.unlockedIds)) return current;
      return { ...current, weaponSkinId: skinId, lastSimulatedAt: Date.now() };
    });
    if (next) setCharacter(next);
    setMessage(skinId ? 'Założono wygląd broni: ' + (selectedSkin?.name ?? 'nakładka') + '.' : 'Zdjęto nakładkę na broń.');
  }
  async function refineInventoryItem(entryId: string) {
    if (!character) return;
    const target = character.inventory.find(item => item.id === entryId);
    if (target && typeof window !== 'undefined' && typeof window.confirm === 'function' &&
      !window.confirm(`Ulepszanie bez zwoju: przy porażce ${itemDisplayName(target.name, target.refineLevel)} zostanie ZNISZCZONY${target.sockets?.length ? ' razem z osadzonymi Kamieniami Duszy' : ''}.\nAby chronić przedmiot, użyj Zwoju Błogosławieństwa (porażka obniża poziom o 1).\nKontynuować?`)) return;
    const roll = Math.floor(Math.random() * 100) + 1;
    let message = 'Nie udało się ulepszyć przedmiotu.';
    const next = await updateCharacter(current => {
      if (!hasUniqueInventoryIds(current.inventory)) {
        message = 'Ekwipunek zawiera puste lub powtórzone identyfikatory. Ulepszanie zostało zablokowane dla ochrony przed utratą przedmiotów.';
        return current;
      }
      const entry = current.inventory.find(item => item.id === entryId && Number.isSafeInteger(item.quantity) && item.quantity > 0);
      if (!entry?.vnum) { message = 'Nie znaleziono przedmiotu do ulepszenia.'; return current; }
      if (entry.expiresAt !== undefined && (!Number.isSafeInteger(entry.expiresAt) || entry.expiresAt <= Date.now())) {
        message = 'Nie można ulepszyć wygasłego przedmiotu.';
        return current;
      }
      const proto = protoItems.find(item => item.id === entry.vnum);
      if (!proto || !hasRefinePath(proto)) { message = 'Prototyp nie wskazuje prawidłowej ścieżki ulepszania.'; return current; }
      // TMP4 uses a separate refineSet for each +level; the refine VNUM
      // alone links the next item in the chain.
      const nextProto = protoItems.find(item => item.id === proto.refine && item.type === proto.type);
      if (!nextProto) { message = `Brak zgodnego docelowego VNUM ${proto.refine} w tej samej rodzinie ulepszania.`; return current; }
      const level = effectiveRefineLevel(entry.name, entry.refineLevel);
      if (!Number.isSafeInteger(level) || level < 0 || level > 8) {
        message = 'Nieprawidłowy poziom przedmiotu. Maksymalny poziom ulepszenia to +9.';
        return current;
      }
      const recipe = resolveRefineRecipe(refineRecipes, proto.refineSet, level);
      if (!recipe) {
        message = `Brak receptury ulepszania dla RefineSet ${proto.refineSet}.`;
        return current;
      }
      if (recipe.materials.some(material => material.vnum === entry.vnum)) {
        message = 'Receptura materiałów koliduje z ulepszanym przedmiotem. Próba została zablokowana.'; return current;
      }
      const afterMaterials = consumeRefineMaterials(current.inventory, recipe.materials);
      if (!afterMaterials) { message = 'Brakuje materiałów wymaganych przez recepturę RefineSet ' + recipe.refineSet + '.'; return current; }
      const result = attemptImportedRefinement(recipe, current.yang, roll);
      if (!result.ok) { message = result.reason; return current; }
      // Decyzja właściciela 19.12.2026: jak w Metin2 — zwykłe ulepszanie bez zwoju przy porażce niszczy przedmiot
      // (także w tabeli Idle). Ochronę daje tylko zwój (np. Zwój Błogosławieństwa: porażka obniża o 1 poziom).
      let inventory = afterMaterials.map(item => item.id === entry.id ? { ...item, quantity: item.quantity - 1 } : item).filter(item => item.quantity > 0);
      if (result.success) {
        inventory = addInventoryUnitSafely(inventory, {
          id: '', name: nextProto.name ?? `Przedmiot ${nextProto.id}`, quantity: 1,
          source: 'server-proto', vnum: nextProto.id, refineLevel: level + 1,
          ...copyRefinementMetadata(entry)
        }, { stackable: false });
      }
      message = result.success
        ? `Ulepszanie udane: ${nextProto.name ?? 'przedmiot'} +${level + 1}. Zużyto materiały i ${fmt(result.yangSpent)} Yang.`
        : `Ulepszanie nieudane — ${itemDisplayName(entry.name, entry.refineLevel)} został zniszczony. Zużyto ${fmt(result.yangSpent)} Yang. Zwój Błogosławieństwa chroni przed zniszczeniem.`;
      return { ...current, inventory, yang: current.yang - result.yangSpent, lastSimulatedAt: Date.now() };
    });
    if (next) setCharacter(next);
    setMessage(message);
  }
  /** G1: przerobienie przedmiotu +9 na następny przedmiot +0 u NPC (receptury z Wiki). */
  async function evolveItem(entryId: string, targetId: number) {
    if (!character) return;
    const entry = character.inventory.find(item => item.id === entryId);
    const evolution = entry?.vnum ? evolutionOptionsFor(protoItemById.get(entry.vnum), protoItemById).find(option => option.target.id === targetId) ?? null : null;
    if (!entry || !evolution) return;
    const { target, recipe } = evolution;
    if (!window.confirm(`${recipe.npc} (${recipe.npcPlace}) przerobi ${entry.name} na ${target.name}.\nKoszt: ${recipe.materials.map(m => `${m.quantity}× ${m.name}`).join(', ')} i ${fmt(recipe.yangCost)} Yang. Szansa: ${recipe.successChance}%.\nKontynuować?`)) return;
    let message = 'Nie udało się przerobić przedmiotu.';
    const next = await updateCharacter(current => {
      if (!hasUniqueInventoryIds(current.inventory)) { message = 'Ekwipunek zawiera powtórzone identyfikatory — operacja zablokowana.'; return current; }
      const result = evolveInventoryItem(current, entryId, protoItemById, Math.floor(Math.random() * 100) + 1, targetId);
      if (!result.ok) { message = result.reason; return current; }
      message = result.message;
      return { ...result.character, lastSimulatedAt: Date.now(), battleLog: [...current.battleLog, { at: new Date().toISOString(), text: result.message, kind: 'info' as const }].slice(-30) };
    });
    if (next) setCharacter(next);
    setMessage(message);
  }
  /** Alchemik: rozbicie przedmiotu na Odłamki Energii (porażka niszczy przedmiot). */
  async function extractEnergy(entryId: string) {
    if (!character) return;
    const entry = character.inventory.find(item => item.id === entryId);
    const extraction = entry?.vnum ? energyExtractionFor(protoItemById.get(entry.vnum)) : null;
    if (!entry || !extraction) return;
    if (!window.confirm(`Alchemik rozbije ${entry.name}${entry.sockets?.length ? ' (z osadzonymi Kamieniami Duszy)' : ''}.\nSzansa ${extraction.chance}%: ${extraction.shards}× Odłamek Energii. Przy porażce przedmiot przepada.\nKontynuować?`)) return;
    let message = 'Nie udało się rozbić przedmiotu.';
    const next = await updateCharacter(current => {
      const result = extractEnergyShards(current, entryId, protoItemById, Math.floor(Math.random() * 100) + 1);
      if (!result.ok) { message = result.reason; return current; }
      message = result.message;
      return { ...result.character, lastSimulatedAt: Date.now(), battleLog: [...current.battleLog, { at: new Date().toISOString(), text: result.message, kind: 'info' as const }].slice(-30) };
    });
    if (next) setCharacter(next);
    setMessage(message);
  }
  async function useRefineScroll(targetEntryId: string, scrollEntryId: string) {
    if (!character) return;
    const roll = Math.floor(Math.random() * 100) + 1;
    let message = 'Nie udało się użyć zwoju.';
    const next = await updateCharacter(current => {
      const target = current.inventory.find(item => item.id === targetEntryId && item.quantity > 0);
      const scroll = current.inventory.find(item => item.id === scrollEntryId && item.quantity > 0);
      if (!target?.vnum || !scroll?.vnum) { message = 'Nie znaleziono przedmiotu lub zwoju.'; return current; }
      const scrollProto = protoItems.find(item => item.id === scroll.vnum);
      const targetProto = protoItems.find(item => item.id === target.vnum);
      const recipe = resolveRefineRecipe(refineRecipes, targetProto?.refineSet, effectiveRefineLevel(target.name, target.refineLevel));
      if (!scrollProto || !refineScrollKindFromProto(scrollProto)) { message = 'Nie znaleziono prawidłowego prototypu zwoju.'; return current; }
      if (!recipe) { message = 'Brak receptury ulepszania dla tego przedmiotu.'; return current; }
      const result = attemptScrollRefinement({ inventory: current.inventory, targetEntryId, scrollEntryId, protoItems, scrollProto, recipe, roll, yang: current.yang });
      if (!result.ok) { message = result.reason; return current; }
      message = result.message;
      return { ...current, inventory: result.inventory, yang: result.yang, lastSimulatedAt: Date.now(), battleLog: [...current.battleLog, { at: new Date().toISOString(), text: result.message, kind: 'info' as const }].slice(-30) };
    });
    if (next) setCharacter(next);
    setMessage(message);
  }
  async function beginBossFight(boss: BossRecord) {
    if (!character) return;
    // D-10-0: raz na sesję zapytaj o próg kalibracji 90%, jeśli gracz ma niższy.
    // Stage 11A: pytanie tylko wtedy, gdy walka faktycznie się rozpocznie (boss gotowy) — inaczej zużywało jednorazowe pytanie sesji.
    let raiseThreshold = false;
    const nowMs = Date.now();
    if (canFightBoss(character, boss, nowMs) && shouldAskForBossHpThreshold(character, bossThresholdAskedRef.current)) {
      bossThresholdAskedRef.current = true;
      raiseThreshold = typeof window !== 'undefined' && typeof window.confirm === 'function' && window.confirm(bossHpThresholdQuestion(character, hpPotionStock(character.inventory)));
    }
    let started = false;
    const next = await updateCharacter(current => {
      if (!canFightBoss(current, boss, nowMs)) return raiseThreshold ? { ...current, autoHpPotionPercent: MAX_HP_POTION_THRESHOLD } : current;
      started = true;
      // Postać z 0 PŻ pije Czerwone Mikstury do 100% przed walką (decyzja właściciela 19.12.2026).
      return startBossFight(prepareHpForFight(raiseThreshold ? { ...current, autoHpPotionPercent: MAX_HP_POTION_THRESHOLD } : current, nowMs), boss, nowMs);
    });
    if (next) setCharacter(next);
    if (started) setMessage(`Rozpoczęto walkę z bossem ${boss.name}.`);
  }
  const protoItemById = useMemo(() => new Map(protoItems.map(item => [item.id, item])), [protoItems]);
  async function sellFromInventory(requests: SellRequest[], keepRestOfSession: boolean) {
    if (!character) return;
    let message = 'Nie sprzedano żadnego przedmiotu.';
    const next = await updateCharacter(current => {
      const result = sellItems(current, requests, protoItemById);
      const soldUnits = [...result.sold.values()].reduce((sum, value) => sum + value, 0);
      const lootSession = keepRestOfSession ? null : removeFromLootSession(current.lootSession, result.sold);
      if (soldUnits <= 0) return keepRestOfSession ? { ...current, lootSession } : current;
      message = `Sprzedano ${soldUnits} szt. za ${fmt(result.yang)} Yang.`;
      return { ...result.character, lootSession, battleLog: [...result.character.battleLog, { at: new Date().toISOString(), text: `💰 ${message}`, kind: 'reward' as const }].slice(-30) };
    });
    if (next) setCharacter(next);
    setMessage(message);
  }
  /** Kamieni Duszy nie da się wyjąć — sprzedaż przedmiotu z kamieniami wymaga potwierdzenia (Etap 6). */
  function confirmSellSocketed(item: InventoryEntry): boolean {
    const stones = item.sockets ?? [];
    if (!stones.length) return true;
    return window.confirm(`${item.name} ma osadzone Kamienie Duszy (${stones.map(stone => stone.name).join(', ')}). Kamieni nie można wyjąć — przepadną razem z przedmiotem. Sprzedać?`);
  }

  /** Stage 13: przedmiot można teraz sprzedać z plecaka (cena > 0, zasady sklepu, brak blokady gracza). */
  function sellableNow(entry: InventoryEntry): boolean {
    if (!character || !entry.vnum || lockedIds.has(entry.id)) return false;
    return shopSellPrice(protoItemById.get(entry.vnum)) > 0 && isSellableEntry(character, entry);
  }
  function selectionPlan() {
    return bulkSellRequests(character?.inventory ?? [], invSelected, lockedIds, sellableNow, entry => shopSellPrice(protoItemById.get(entry.vnum!)));
  }
  function toggleLock(entryId: string) {
    if (!character) return;
    setLockedIds(prev => saveLockedIds(character.id, toggleId(prev, entryId), character.inventory));
    setInvSelected(prev => { const next = new Set(prev); next.delete(entryId); return next; });
  }
  async function sellSelected() {
    const plan = selectionPlan();
    if (!plan.requests.length) return;
    const warning = plan.socketed.length ? ` Uwaga: ${plan.socketed.map(entry => entry.name).join(', ')} — osadzone Kamienie Duszy przepadną.` : '';
    if (typeof window !== 'undefined' && typeof window.confirm === 'function' && !window.confirm(`Sprzedać ${plan.units} szt. (${plan.requests.length} poz.) za ${fmt(plan.yang)} Yang?${warning}`)) return;
    await sellFromInventory(plan.requests, false);
    setInvSelected(new Set());
    setInvMode('view');
  }
  async function sellInventoryEntry(vnum: number, quantity: number, entryId: string) {
    await sellFromInventory([{ vnum, quantity, entryId }], false);
  }
  async function closeLootSummary() {
    setLootSummaryOpen(false);
    const next = await updateCharacter(current => current.lootSession ? { ...current, lootSession: null } : current);
    if (next) setCharacter(next);
  }
  async function buyFromShop(vnum: number, quantity: number) {
    if (!character) return;
    let message = 'Zakup nie powiódł się.';
    const next = await updateCharacter(current => {
      const result = buyShopItem(current, protoItemById.get(vnum), quantity);
      if (!result.ok) { message = result.reason; return current; }
      message = result.message;
      return result.character;
    });
    if (next) setCharacter(next);
    setMessage(message);
  }
  async function chooseActiveCompanion(companionId: string) {
    const next = await updateCharacter(current => ({ ...current, activeCompanionId: companionId }));
    if (next) setCharacter(next);
    setMessage(`Aktywny kompan: ${companionForId(companionId)?.name ?? companionId}.`);
  }
  async function setHpPotionThreshold(percent: number) {
    const value = Math.max(0, Math.min(MAX_HP_POTION_THRESHOLD, Math.round(percent / 5) * 5));
    const next = await updateCharacter(current => ({ ...current, autoHpPotionPercent: value }));
    if (next) setCharacter(next);
  }
  async function toggleAutoMpPotions() {
    const next = await updateCharacter(current => ({ ...current, autoMpPotions: current.autoMpPotions === false }));
    if (next) setCharacter(next);
  }
  async function retreatFromBoss() {
    if (!character?.activeBossFight) return;
    let retreated = false;
    const next = await updateCharacter(current => {
      if (!current.activeBossFight) return current;
      retreated = true;
      return retreatFromBossFight(current, bosses.find(b => b.id === current.activeBossFight?.bossId)?.name, Date.now());
    });
    if (next) setCharacter(next);
    if (retreated) setMessage('Wycofano się z walki z bossem. Nie przyznano nagrody; auto walka wraca do zwykłego celu.');
  }
  async function allocateStatus(key: StatusKey) {
    if (!character) return;
    let message = '';
    const next = await updateCharacter(current => {
      if (!['vit', 'int', 'str', 'dex'].includes(key)) return current;
      if (!Number.isSafeInteger(current.statusPoints) || current.statusPoints <= 0) return current;
      const currentValue = current.status[key];
      if (!Number.isSafeInteger(currentValue) || currentValue < 1 || currentValue >= STATUS_LIMIT) {
        message = 'Ta statystyka osiągnęła limit 90 punktów lub ma nieprawidłową wartość.';
        return current;
      }
      message = `Dodano 1 punkt do ${({ vit: 'Witalności', int: 'Inteligencji', str: 'Siły', dex: 'Zręczności' } as Record<StatusKey, string>)[key]}.`;
      return { ...current, status: { ...current.status, [key]: current.status[key] + 1 }, statusPoints: current.statusPoints - 1, lastSimulatedAt: Date.now() };
    });
    if (next) setCharacter(next);
    if (message) setMessage(message);
  }
  async function allocateSkillPoint(skillId: string) {
    if (!character) return;
    let message = '';
    const next = await updateCharacter(current => {
      const skill = skillsForSpecialization(current.specializationId).find(row => row.id === skillId);
      if (!skill) return current;
      if (current.level < 5) { message = 'Punkty umiejętności można rozdawać od poziomu 5.'; return current; }
      if (!Number.isSafeInteger(current.skillPoints) || current.skillPoints <= 0) { message = 'Nie masz wolnych prawidłowych punktów umiejętności.'; return current; }
      const progress = skillProgressFor(current, skill);
      if (!Number.isSafeInteger(progress.basicPoints) || progress.basicPoints < 0 || progress.basicPoints >= BASIC_SKILL_POINT_CAP) { message = 'Ta umiejętność osiągnęła limit 17 punktów podstawowych.'; return current; }
      const basicPoints = progress.basicPoints + 1;
      const updatedProgress = { ...progress, basicPoints, mastery: basicPoints >= BASIC_SKILL_POINT_CAP ? 'master' as const : progress.mastery };
      const updated = { ...current, skillPoints: current.skillPoints - 1, skillProgress: { ...(current.skillProgress ?? {}), [skillId]: updatedProgress }, lastSimulatedAt: Date.now() };
      if (skillForSpecialization(current.specializationId)?.id === skillId) { updated.skillLevel = basicPoints; updated.skillMastery = updatedProgress.mastery; }
      message = 'Rozwinięto ' + skill.name + ' do poziomu ' + basicPoints + '/17.' + (basicPoints === 17 ? ' Umiejętność osiągnęła M1.' : '');
      return updated;
    });
    if (next) setCharacter(next);
    if (message) setMessage(message);
  }
  async function readSkillBook(skillId: string) {
    if (!character) return;
    const nowMs = Date.now();
    const success = Math.random() < SKILL_BOOK_SUCCESS_CHANCE;
    let message = '';
    const next = await updateCharacter(current => {
      const skill = skillsForSpecialization(current.specializationId).find(row => row.id === skillId);
      if (!skill) return current;
      const progress = skillProgressFor(current, skill);
      if (progress.mastery !== 'master' || progress.bookSuccesses >= SKILL_BOOKS_TO_GRAND_MASTER) return current;
      if (progress.nextAttemptAt > nowMs) { message = 'Kolejną księgę dla ' + skill.name + ' możesz przeczytać za ' + formatDuration(Math.ceil((progress.nextAttemptAt - nowMs) / 1000)) + '.'; return current; }
      const book = current.inventory.find(item => item.vnum === SKILL_BOOK_VNUM && item.quantity > 0);
      if (!book) { message = 'Brak Księgi Umiejętności (VNUM 50300).'; return current; }
      const inventory = current.inventory.map(item => item.id === book.id ? { ...item, quantity: item.quantity - 1 } : item).filter(item => item.quantity > 0);
      const bookSuccesses = Math.min(SKILL_BOOKS_TO_GRAND_MASTER, progress.bookSuccesses + (success ? 1 : 0));
      const mastery = bookSuccesses >= SKILL_BOOKS_TO_GRAND_MASTER ? 'grand-master' as const : 'master' as const;
      const updatedProgress = { ...progress, bookSuccesses, mastery, nextAttemptAt: nowMs + skillItemCooldownMs(success) };
      const updated = { ...current, inventory, skillProgress: { ...(current.skillProgress ?? {}), [skillId]: updatedProgress }, lastSimulatedAt: nowMs, battleLog: [...current.battleLog, { at: new Date(nowMs).toISOString(), text: success ? skill.name + ': udany odczyt Księgi Umiejętności (' + bookSuccesses + '/55).' : skill.name + ': nieudany odczyt Księgi Umiejętności.', kind: success ? 'reward' as const : 'info' as const }].slice(-30) };
      if (skillForSpecialization(current.specializationId)?.id === skillId) { updated.skillBookSuccesses = bookSuccesses; updated.skillMastery = mastery; updated.skillNextBookAt = updatedProgress.nextAttemptAt; }
      message = success ? (mastery === 'grand-master' ? skill.name + ' osiągnęła G1!' : skill.name + ': ' + masteryFromBookSuccesses(bookSuccesses).label + ' (' + bookSuccesses + '/55).') : skill.name + ': księga zużyta, próba nieudana. Następna za 6 godzin.';
      return updated;
    });
    if (next) setCharacter(next);
    if (message) setMessage(message);
  }
  async function readSpiritStone(skillId: string) {
    if (!character) return;
    const nowMs = Date.now();
    const success = Math.random() < SPIRIT_STONE_SUCCESS_CHANCE;
    let message = '';
    const next = await updateCharacter(current => {
      const skill = skillsForSpecialization(current.specializationId).find(row => row.id === skillId);
      if (!skill) return current;
      const progress = skillProgressFor(current, skill);
      if (progress.mastery !== 'grand-master' || progress.stoneSuccesses >= SPIRIT_STONES_TO_PERFECT) return current;
      if (progress.nextAttemptAt > nowMs) { message = 'Kolejną próbę dla ' + skill.name + ' możesz wykonać za ' + formatDuration(Math.ceil((progress.nextAttemptAt - nowMs) / 1000)) + '.'; return current; }
      const stone = current.inventory.find(item => item.vnum === SPIRIT_STONE_VNUM && item.quantity > 0);
      if (!stone) { message = 'Brak Kamienia Duchowego (VNUM 50513).'; return current; }
      const inventory = current.inventory.map(item => item.id === stone.id ? { ...item, quantity: item.quantity - 1 } : item).filter(item => item.quantity > 0);
      const stoneSuccesses = Math.min(SPIRIT_STONES_TO_PERFECT, progress.stoneSuccesses + (success ? 1 : 0));
      const mastery = stoneSuccesses >= SPIRIT_STONES_TO_PERFECT ? 'perfect' as const : 'grand-master' as const;
      const updatedProgress = { ...progress, stoneSuccesses, mastery, nextAttemptAt: nowMs + skillItemCooldownMs(success) };
      const updated = { ...current, inventory, skillProgress: { ...(current.skillProgress ?? {}), [skillId]: updatedProgress }, lastSimulatedAt: nowMs, battleLog: [...current.battleLog, { at: new Date(nowMs).toISOString(), text: success ? skill.name + ': udana próba Kamieniem Duchowym (' + stoneSuccesses + '/10).' : skill.name + ': nieudana próba Kamieniem Duchowym.', kind: success ? 'reward' as const : 'info' as const }].slice(-30) };
      if (skillForSpecialization(current.specializationId)?.id === skillId) { updated.skillStoneSuccesses = stoneSuccesses; updated.skillMastery = mastery; updated.skillNextBookAt = updatedProgress.nextAttemptAt; }
      message = success ? (mastery === 'perfect' ? skill.name + ' osiągnęła poziom P!' : skill.name + ': ' + masteryFromSpiritStoneSuccesses(stoneSuccesses).label + ' (' + stoneSuccesses + '/10).') : skill.name + ': kamień zużyty, próba nieudana. Następna za 6 godzin.';
      return updated;
    });
    if (next) setCharacter(next);
    if (message) setMessage(message);
  }
  async function toggleAuto() {
    if (!character) return;
    const blocked = !character.autoCombat ? activityBlocker(character, 'hunt', isMetinId) : null;
    if (blocked) { setMessage(blocked); return; }
    const next = await updateCharacter(current => (!current.autoCombat && activityBlocker(current, 'hunt', isMetinId)) ? current : ({ ...current, autoCombat: !current.autoCombat, lastSimulatedAt: Date.now() }));
    if (next && !next.autoCombat && next.lootSession?.items.length) setLootSummaryOpen(true);
    if (next) setCharacter(next);
  }
  async function beginExpedition() {
    if (!character) return;
    try {
      const nowMs = Date.now();
      const next = await updateCharacter(current => createExpedition(current, expeditionName, expeditionDuration, nowMs, expeditionKind, expeditionDifficulty));
      if (next) { setCharacter(next); setMessage('Wyprawa rozpoczęta. Nagroda zostanie przyznana automatycznie po jej zakończeniu.'); }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Nie udało się rozpocząć wyprawy.');
    }
  }
  async function acceptHuntContractFromBoard(contract: HuntContract) {
    if (!character || character.huntQuests?.active) return;
    const mob = protoMobs.find(row => row.id === contract.mobId);
    if (!mob || mob.type !== 'MONSTER' || mob.hp === null || mob.damageMin === null || mob.damageMax === null || mob.defense === null || mob.exp === null || mob.goldMin === null || mob.goldMax === null) {
      setMessage('Nie można przyjąć zlecenia: dane potwora są niekompletne.');
      return;
    }
    const target = hydrateMobCombatTarget({
      id: mob.id, name: mob.name ?? contract.mobName, level: mob.level, hp: mob.hp,
      damageMin: mob.damageMin, damageMax: mob.damageMax, defense: mob.defense,
      exp: mob.exp, goldMin: mob.goldMin, goldMax: mob.goldMax
    }, mob);
    let accepted = false;
    const next = await updateCharacter(current => {
      const huntQuests = acceptHuntContractSave(current.huntQuests, contract);
      if (!huntQuests) return current;
      accepted = true;
      return {
        ...current,
        huntQuests,
        targetMob: target,
        huntGroup: null,
        combatState: { ...current.combatState, enemyHp: target.hp, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0, enemyRegenClock: 0 },
        lastSimulatedAt: Date.now()
      };
    });
    if (next) setCharacter(next);
    if (accepted) setMessage(`Przyjęto zlecenie „Polowanie: ${contract.mobName}”. Postać rozpoczyna polowanie na wybrany cel.`);
  }
  async function abandonActiveHuntContract() {
    if (!character?.huntQuests?.active) return;
    const next = await updateCharacter(current => ({
      ...current,
      huntQuests: abandonHuntContractSave(current.huntQuests),
      lastSimulatedAt: Date.now()
    }));
    if (next) setCharacter(next);
    setMessage('Zlecenie zostało porzucone. Nie przyznano nagrody; kontrakt będzie dostępny ponownie.');
  }
  async function acceptStoryQuestFromJournal(questId: string) {
    if (!character) return;
    const quest = STORY_QUESTS.find(row => row.id === questId);
    if (!quest) return;
    let questTarget: MobCombatTarget | null = null;
    const questBossTarget = quest.targetMobId !== undefined && isBossRankMob(protoMobs.find(row => row.id === quest.targetMobId));
    if (quest.targetMobId !== undefined && !questBossTarget) {
      const mob = protoMobs.find(row => row.id === quest.targetMobId);
      if (!mob || mob.type !== 'MONSTER' || mob.hp === null || mob.damageMin === null || mob.damageMax === null || mob.defense === null || mob.exp === null || mob.goldMin === null || mob.goldMax === null) {
        setMessage(`Nie można rozpocząć zadania: brak kompletnych danych potwora ${quest.targetMobName ?? quest.targetMobId}.`);
        return;
      }
      questTarget = hydrateMobCombatTarget({
        id: mob.id, name: mob.name ?? quest.targetMobName ?? `Potwór ${mob.id}`, level: mob.level, hp: mob.hp,
        damageMin: mob.damageMin, damageMax: mob.damageMax, defense: mob.defense,
        exp: mob.exp, goldMin: mob.goldMin, goldMax: mob.goldMax
      }, mob);
    }
    let accepted = false;
    const next = await updateCharacter(current => {
      const storyQuests = acceptStoryQuestSave(current.storyQuests, questId, current.level);
      if (!storyQuests) return current;
      accepted = true;
      return {
        ...current,
        storyQuests,
        ...(questTarget ? {
          targetMob: questTarget,
          huntGroup: null,
          combatState: { ...current.combatState, enemyHp: questTarget.hp, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0, enemyRegenClock: 0 }
        } : {}),
        lastSimulatedAt: Date.now()
      };
    });
    if (next) setCharacter(next);
    if (accepted) setMessage(`Przyjęto zadanie „${quest.title}”. ${questTarget ? `Cel polowania ustawiono na ${questTarget.name}.` : questBossTarget ? `${quest.targetMobName ?? 'Cel'} to boss: postęp zdobywasz w pojedynkach (Walka → Bossowie (Polowania na bossów)). Cel polowania pozostaje bez zmian.` : 'Ruszaj w drogę!'}`);
  }
  async function claimAchievementReward(achievementId: string, choiceId?: string) {
    if (!character) return;
    let claimed = false;
    let claimLevel = character.level;
    let grantedExp = 0;
    let grantedYang = 0;
    let grantedItems = 0;
    const at = Date.now();
    const next = await updateCharacter(current => {
      claimLevel = current.level;
      const result = claimAchievementRewardSave(syncedAchievementSave(current), achievementId, current.classId, choiceId);
      if (!result) return current;
      claimed = true;
      grantedExp = result.grantBaseReward ? result.achievement.rewardExp : 0;
      grantedYang = result.grantBaseReward ? result.achievement.rewardYang : 0;
      grantedItems = result.rewardItems.reduce((sum, item) => sum + item.quantity, 0);
      const rewarded = result.grantBaseReward ? grantExp(current, result.achievement.rewardExp, at) : current;
      const inventory = result.rewardItems.reduce((items,item)=> {
        const protoItem = protoItems.find(proto => proto.id === item.vnum);
        const stackable = protoItem ? isStackableItem(protoItem.antiFlag, protoItem.type, protoItem.wear) : false;
        return addInventoryItem(items, {
          id: crypto.randomUUID(), name: item.name, quantity: item.quantity, source: 'server-proto', vnum: item.vnum
        }, { stackable });
      }, rewarded.inventory);
      return {
        ...rewarded,
        yang: result.grantBaseReward ? addYangReward(rewarded.yang, result.achievement.rewardYang) : rewarded.yang,
        inventory,
        achievements: result.save,
        lastSimulatedAt: at
      };
    });
    if (next) setCharacter(next);
    if (claimed) {
      const achievement = ACHIEVEMENTS.find(row => row.id === achievementId);
      if (achievement) setMessage(`Odebrano nagrodę za „${achievement.title}”: ${[grantedExp > 0 ? expRewardText(claimLevel, grantedExp, fmt) : '', grantedYang > 0 ? `+${fmt(grantedYang)} Yang` : '', grantedItems > 0 ? `${fmt(grantedItems)} przedmiotów` : ''].filter(Boolean).join(', ') || 'brak nowych nagród'}.`);
    }
  }
  async function claimAllAchievementRewards() {
    if (!character) return;
    let claimedCount = 0;
    let totalExp = 0;
    let totalYang = 0;
    let itemCount = 0;
    let claimLevel = character.level;
    const at = Date.now();
    const next = await updateCharacter(current => {
      claimLevel = current.level;
      const result = claimAllAchievementRewardsSave(syncedAchievementSave(current));
      if (!result) return current;
      claimedCount = result.achievements.length;
      totalExp = result.baseRewardAchievements.reduce((sum,row)=>sum+row.rewardExp,0);
      totalYang = result.baseRewardAchievements.reduce((sum,row)=>sum+row.rewardYang,0);
      itemCount = result.rewardItems.reduce((sum,item)=>sum+item.quantity,0);
      const rewarded = totalExp > 0 ? grantExp(current, totalExp, at) : current;
      const inventory = result.rewardItems.reduce((items,item)=> {
        const protoItem = protoItems.find(proto => proto.id === item.vnum);
        const stackable = protoItem ? isStackableItem(protoItem.antiFlag, protoItem.type, protoItem.wear) : false;
        return addInventoryItem(items, {
          id: crypto.randomUUID(), name: item.name, quantity: item.quantity, source: 'server-proto', vnum: item.vnum
        }, { stackable });
      }, rewarded.inventory);
      return {
        ...rewarded,
        yang: totalYang > 0 ? addYangReward(rewarded.yang, totalYang) : rewarded.yang,
        inventory,
        achievements: result.save,
        lastSimulatedAt: at
      };
    });
    if (next) setCharacter(next);
    if (claimedCount) setMessage(`Odebrano ${claimedCount} zestawów nagród: ${expRewardText(claimLevel, totalExp, fmt)}, +${fmt(totalYang)} Yang i ${itemCount} przedmiotów. Wybory broni odbierz osobno.`);
  }
    async function acceptSideQuestFromJournal(questId: string) {
    if (!character) return;
    const quest = SIDE_QUESTS.find(row => row.id === questId);
    if (!quest) return;
    const mob = protoMobs.find(row => row.id === quest.targetMobId);
    const sideBossTarget = isBossRankMob(mob);
    if (!mob || mob.hp === null || mob.damageMin === null || mob.damageMax === null || mob.defense === null || mob.exp === null || mob.goldMin === null || mob.goldMax === null) {
      setMessage(`Nie można rozpocząć zadania pobocznego: brak kompletnych danych potwora ${quest.targetMobName}.`);
      return;
    }
    const questTarget = hydrateMobCombatTarget({
      id: mob.id, name: mob.name ?? quest.targetMobName, level: mob.level, hp: mob.hp,
      damageMin: mob.damageMin, damageMax: mob.damageMax, defense: mob.defense,
      exp: mob.exp, goldMin: mob.goldMin, goldMax: mob.goldMax
    }, mob);
    let accepted = false;
    const next = await updateCharacter(current => {
      const sideQuests = acceptSideQuestSave(current.sideQuests, questId, current.level, current.storyQuests?.decisions ?? {});
      if (!sideQuests) return current;
      accepted = true;
      // Boss (ranga BOSS/KING) nie jest celem zwykłego polowania: postęp liczy się w pojedynku z bossem.
      if (sideBossTarget) return { ...current, sideQuests, lastSimulatedAt: Date.now() };
      return {
        ...current,
        sideQuests,
        targetMob: questTarget,
        huntGroup: null,
        combatState: { ...current.combatState, enemyHp: questTarget.hp, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0, enemyRegenClock: 0 },
        lastSimulatedAt: Date.now()
      };
    });
    if (next) setCharacter(next);
    if (accepted) setMessage(sideBossTarget ? `Przyjęto zadanie poboczne „${quest.title}”. ${questTarget.name} to boss: pokonaj go w zakładce Walka → Bossowie (Polowania na bossów).` : `Przyjęto zadanie poboczne „${quest.title}”. Cel polowania ustawiono na ${questTarget.name}.`);
  }
  async function chooseStoryDecisionFromJournal(decisionId: string, choiceId: string) {
    if (!character) return;
    let chosen = false;
    const next = await updateCharacter(current => {
      const storyQuests = chooseStoryDecision(current.storyQuests, decisionId, choiceId);
      if (!storyQuests) return current;
      chosen = true;
      return { ...current, storyQuests, lastSimulatedAt: Date.now() };
    });
    if (next) setCharacter(next);
    if (chosen) setMessage('Twoja decyzja została zapisana w kronice. Historia będzie toczyć się dalej jej konsekwencjami.');
  }
  async function turnInBiologist() {
    if (!character) return;
    const saved = character.biologist ?? emptyBiologistSave();
    const task = BIOLOGIST_TASKS.find(row => row.id === saved.taskId) ?? BIOLOGIST_TASKS.find(row => !saved.completedTaskIds.includes(row.id) && (!row.requiresTaskId || saved.completedTaskIds.includes(row.requiresTaskId)));
    if (!task) { setMessage('Ukończono wszystkie dostępne badania Biologa.'); return; }
    let outcome: ReturnType<typeof turnInBiologistItem> | null = null;
    try {
      const next = await updateCharacter(current => {
        outcome = turnInBiologistItem({ level: current.level, inventory: current.inventory, progress: current.biologist, task, protoItems, now: Date.now() });
        return outcome.ok ? { ...current, inventory: outcome.inventory, biologist: outcome.progress } : current;
      });
      if (next) setCharacter(next);
      const result = outcome as ReturnType<typeof turnInBiologistItem> | null;
      if (!result?.ok) {
        setMessage(result?.reason === 'level' ? `Wymagany poziom: ${task.levelRequired}.` : result?.reason === 'cooldown' ? 'Biolog nie jest jeszcze gotowy na kolejną próbę.' : result?.reason === 'missing-completion-item' ? `Brakuje: ${task.completionItemName}.` : result?.reason === 'missing-item' ? `Brakuje przedmiotu: ${task.itemName}.` : 'Nie można wykonać tej próby.');
      } else if (result.completed) setMessage(`Badanie ukończone: ${task.title}. Stały bonus został przyznany.`);
      else if (result.progress.awaitingCompletionItem) setMessage(`Przyjęto wymagane przedmioty. Teraz oddaj: ${task.completionItemName}.`);
      else if (result.accepted) setMessage(`Biolog przyjął przedmiot. Postęp: ${result.progress.acceptedCount}/${task.requiredCount}. Szansa: ${result.chance}%.`);
      else setMessage(`Biolog odrzucił przedmiot. Został zużyty. Szansa przyjęcia: ${result.chance}%.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Nie udało się zapisać postępu Biologa.'); }
  }
  async function refineAlchemyGrade(entryId: string) {
    if (!character) return;
    let outcome: ReturnType<typeof refineDragonSoulGrade> | null = null;
    const next = await updateCharacter(current => {
      outcome = refineDragonSoulGrade(current.inventory, entryId, current.yang, Math.random, Object.values(current.alchemy?.equippedStoneIds ?? {}).filter((id): id is string => Boolean(id)));
      return outcome.result ? { ...current, inventory: outcome.inventory, yang: outcome.yang } : current;
    });
    if (next) setCharacter(next);
    const result = outcome as ReturnType<typeof refineDragonSoulGrade> | null;
    setMessage(result?.result && result.success === false ? `Ulepszenie klasy nieudane (${result.chance}%). Przepadł ${result.rule?.failureLoss} kamień-materiał; wybrany kamień został. Koszt: ${result.rule?.fee.toLocaleString('pl-PL')} Yang.` : result?.result ? `Udane! Klasa kamienia: ${result.result.gradeName}. Koszt: ${result.rule?.fee.toLocaleString('pl-PL')} Yang.` : result?.reason === 'quantity' ? `Za mało kamieni tej klasy. Wymagane: ${result.rule?.needCount}.` : result?.reason === 'yang' ? `Za mało Yang. Wymagane: ${result.rule?.fee.toLocaleString('pl-PL')}.` : result?.reason === 'equipped' ? 'Zdejmij kamień z koła przed ulepszaniem.' : result?.reason === 'max-grade' ? 'Kamień osiągnął klasę Legendarną.' : 'Nie można ulepszyć klasy tego kamienia.');
  }
  async function refineAlchemyStep(entryId: string) {
    if (!character) return;
    let outcome: ReturnType<typeof refineDragonSoulStep> | null = null;
    const next = await updateCharacter(current => {
      outcome = refineDragonSoulStep(current.inventory, entryId, current.yang, Math.random, Object.values(current.alchemy?.equippedStoneIds ?? {}).filter((id): id is string => Boolean(id)));
      return outcome.result ? { ...current, inventory: outcome.inventory, yang: outcome.yang } : current;
    });
    if (next) setCharacter(next);
    const result = outcome as ReturnType<typeof refineDragonSoulStep> | null;
    setMessage(result?.result && result.success === false ? `Szlif nieudany (${result.chance}%). Przepadł ${result.rule?.failureLoss} kamień-materiał; wybrany kamień został. Koszt: ${result.rule?.fee.toLocaleString('pl-PL')} Yang.` : result?.result ? `Udane! Szlif kamienia: ${result.result.step + 1}. Koszt: ${result.rule?.fee.toLocaleString('pl-PL')} Yang.` : result?.reason === 'quantity' ? `Za mało kamieni tego kroku. Wymagane: ${result.rule?.needCount}.` : result?.reason === 'yang' ? `Za mało Yang. Wymagane: ${result.rule?.fee.toLocaleString('pl-PL')}.` : result?.reason === 'equipped' ? 'Zdejmij kamień z koła przed ulepszaniem.' : result?.reason === 'max-step' ? 'Kamień ma najwyższy krok.' : 'Nie można ulepszyć kroku tego kamienia.');
  }
  async function refineAlchemyStrength(entryId: string, materialVnum: number) {
    if (!character) return;
    let outcome: ReturnType<typeof refineDragonSoulStrength> | null = null;
    const next = await updateCharacter(current => {
      outcome = refineDragonSoulStrength(current.inventory, entryId, materialVnum, current.yang, Math.random, Object.values(current.alchemy?.equippedStoneIds ?? {}).filter((id): id is string => Boolean(id)));
      return outcome.reason ? current : { ...current, inventory: outcome.inventory, yang: outcome.yang };
    });
    if (next) setCharacter(next);
    const result = outcome as ReturnType<typeof refineDragonSoulStrength> | null;
    setMessage(result?.success ? `Wzmocnienie kamienia udane: +${result.result?.strength}.` : result && !result.reason ? `Wzmocnienie nieudane (${result.chance}%). Kamień zachował poziom; zużyto materiał i Yang.` : result?.reason === 'missing-material' ? 'Brakuje wymaganej Smoczej Fasoli.' : result?.reason === 'yang' ? 'Za mało Yang na wzmocnienie.' : result?.reason === 'equipped' ? 'Zdejmij kamień z koła przed wzmocnieniem.' : result?.reason === 'max-strength' ? 'Kamień osiągnął maksymalne wzmocnienie +5.' : 'Nie można wzmocnić tego kamienia.');
  }
  async function openAlchemyCor() {
    if (!character) return;
    let outcome: ReturnType<typeof openRawCor> | null = null;
    const next = await updateCharacter(current => {
      outcome = openRawCor({ inventory: current.inventory, alchemy: current.alchemy, now });
      return outcome.ok ? { ...current, inventory: outcome.inventory, alchemy: outcome.alchemy } : current;
    });
    if (next) setCharacter(next);
    const result = outcome as ReturnType<typeof openRawCor> | null;
    setMessage(result?.ok ? `Cor Draconis otwarte: ${result.stone.name}.` : 'Nie masz Cor Draconis (surowego).');
  }
  async function openBossAlchemyCor() {
    if (!character) return;
    let outcome: ReturnType<typeof openBossCor> | null = null;
    const next = await updateCharacter(current => {
      outcome = openBossCor(current.inventory);
      return outcome.ok ? { ...current, inventory: outcome.inventory } : current;
    });
    if (next) setCharacter(next);
    const result = outcome as ReturnType<typeof openBossCor> | null;
    setMessage(result?.ok ? `Boss Cor otwarte: ${result.stone.name} (${result.stone.gradeName}).` : 'Nie masz Cor Draconis z bossa.');
  }
  async function equipAlchemyStone(stoneId: string) {
    if (!character) return;
    const next = await updateCharacter(current => {
      const save = current.alchemy ?? emptyAlchemySave(now);
      const alchemy = equipDragonSoul(save, current.inventory, stoneId);
      return alchemy ? { ...current, alchemy } : current;
    });
    if (next) { setCharacter(next); setMessage('Kamień przypisany do odpowiedniego miejsca w kole alchemii.'); }
  }
  async function unequipAlchemyStone(type: Parameters<typeof unequipDragonSoul>[1]) {
    if (!character) return;
    const next = await updateCharacter(current => ({ ...current, alchemy: unequipDragonSoul(current.alchemy ?? emptyAlchemySave(now), type) }));
    if (next) { setCharacter(next); setMessage('Kamień zdjęty z koła alchemii.'); }
  }

  const alchemySave = normalizeAlchemySave(character?.alchemy, now);
  const alchemyFragments = character?.inventory.reduce((sum, item) => sum + (item.vnum === DRAGON_SOUL_FRAGMENT_VNUM ? item.quantity : 0), 0) ?? 0;
  const rawCorCount = character?.inventory.reduce((sum, item) => sum + (item.vnum === RAW_COR_DRACONIS_VNUM ? item.quantity : 0), 0) ?? 0;
  const bossCorCount = character?.inventory.reduce((sum, item) => sum + (item.name === BOSS_COR_DRACONIS_NAME && item.source === 'game-balance' ? item.quantity : 0), 0) ?? 0;
  const dragonSoulApplyLabels: Record<string, string> = {
    MAGIC_ATT_GRADE: 'Atak magiczny', MAGIC_DEF_GRADE: 'Obrona magiczna',
    SKILL_DAMAGE_BONUS: 'Obrażenia umiejętności', SKILL_DEFEND_BONUS: 'Obrona przed umiejętnościami',
    ATT_BONUS: 'Atak', DEF_BONUS: 'Obrona', NORMAL_HIT_DAMAGE_BONUS: 'Obrażenia zwykłych ciosów',
    NORMAL_HIT_DEFEND_BONUS: 'Obrona przed zwykłymi ciosami', MAX_HP: 'Maks. PŻ',
    HP_REGEN: 'Regeneracja PŻ', STEAL_HP: 'Kradzież PŻ', KILL_HP_RECOVER: 'PŻ za zabicie',
    MAX_HP_PCT: 'Maks. PŻ', ATT_BONUS_TO_WARRIOR: 'Atak przeciw Wojownikom',
    ATT_BONUS_TO_ASSASSIN: 'Atak przeciw Ninjom', ATT_BONUS_TO_SURA: 'Atak przeciw Surom',
    ATT_BONUS_TO_SHAMAN: 'Atak przeciw Szamanom', RESIST_WARRIOR: 'Odporność na Wojowników',
    RESIST_ASSASSIN: 'Odporność na Ninje', RESIST_SURA: 'Odporność na Sury',
    RESIST_SHAMAN: 'Odporność na Szamanów', MAX_SP: 'Maks. PE', SP_REGEN: 'Regeneracja PE',
    STEAL_SP: 'Kradzież PE', KILL_SP_RECOVER: 'PE za zabicie', MAX_SP_PCT: 'Maks. PE',
    BLOCK: 'Blok', DODGE: 'Unik', REFLECT_MELEE: 'Odbicie ciosu',
    RESIST_CRITICAL: 'Odporność na cios krytyczny', RESIST_PENETRATE: 'Odporność na przeszycie',
    ATTBONUS_MONSTER: 'Obrażenia przeciw potworom', RESIST_MONSTER: 'Odporność na potwory',
    CRITICAL_PCT: 'Szansa na cios krytyczny (pkt)', PENETRATE_PCT: 'Szansa na przeszycie (pkt)'
  };
  const dragonSoulPercentApplies = new Set([
    'SKILL_DAMAGE_BONUS', 'SKILL_DEFEND_BONUS', 'NORMAL_HIT_DAMAGE_BONUS', 'NORMAL_HIT_DEFEND_BONUS',
    'HP_REGEN', 'STEAL_HP', 'KILL_HP_RECOVER', 'MAX_HP_PCT', 'ATT_BONUS_TO_WARRIOR',
    'ATT_BONUS_TO_ASSASSIN', 'ATT_BONUS_TO_SURA', 'ATT_BONUS_TO_SHAMAN', 'RESIST_WARRIOR',
    'RESIST_ASSASSIN', 'RESIST_SURA', 'RESIST_SHAMAN', 'SP_REGEN', 'STEAL_SP',
    'KILL_SP_RECOVER', 'MAX_SP_PCT', 'BLOCK', 'DODGE', 'REFLECT_MELEE', 'RESIST_CRITICAL',
    'RESIST_PENETRATE', 'ATTBONUS_MONSTER', 'RESIST_MONSTER'
  ]);
  // Keep source attributes visible, but make effects not simulated in PvE explicit to players.
  const dragonSoulInactiveInPveApplies = new Set([
    'SKILL_DEFEND_BONUS',
    'ATT_BONUS_TO_WARRIOR', 'ATT_BONUS_TO_ASSASSIN', 'ATT_BONUS_TO_SURA',
    'ATT_BONUS_TO_SHAMAN', 'RESIST_WARRIOR', 'RESIST_ASSASSIN', 'RESIST_SURA', 'RESIST_SHAMAN'
  ]);
  const formatDragonSoulApply = (apply: { type: string; value: number }) =>
    `${dragonSoulApplyLabels[apply.type] ?? apply.type} +${apply.value}${dragonSoulPercentApplies.has(apply.type) ? '%' : ''}${dragonSoulInactiveInPveApplies.has(apply.type) ? ' (nieaktywne w PvE)' : ''}`;
  const equippedAlchemyStone = (type: typeof DRAGON_SOUL_TYPES[number]['type']) => {
    const id = alchemySave.equippedStoneIds[type];
    return character?.inventory.find(item => item.id === id);
  };
  const progress = character ? (isAtLevelCap(character.level) ? 100 : Math.min(100, character.exp / expNeededFor(character.level) * 100)) : 0;
  const effectiveMaxHp = character ? Math.max(1, character.maxHp + characterBonuses(character).maxHp) : 1;
  const effectiveMaxMp = character ? Math.max(1, character.maxMp + characterBonuses(character).maxMp) : 1;
  const activeBossRecord = character?.activeBossFight ? bosses.find(b => b.id === character.activeBossFight?.bossId) : undefined;
  const enemyMaxHp = character ? Math.max(1, character.activeBossFight ? (activeBossRecord?.hp ?? character.activeBossFight.bossHp) : (character.targetMob?.hp ?? (34 + character.level * 13))) : 1;
  const enemyCurrentHp = character ? Math.max(0, Math.min(enemyMaxHp, character.activeBossFight ? character.activeBossFight.bossHp : character.combatState.enemyHp)) : 0;
  const enemyHpPercent = enemyCurrentHp / enemyMaxHp * 100;
  const enemyName = character?.activeBossFight ? (activeBossRecord?.name ?? 'Boss') : (character?.targetMob?.name ?? 'Konstrukt treningowy');
  const specializationTheme = character ? ({ body: 'warrior', mental: 'warrior', weapon: 'sura', 'black-magic': 'sura', dragon: 'shaman', healer: 'shaman', blade: 'ninja', archer: 'ninja' } as Record<string, string>)[character.specializationId] ?? 'warrior' : 'warrior';
  const latestEvents = useMemo(() => character?.battleLog.slice(-8).reverse() ?? [], [character?.battleLog]);
  const filteredItems = useMemo(() => {
    const q = catalogQuery.trim().toLocaleLowerCase('pl-PL');
    return protoItems.filter(item => isAvailableItemData(item) && (!equipableOnly || (!!character && canEquipItemData(item, character.classId, character.level))) && (!q || item.name?.toLocaleLowerCase('pl-PL').includes(q) || String(item.id).includes(q) || item.type.toLowerCase().includes(q))).slice(0, 60);
  }, [protoItems, catalogQuery, equipableOnly, character?.classId, character?.level]);
  const refinementCandidates: { item: ProtoItem; next: ProtoItem | null; chain: ProtoItem[]; issue: string | null }[] = character
    ? [...new Set([
        ...character.inventory.filter(entry => entry.quantity > 0 && typeof entry.vnum === 'number').map(entry => entry.vnum as number),
        ...Object.values(character.equipment ?? {}).filter((item): item is EquippedItem => item !== null && item !== undefined).map(item => item.vnum)
      ])].flatMap(vnum => {
        const item = protoItems.find(row => row.id === vnum);
        if (!item || !hasRefinePath(item)) return [];
        const chain: ProtoItem[] = [item];
        const visited = new Set<number>([item.id]);
        let cursor: ProtoItem | undefined = item;
        let issue: string | null = null;
        while (cursor && typeof cursor.refine === 'number' && cursor.refine > 0 && cursor.refine !== cursor.id && typeof cursor.refineSet === 'number' && cursor.refineSet > 0) {
          const current: ProtoItem = cursor;
          if (visited.has(current.refine as number)) { issue = 'Wykryto cykl w łańcuchu VNUM'; break; }
          const nextItem: ProtoItem | undefined = protoItems.find(row => row.id === current.refine && row.type === current.type);
          if (!nextItem) { issue = `Brak zgodnego docelowego VNUM ${current.refine} w prototypie`; break; }
          chain.push(nextItem);
          visited.add(nextItem.id);
          cursor = nextItem;
          if (chain.length >= 64 && hasRefinePath(cursor)) { issue = 'Łańcuch przekracza 64 poziomy — wymaga audytu'; break; }
        }
        return [{ item, next: chain[1] ?? null, chain, issue }];
      })
    : [];
  const mobCombatReadiness = useMemo(() => {
    const requiredFields = ['hp', 'damageMin', 'damageMax', 'defense', 'exp', 'goldMin', 'goldMax'] as const;
    const isCombatMob = (mob: ProtoMob) =>
      (mob.type === 'MONSTER' || mob.type === 'STONE') && mob.rank !== 'BOSS' && mob.rank !== 'KING';
    const isComplete = (mob: ProtoMob) => requiredFields.every(field =>
      Number.isSafeInteger(mob[field]) && (mob[field] as number) >= 0
    );
    return {
      huntable: protoMobs.filter(mob => isCombatMob(mob) && isComplete(mob)).length,
      incomplete: protoMobs.filter(mob => isCombatMob(mob) && !isComplete(mob)).length
    };
  }, [protoMobs]);
  const recommendedHunts = useMemo(() => view === 'polowanie' && character
    ? rankHuntTargets(character, protoMobs.filter(mob =>
      (mob.type === 'MONSTER' || mob.type === 'STONE') && mob.rank !== 'BOSS' && mob.rank !== 'KING'
    )).slice(0, 5)
    : [], [view, character, protoMobs]);
  // Stage 14: misje przypięte do lokacji w zakładce Walka (saga, zadanie poboczne, zlecenie łowieckie).
  const combatMissions = useMemo<LocationMission[]>(() => {
    if (!character) return [];
    const rows: LocationMission[] = [];
    const story = STORY_QUESTS.find(row => row.id === character.storyQuests?.activeQuestId);
    if (story?.targetMobId !== undefined) rows.push({ mobId: story.targetMobId, title: story.title, mobName: story.targetMobName ?? protoMobs.find(mob => mob.id === story.targetMobId)?.name ?? '' });
    const side = SIDE_QUESTS.find(row => row.id === character.sideQuests?.activeQuestId);
    if (side) rows.push({ mobId: side.targetMobId, title: side.title, mobName: side.targetMobName });
    const hunt = character.huntQuests?.active;
    if (hunt) rows.push({ mobId: hunt.mobId, title: `Polowanie: ${hunt.mobName}`, mobName: hunt.mobName });
    return rows;
  }, [character?.storyQuests?.activeQuestId, character?.sideQuests?.activeQuestId, character?.huntQuests?.active, protoMobs]);
  /** Stage 14: „Walcz na żywo” — grupa 3 przeciwników z 1–3 wybranych rodzajów i wznowienie auto walki. */
  async function startLiveHunt(mobs: ProtoMob[]) {
    if (!character || !mobs.length) return;
    const busy = activityBlocker(character, 'hunt', isMetinId);
    if (busy) { setMessage(busy); return; }
    const invalid = mobs.find(mob => mob.type !== 'MONSTER' && mob.type !== 'STONE');
    if (invalid) { setMessage('Można wybrać wyłącznie potwory lub kamienie Metin.'); return; }
    const incomplete = mobs.find(mob => mob.hp === null || mob.damageMin === null || mob.damageMax === null || mob.defense === null || mob.exp === null || mob.goldMin === null || mob.goldMax === null);
    if (incomplete) { setMessage(`${incomplete.name ?? 'Ten potwór'} nie ma kompletnych statystyk walki w źródłowym prototypie.`); return; }
    const targets = mobs.slice(0, HUNT_GROUP_MAX_KINDS).map(mob => hydrateMobCombatTarget({ id: mob.id, name: mob.name ?? `Potwór ${mob.id}`, level: mob.level, hp: mob.hp!, damageMin: mob.damageMin!, damageMax: mob.damageMax!, defense: mob.defense!, exp: mob.exp!, goldMin: mob.goldMin!, goldMax: mob.goldMax! }, mob));
    const group = createHuntGroup(targets);
    if (!group) return;
    const startedAt = Date.now();
    // Postać z 0 PŻ pije Czerwone Mikstury do 100% przed walką (decyzja właściciela 19.12.2026); bez mikstur odradza się jak dotąd.
    const next = await updateCharacter(current => { const ready = prepareHpForFight(current, startedAt); return { ...ready, autoCombat: true, targetMob: group.targetMob, huntGroup: group.huntGroup, combatState: { ...ready.combatState, enemyHp: group.targetMob.hp, playerClock: 0, enemyClock: 0, skillClock: 0, enemyRegenClock: 0, poisonSeconds: 0, burnSeconds: 0, slowSeconds: 0, stunSeconds: 0, effectClock: 0 }, lastSimulatedAt: startedAt }; });
    if (next) setCharacter(next);
    const names = targets.map(target => target.name);
    setMessage(`Walka z grupą ${HUNT_GROUP_SIZE} przeciwników: ${huntGroupSlots(targets.length).map(slot => names[slot]).join(', ')}.`);
  }
  // Stage 15: bossowie posortowani po poziomie; domyślnie tylko w zasięgu poziomu postaci (przełącznik „Wszyscy”).
  const usableBosses = useMemo(() => bosses
    .filter(b => isBossNameUsable(b.name) && ['MONSTER','STONE'].includes(protoMobs.find(m => m.id === Number(b.id))?.type ?? ''))
    .sort((a, b) => (a.level ?? 0) - (b.level ?? 0)), [bosses, protoMobs]);
  const scopedBosses = character ? usableBosses.filter(b => bossScope === 'all' || bossFitsLevel(b.level, character.level) || character.activeBossFight?.bossId === b.id) : [];
  // Stage 18: lokacje świata (te same co w zakładce Walka), Kolekcja Odkrywcy, cele i tytuły — wyłącznie z istniejących danych.
  const fightableBosses = useMemo(() => bosses.filter(b => isBossNameUsable(b.name) && ['MONSTER','STONE'].includes(protoMobs.find(m => m.id === Number(b.id))?.type ?? '')), [bosses, protoMobs]);
  const worldLocations = useMemo(() => wikiCatalog.maps ? buildCombatLocations(wikiCatalog.maps as WikiMapRecord[], protoMobs, fightableBosses) : [], [wikiCatalog.maps, protoMobs, fightableBosses]);
  const bossIdSet = useMemo(() => new Set(fightableBosses.map(b => Number(b.id))), [fightableBosses]);
  const discovery = useMemo(() => character ? buildDiscoveryCollection({ character, locations: worldLocations, mobs: protoMobs, bosses: fightableBosses, maps: (wikiCatalog.maps ?? []) as WikiMapRecord[], npcs: (wikiCatalog.npcs ?? []) as WikiMapRecord[] }) : null, [character, worldLocations, protoMobs, fightableBosses, wikiCatalog.maps, wikiCatalog.npcs]);
  const discoveryProgress = useMemo(() => discovery ? collectionProgress(discovery) : null, [discovery]);
  const explorerGoals = useMemo(() => discoveryProgress ? buildExplorerGoals(discoveryProgress, character?.discovery?.claimedGoalIds ?? []) : [], [discoveryProgress, character?.discovery?.claimedGoalIds]);
  const collectionReady = !!wikiCatalog.maps && !!wikiCatalog.npcs && protoMobs.length > 0;
  // Stage 18: % całej kolekcji zapamiętany w zapisie, żeby osiągnięcia kolekcji działały także w silniku (offline).
  useEffect(() => {
    if (!collectionReady || !discoveryProgress || !character) return;
    const percent = discoveryProgress.all.percent;
    if ((character.discovery?.collectionPercent ?? 0) >= percent) return;
    void updateCharacter(current => (current.discovery?.collectionPercent ?? 0) >= percent ? current : { ...current, discovery: { ...(current.discovery ?? { mobKills: {}, npcIds: [] }), collectionPercent: percent } }).then(next => { if (next) setCharacter(next); });
  }, [collectionReady, discoveryProgress?.all.percent, character?.id, character?.discovery?.collectionPercent]);
  const equippedTitle = titleForId(character?.titleId);
  const bestiaryMobs = useMemo(() => character ? filterBestiary(protoMobs, bestiaryFilters, catalogQuery, character, bossIdSet, worldLocations) : [], [protoMobs, bestiaryFilters, catalogQuery, character, bossIdSet, worldLocations]);
  const bestiaryDiscovered = useMemo(() => character ? protoMobs.filter(mob => bestiaryKindOf(mob, bossIdSet) !== 'other' && isMobDiscovered(character, mob.id)).length : 0, [protoMobs, character, bossIdSet]);
  const bestiaryTotal = useMemo(() => protoMobs.filter(mob => bestiaryKindOf(mob, bossIdSet) !== 'other').length, [protoMobs, bossIdSet]);
  const huntContracts = useMemo(() => character
    ? buildHuntContracts(character.level, protoMobs, character.huntQuests?.completedIds ?? [])
    : [], [character?.level, character?.huntQuests?.completedIds, protoMobs]);
  const filteredWikiQuests = useMemo(() => {
    const q = catalogQuery.trim().toLocaleLowerCase('pl-PL');
    return (wikiCatalog.quests ?? []).filter(row => !q || row.name.toLocaleLowerCase('pl-PL').includes(q) || row.id.toLowerCase().includes(q)).slice(0, 60);
  }, [wikiCatalog.quests, catalogQuery]);
  const filteredWikiMaps = useMemo(() => {
    const q = catalogQuery.trim().toLocaleLowerCase('pl-PL');
    return (wikiCatalog.maps ?? []).filter(row => !q || row.name.toLocaleLowerCase('pl-PL').includes(q) || row.id.toLowerCase().includes(q) || String(row.normalized?.empire ?? '').toLocaleLowerCase('pl-PL').includes(q)).slice(0, 60);
  }, [wikiCatalog.maps, catalogQuery]);
  const filteredWikiMonsters = useMemo(() => {
    const q = catalogQuery.trim().toLocaleLowerCase('pl-PL');
    return (wikiCatalog.monsters ?? []).filter(row => {
      if (!q) return true;
      const searchable = [row.name, row.id, JSON.stringify(row.normalized ?? {})]
        .join(' ').toLocaleLowerCase('pl-PL');
      return searchable.includes(q);
    }).slice(0, 60);
  }, [wikiCatalog.monsters, catalogQuery]);
  const filteredWikiItems = useMemo(() => {
    const q = catalogQuery.trim().toLocaleLowerCase('pl-PL');
    const seen = new Set<string>();
    return (wikiCatalog.items ?? []).filter(item => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      if (/^(ksi[eę]ga|opaska) zapomnienia$/i.test(item.name.trim())) return false;
      return !q || item.name.toLocaleLowerCase('pl-PL').includes(q) || item.id.toLowerCase().includes(q);
    }).slice(0, 60);
  }, [wikiCatalog.items, catalogQuery]);
  const filteredWikiNpcs = useMemo(() => {
    const q = catalogQuery.trim().toLocaleLowerCase('pl-PL');
    return (wikiCatalog.npcs ?? []).filter(row => !q || row.name.toLocaleLowerCase('pl-PL').includes(q) || row.id.toLowerCase().includes(q)).slice(0, 40);
  }, [wikiCatalog.npcs, catalogQuery]);
  const filteredWikiSkills = useMemo(() => {
    const q = catalogQuery.trim().toLocaleLowerCase('pl-PL');
    return (wikiCatalog.skills ?? []).filter(row => !q || row.name.toLocaleLowerCase('pl-PL').includes(q) || row.id.toLowerCase().includes(q) || String(row.normalized?.class ?? '').toLocaleLowerCase('pl-PL').includes(q)).slice(0, 40);
  }, [wikiCatalog.skills, catalogQuery]);
  const wikiWeaponsAndArmors = useMemo(() => [...(wikiCatalog.weapons ?? []), ...(wikiCatalog.armors ?? [])].filter(row => {
    const q = catalogQuery.trim().toLocaleLowerCase('pl-PL');
    return !q || row.name.toLocaleLowerCase('pl-PL').includes(q) || row.id.toLowerCase().includes(q);
  }).slice(0, 60), [wikiCatalog.weapons, wikiCatalog.armors, catalogQuery]);
  // Stage 12: akcje przedmiotów współdzielone przez Plecak i usługi NPC (Kowal, Ewolucje, Alchemik) — ta sama logika, bez dublowania kodu.
  function refineAction(item: InventoryEntry) {
    if (!character || !item.vnum) return null;
    const proto = protoItemById.get(item.vnum);
    if (!(hasRefinePath(proto) && protoItems.some(row => row.id === proto.refine && row.type === proto.type) && refineStep(effectiveRefineLevel(item.name, item.refineLevel)))) return null;
    const recipe = resolveRefineRecipe(refineRecipes, proto.refineSet, effectiveRefineLevel(item.name, item.refineLevel));
    return recipe ? <><button className="secondary-button" disabled={character.yang < recipe.yangCost} onClick={() => void refineInventoryItem(item.id)}>Ulepsz +{effectiveRefineLevel(item.name, item.refineLevel) + 1} · {recipe.successChance}% · {recipe.yangCost.toLocaleString('pl-PL')} Yang{recipe.idleFallback ? '' : ' + materiały'} · porażka niszczy</button>{protectiveScrollButtons(item, proto, recipe)}</> : null;
  }
  /** Ulepszanie ze zwojem posiadanym w plecaku (Zwój Błogosławieństwa, Podręcznik Kowala, Zwój Boga Smoków…). */
  function protectiveScrollButtons(item: InventoryEntry, proto: NonNullable<ReturnType<typeof protoItemById.get>>, recipe: NonNullable<ReturnType<typeof resolveRefineRecipe>>) {
    if (!character) return null;
    const level = effectiveRefineLevel(item.name, item.refineLevel);
    const lower = level > 0 && protoItems.filter(row => row.refine === proto.id && row.type === proto.type).length === 1;
    const seen = new Set<number>();
    return character.inventory.filter(scroll => scroll.id !== item.id && scroll.vnum && refineScrollKindFromProto(protoItemById.get(scroll.vnum))).map(scroll => {
      if (seen.has(scroll.vnum!)) return null;
      seen.add(scroll.vnum!);
      const scrollProto = protoItemById.get(scroll.vnum!);
      const kind = refineScrollKindFromProto(scrollProto)!;
      const rule = resolveRefineScrollRule(kind, { refineLevel: level, baseSuccessChance: recipe.successChance, hasDowngradeTarget: lower, memoRequiredLevel: typeof scrollProto?.values?.[1] === 'number' ? scrollProto.values[1] as number : undefined, targetKind: proto.type === 'ITEM_METIN' ? 'metin' : 'item' });
      if (!rule.valid) return null;
      const failure = rule.failure === 'destroy' ? 'porażka niszczy' : rule.failure === 'downgrade' ? 'porażka: −1 poziom' : 'porażka: bez zmian';
      return <button key={scroll.id} className="secondary-button" disabled={character.yang < recipe.yangCost} onClick={() => void useRefineScroll(item.id, scroll.id)}>Ulepsz z: {scroll.name} · {rule.successChance}% · {failure}</button>;
    });
  }
  function evolveActions(item: InventoryEntry) {
    if (!character || !item.vnum || effectiveRefineLevel(item.name, item.refineLevel) !== 9) return null;
    const options = evolutionOptionsFor(protoItemById.get(item.vnum), protoItemById);
    if (!options.length) return null;
    return <>{options.map(evo => <button key={evo.target.id} className="primary-button" disabled={character.level < evo.recipe.minCharacterLevel || character.yang < evo.recipe.yangCost} title={evo.recipe.source} onClick={() => void evolveItem(item.id, evo.target.id)}>Przerób u {evo.recipe.npc} → {evo.target.name}{character.level < evo.recipe.minCharacterLevel ? ` (od poz. ${evo.recipe.minCharacterLevel})` : ''}</button>)}</>;
  }
  function extractAction(item: InventoryEntry) {
    if (!item.vnum) return null;
    const ex = energyExtractionFor(protoItemById.get(item.vnum));
    return ex && item.expiresAt === undefined ? <button className="secondary-button" onClick={() => void extractEnergy(item.id)}>Rozbij u Alchemika · {ex.chance}% · {ex.shards}× Odłamek Energii</button> : null;
  }
  const backpackItems = character?.inventory.filter(item => item.quantity > 0 && item.vnum) ?? [];
  const smithCandidates = view === 'kowal' ? backpackItems.filter(item => refineAction(item) !== null) : [];
  const evolutionCandidates = view === 'ewolucje' ? backpackItems.filter(item => evolveActions(item) !== null) : [];
  const extractionCandidates = view === 'alchemik' ? backpackItems.filter(item => extractAction(item) !== null) : [];

  // Stage 12: dane Pulpitu (podsumowania, powiadomienia, badge).
  const achievementSummary = useMemo(() => {
    if (!character) return { unlocked: 0, claimable: 0 };
    const save = syncedAchievementSave(character);
    const claimed = new Set(save.claimedIds ?? []);
    const claimedItems = new Set(save.claimedItemIds ?? []);
    return { unlocked: save.unlockedIds.length, claimable: save.unlockedIds.filter(id => !claimed.has(id) || !claimedItems.has(id)).length };
  }, [character]);
  const farmStats = useMemo(() => {
    const targetId = character?.targetMob?.id;
    if (!character || targetId === undefined) return null;
    return rankHuntTargets(character, protoMobs.filter(mob => mob.id === targetId))[0] ?? null;
  }, [character, protoMobs]);
  const readyBossCount = character ? bosses.filter(boss => isBossNameUsable(boss.name) && isBossCombatDataValid(boss) && canFightBoss(character, boss, now)).length : 0;
  const dashboardAlerts = useMemo(() => {
    if (!character) return [];
    const bio = character.biologist ?? emptyBiologistSave();
    const bioTask = BIOLOGIST_TASKS.find(row => row.id === bio.taskId) ?? BIOLOGIST_TASKS.find(row => !bio.completedTaskIds.includes(row.id) && (!row.requiresTaskId || bio.completedTaskIds.includes(row.requiresTaskId)));
    const bioVnum = bioTask && bio.taskId === bioTask.id && bio.awaitingCompletionItem ? bioTask.completionItemVnum : bioTask?.itemVnum;
    const bioAvailable = bioVnum ? character.inventory.find(item => item.vnum === bioVnum)?.quantity ?? 0 : 0;
    const storySave = character.storyQuests ?? emptyStoryQuestSave();
    const skills = skillsForSpecialization(character.specializationId);
    const canSpendSkill = character.level >= 5 && skills.some(skill => { const row = skillProgressFor(character, skill); return row.mastery === 'basic' && row.basicPoints < BASIC_SKILL_POINT_CAP; });
    return buildDashboardAlerts({
      statusPoints: character.statusPoints,
      spendableSkillPoints: canSpendSkill ? character.skillPoints : 0,
      claimableAchievements: achievementSummary.claimable,
      explorerRewards: claimableExplorerGoals(explorerGoals).length,
      lootSessionUnits: character.lootSession?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0,
      pendingStoryDecision: Boolean(storySave.pendingDecisionId),
      storyQuestToAccept: !storySave.activeQuestId && Boolean(currentStoryQuest(storySave, character.level)),
      sideQuestToAccept: !character.sideQuests?.activeQuestId && Boolean(currentSideQuest(character.sideQuests ?? emptySideQuestSave(), character.level, storySave.decisions ?? {})),
      biologistReady: Boolean(bioTask) && character.level >= (bioTask?.levelRequired ?? Infinity) && biologistCooldownLeft(bio, now) <= 0 && bioAvailable > 0,
      chestsToOpen: character.inventory.reduce((sum, item) => sum + (item.name === 'Skrzynia Zwierzaka' || item.vnum === DEMON_TOWER_REAPER_CHEST_VNUM ? item.quantity : 0), 0),
      corsToOpen: rawCorCount + bossCorCount,
      hpPotionThreshold: hpPotionThreshold(character),
      hpPotionStock: hpPotionStock(character.inventory),
      autoCombat: character.autoCombat,
      busy: Boolean(character.expedition || character.activeBossFight || character.demonTower?.status === 'active')
    });
  }, [character, now, achievementSummary, rawCorCount, bossCorCount]);
  const tabBadges = badgeCounts(dashboardAlerts);
  const questTabBadges = buildQuestTabBadges(dashboardAlerts);
  const viewBadges = dashboardAlerts.reduce<Partial<Record<View, number>>>((acc, alert) => ({ ...acc, [alert.view]: (acc[alert.view] ?? 0) + 1 }), {});
  const avatarSkill = character ? skillsForSpecialization(character.specializationId)[0] : undefined;
  const avatarClassName = character ? classes.find(row => row.id === character.classId)?.name : undefined;
  const classAvatar = avatarClassName && artUrl('classes', avatarClassName) ? <ArtPic kind="classes" name={avatarClassName} size={64} className="avatar-art" /> : avatarSkill ? <SkillIcon skill={avatarSkill} size="lg" /> : null;
  const activityLabel = !character ? '' : character.activeBossFight ? `${characterActivity(character, isMetinId) === 'metin' ? 'Metin' : 'Boss'}: ${enemyName}` : character.expedition ? `Wyprawa · ${now >= character.expedition.endsAt ? 'rozliczanie' : formatDuration(Math.ceil((character.expedition.endsAt - now) / 1000))}` : character.demonTower?.status === 'active' ? 'Wieża Demonów' : character.autoCombat ? enemyName : 'Walka wstrzymana';
  const showCreate = !character || creatingCharacter;
  return <main className={`app-shell${showCreate ? '' : ' has-nav'}`}>
    {showCreate && <header className="topbar"><div className="brand-mark" aria-hidden="true">SC</div><div><div className="brand-title">STONES <span>CHRONICLES</span></div><div className="brand-sub">IDLE MMORPG</div></div><div className={`connection ${online?'online':'offline'}`}>{online?'ONLINE':'OFFLINE'}</div></header>}
    {showCreate || !character ? <>
      <section className="hero compact-hero"><div className="eyebrow">JEDNOOSOBOWE IDLE MMORPG</div><h1>Twoja legenda<br/><em>zaczyna się tutaj.</em></h1><p>Automatyczna walka, wyprawy i postęp offline. Twój świat pozostaje z Tobą.</p></section>
      <section className="panel create-panel"><div className="section-kicker">PIERWSZE KROKI</div><h2>Stwórz bohatera</h2><label className="field-label" htmlFor="hero-name">Nazwa postaci</label><input id="hero-name" value={name} onChange={e=>setName(e.target.value)} maxLength={18} placeholder="Wpisz nazwę..." />
      <div className="section-kicker spaced">WYBIERZ KLASĘ</div><div className="class-grid">{classes.map(c=><button key={c.id} className={`class-card ${classId===c.id?'selected':''}`} onClick={()=>setClassId(c.id)}><span className="class-icon">{artUrl('classes', c.name) ? <ArtPic kind="classes" name={c.name} size={56} /> : skillsForSpecialization(c.specs[0].id)[0] ? <SkillIcon skill={skillsForSpecialization(c.specs[0].id)[0]} size="lg" /> : null}</span><strong>{c.name}</strong><small>{c.description}</small></button>)}</div>
      <div className="section-kicker spaced">SPECJALIZACJA</div><div className="spec-row">{selectedClass.specs.map(s=><button key={s.id} className={`spec-button ${specId===s.id?'selected':''}`} onClick={()=>setSpecId(s.id)}>{s.name}</button>)}</div><div className="muted tiny">{specializationBonuses({ specializationId: specId }).description} Premie: +{specializationBonuses({ specializationId: specId }).attack} ataku, +{specializationBonuses({ specializationId: specId }).defense} obrony, +{specializationBonuses({ specializationId: specId }).maxHp} HP. To autorski balans gry.</div>
      <button className="primary-button" onClick={createCharacter}>Rozpocznij przygodę <span>→</span></button>{character ? <button className="secondary-button create-cancel" onClick={() => setCreatingCharacter(false)}>Wróć do postaci {character.name}</button> : null}<p className="muted tiny">Postać i postęp będą zapisywane lokalnie na tym iPhonie.</p>
    </section>
    </> : <>
      <StatusBar icon={classAvatar} name={character.name} title={equippedTitle?.name} subtitle={`${classes.find(c=>c.id===character.classId)?.name ?? ''} · ${classes.find(c=>c.id===character.classId)?.specs.find(s=>s.id===character.specializationId)?.name ?? ''}`} level={character.level} hp={character.hp} maxHp={effectiveMaxHp} mp={character.mp} maxMp={effectiveMaxMp} expPercent={progress} yang={fmt(character.yang)} autoCombat={character.autoCombat || !!character.expedition || !!character.activeBossFight} activity={activityLabel} onOpen={() => openView('karta')} onSettings={() => openView('ustawienia')} />
      <SubTabs key={mainTab} tab={mainTab} active={view} badges={viewBadges} onSelect={openView} />
      {lootSummaryOpen && character.lootSession?.items.length ? <LootSummaryPanel session={character.lootSession} character={character} protoItemById={protoItemById} onSell={(requests) => void sellFromInventory(requests, true).then(() => setLootSummaryOpen(false))} onKeepAll={() => void closeLootSummary()} onHide={() => setLootSummaryOpen(false)} /> : null}

      {view==='pulpit' && <div className="dashboard">
        <section className="panel dash-card dash-status">
          {/* Stage 16: imię, poziom, PŻ/PE/EXP, Yang i stan walki są stale w pasku postaci — tu tylko to, czego tam nie ma. */}
          <div className="section-kicker">POSTAĆ · STATYSTYKI BOJOWE</div>
          <div className="stat-grid dash-stats dash-mini"><div><small>ATAK</small><strong>{fmt(character.attack + characterBonuses(character).attack)}</strong></div><div><small>OBRONA</small><strong>{fmt(character.defense + characterBonuses(character).defense)}</strong></div><div><small>POKONANI</small><strong>{fmt(character.kills)}</strong></div></div>
          {isAtLevelCap(character.level) ? <p className="muted tiny">Poziom maksymalny ({MAX_CHARACTER_LEVEL}) — potwory nie dają już EXP.</p> : null}
          <div className="dash-actions"><button className="secondary-button" onClick={() => openView('karta')}>Postać{character.statusPoints > 0 ? ` · ${character.statusPoints} pkt` : ''}</button><button className="secondary-button" onClick={() => openView('plecak')}>Ekwipunek</button></div>
        </section>

        <section className="panel dash-card dash-activity">
          <div className="section-kicker">AKTUALNA AKTYWNOŚĆ</div>
          {character.activeBossFight ? <><h2 className="art-heading"><ArtPic kind="mobs" name={enemyName} size={44} />{enemyName}</h2><div className="enemy-hp-label"><span>ZDROWIE BOSSA</span><b>{fmt(enemyCurrentHp)} / {fmt(enemyMaxHp)}</b></div><div className="enemy-hp-track"><i style={{width:`${enemyHpPercent}%`}} /></div><p className="muted tiny">Pojedynek trwa także offline.</p><button className="primary-button" onClick={() => openView('bossowie')}>Otwórz walkę z bossem</button></>
          : character.expedition ? <><h2 className="art-heading"><ItemPic vnum={27988} size={36} />{character.expedition.name}</h2><p className="muted">{now >= character.expedition.endsAt ? 'Oczekiwanie na rozliczenie' : 'Pozostało: ' + formatDuration(Math.ceil((character.expedition.endsAt-now)/1000))} · auto walka wstrzymana na czas wyprawy.</p><button className="primary-button" onClick={() => openView('wyprawy')}>Otwórz wyprawy</button></>
          : character.demonTower?.status === 'active' ? <><h2 className="art-heading"><ArtPic kind="maps" name="Wieża Demonów" size={44} fallbackVnum={30300} />Wieża Demonów</h2><p className="muted">Trwa przejście Wieży — piętro {(character.demonTower.stageIndex ?? 0) + 1} z 9.</p><button className="primary-button" onClick={() => openView('wieza')}>Otwórz Wieżę</button></>
          : <><h2 className="art-heading"><ArtPic kind="mobs" name={character.targetMob?.name} size={44} fallbackVnum={10} />{character.autoCombat ? '' : 'Ⅱ '}{enemyName}</h2><div className="enemy-hp-label"><span>{character.targetMob ? `POZ. ${character.targetMob.level ?? '—'}` : 'TRENING'}</span><b>{fmt(enemyCurrentHp)} / {fmt(enemyMaxHp)}</b></div><div className="enemy-hp-track"><i style={{width:`${enemyHpPercent}%`}} /></div>
            <div className="dash-actions"><button className={`secondary-button ${character.autoCombat ? '' : 'attention'}`} onClick={toggleAuto}>{character.autoCombat ? 'Ⅱ Wstrzymaj' : '▶ Wznów walkę'}</button><button className="secondary-button" onClick={() => openView('polowanie')}>Otwórz walkę</button></div></>}
        </section>

        <section className="panel dash-card dash-alerts">
          <div className="section-kicker">WYMAGA UWAGI · {dashboardAlerts.length}</div>
          {dashboardAlerts.length ? <ul className="alert-list">{dashboardAlerts.map(alert => <li key={alert.id} className={`alert-item ${alert.tone}`}><span className="alert-text"><ItemPic vnum={alert.tone === 'reward' ? 30300 : alert.tone === 'warning' ? 27001 : 22000} size={26} />{alert.text}</span><button className="secondary-button" onClick={() => { if (alert.special === 'loot-summary') setLootSummaryOpen(true); openView(alert.view); }}>{alert.actionLabel} →</button></li>)}</ul> : <p className="muted tiny">Wszystko pod kontrolą — brak nagród do odebrania i spraw wymagających decyzji.</p>}
        </section>

        <section className="panel dash-card dash-farm">
          <div className="section-kicker">STATYSTYKI FARMY</div>
          <h2>{character.targetMob ? character.targetMob.name : 'Trening'}</h2>
          {farmStats ? <div className="stat-grid dash-stats"><div><small>EXP / MIN</small><strong>{isAtLevelCap(character.level) ? 'MAX' : fmt(farmStats.expPerMinute)}</strong></div><div><small>YANG / MIN</small><strong>{fmt(farmStats.yangPerMinute)}</strong></div><div><small>CZAS ZABICIA</small><strong>≈ {Math.ceil(farmStats.estimatedKillSeconds)} s</strong></div><div><small>BEZPIECZEŃSTWO</small><strong className={farmStats.sustainable ? 'ok-text' : 'warning-text'}>{farmStats.sustainable ? 'bezpieczny' : 'ryzyko'}</strong></div></div>
            : <p className="muted tiny">{character.targetMob ? 'Szacunki pojawią się po wczytaniu danych potwora.' : 'Konstrukt treningowy nie daje łupów. Wybierz cel polowania, aby zdobywać EXP, Yang i przedmioty.'}</p>}
          <p className="muted tiny">Łupy z bieżącej sesji: {fmt(character.lootSession?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0)} szt. · Offline łącznie: {formatDuration(character.totalOfflineSeconds)}</p>
          <button className="secondary-button" onClick={() => openView('polowanie')}>{character.targetMob ? 'Zmień cel polowania' : 'Wybierz cel polowania'}</button>
        </section>

        <PlayerGuidancePanel character={character} mobsById={guidanceMobs} onHuntTarget={huntFromGuidance} onOpenTab={(next: GuidanceTab)=>openView(VIEW_FOR_GUIDANCE_TAB[next])} />

        <section className="panel dash-card dash-progress">
          <div className="section-kicker">POSTĘP</div>
          <div className="stat-grid dash-stats"><div><small>SAGA</small><strong>{character.storyQuests?.completedIds.length ?? 0}/{STORY_QUESTS.length}</strong></div><div><small>OSIĄGNIĘCIA</small><strong>{achievementSummary.unlocked}/{ACHIEVEMENTS.length}</strong></div><div><small>BIOLOG</small><strong>{character.biologist?.completedTaskIds.length ?? 0}/{BIOLOGIST_TASKS.length}</strong></div><div><small>WIEŻA · RUNY</small><strong>{character.demonTower?.completedRuns ?? 0}</strong></div><div><small>BOSSOWIE POKONANI</small><strong>{fmt(Object.values(character.bossVictories ?? {}).reduce((sum, value) => sum + value, 0))}</strong></div><div><small>BOSSOWIE GOTOWI</small><strong>{readyBossCount}</strong></div></div>
        </section>

        <section className="panel dash-card dash-events">
          <div className="section-kicker">OSTATNIE ZDARZENIA</div>
          {latestEvents.length ? latestEvents.slice(0, 5).map((e,i)=><div className={`log-entry ${e.kind}`} key={`${e.at}-${i}`}><span className="log-icon">{LOG_ICON[e.kind] ? <ItemPic vnum={LOG_ICON[e.kind]!} size={20} /> : '·'}</span><p>{plainLogText(e.text)}</p></div>) : <p className="muted">Brak wydarzeń.</p>}
          <button className="secondary-button" onClick={() => openView('polowanie')}>Pełny dziennik walki</button>
        </section>

        <section className="panel dash-card dash-shortcuts">
          <div className="section-kicker">SKRÓTY</div>
          <div className="shortcut-grid">{([['bossowie',30300,'Bossowie'],['wieza',70009,'Wieża'],['wyprawy',27988,'Wyprawy'],['handlarz',27001,'Handlarz'],['kowal',25040,'Kowal'],['biolog',30006,'Biolog'],['alchemia',50255,'Alchemia'],['questy',30001,'Questy']] as [View,number,string][]).map(([id,vnum,label]) => <button key={id} className="shortcut" onClick={() => openView(id)}><ItemPic vnum={vnum} size={34} />{label}</button>)}</div>
        </section>
      </div>}

      {view==='karta' && (() => { const cls = classes.find(c=>c.id===character.classId); return <CharacterStatsPanel character={character} now={now} avatar={classAvatar} className={cls?.name ?? ''} specName={cls?.specs.find(s=>s.id===character.specializationId)?.name ?? ''} maxHp={effectiveMaxHp} maxMp={effectiveMaxMp} expPercent={progress} activity={activityLabel} atLevelCap={isAtLevelCap(character.level)} onAllocate={key => void allocateStatus(key)}
        footer={<div className="dash-actions"><button className="secondary-button" onClick={() => openView('umiejetnosci')}>Umiejętności{character.skillPoints > 0 ? ` · ${character.skillPoints} pkt` : ''}</button><button className="secondary-button" onClick={() => openView('kompani')}>Kompani i bonusy</button></div>} />; })()}
      {view==='umiejetnosci' && <SkillsPanel character={character} now={now} specName={classes.find(c=>c.id===character.classId)?.specs.find(s=>s.id===character.specializationId)?.name ?? ''} onPoint={id => void allocateSkillPoint(id)} onBook={id => void readSkillBook(id)} onStone={id => void readSpiritStone(id)} />}
      {view==='kompani' && <section className="panel"><div className="section-kicker">KOMPANI I BONUSY CZASOWE</div><h2>Kompani i bonusy</h2>{(() => { const buffs = (character.timedExpeditionBuffs ?? []).filter(buff => !companionForId(buff.id) && Number.isFinite(buff.expiresAt) && buff.expiresAt > now); return buffs.length ? <div className="notice"><div className="section-kicker">AKTYWNE BONUSY CZASOWE · {buffs.length}</div>{buffs.map(buff => <div key={buff.id}><b>{buff.name}</b><p className="muted tiny">Pozostały czas: {formatDuration(Math.ceil((buff.expiresAt-now)/1000))}</p><span className="tiny">+{buff.maxHp.toLocaleString('pl-PL')} maks. PŻ · +{buff.monsterDamagePercent}% obrażeń przeciwko potworom</span></div>)}</div> : null; })()} {(() => { const pets = (character.timedExpeditionBuffs ?? []).filter(buff => companionForId(buff.id) && buff.expiresAt > now); return pets.length ? <div className="notice pet-companion-card"><div className="section-kicker">KOMPANI · {pets.length} · DZIAŁA JEDEN NARAZ</div>{pets.map(pet => { const definition = companionForId(pet.id)!; const active = effectiveCompanionId(character, now) === pet.id; return <div key={pet.id}><b className="art-inline"><ArtPic kind="pets" name={definition.name} size={40} />{definition.name}{active ? ' · AKTYWNY' : ''}</b><p className="muted tiny">Pozostały czas: {formatDuration(Math.ceil((pet.expiresAt-now)/1000))}</p><span className="tiny">{definition.description}</span>{!active && <div><button className="secondary-button" onClick={() => void chooseActiveCompanion(pet.id)}>Ustaw jako aktywnego</button></div>}</div>; })}</div> : <div className="notice pet-companion-card"><div className="section-kicker">KOMPANI</div><b className="art-inline"><ArtPic kind="pets" name="Boczuś" size={28} />Brak aktywnego kompana</b><p className="muted tiny">Skrzynie Zwierzaka można zdobyć jako dodatkową nagrodę z wypraw. Łączna szansa na dowolnego kompana wynosi {(PET_CHEST_TOTAL_DROP_CHANCE*100).toLocaleString('pl-PL')}% na skrzynię.</p>{COMPANIONS.map(pet => <small key={pet.id} className="muted tiny art-inline"><ArtPic kind="pets" name={pet.name} size={22} />{pet.name}: {(pet.dropChance*100).toLocaleString('pl-PL')}% · {pet.description}</small>)}</div>; })()}</section>}
      {view==='osiagniecia' && <section className="panel achievement-journal">
          <div className="section-kicker">OSIĄGNIĘCIA · KRONIKA BOHATERA</div>
          <h2>Dokonania</h2>
          <p className="muted">Twoje czyny są zapisywane na stałe. Osiągnięcia odblokowują się automatycznie, a nagrody EXP i Yang trafiają do postaci tylko raz.</p>
          {(() => {
            // Stage 11A: warunki spełnione przed dodaniem osiągnięcia (stary zapis) są widoczne od razu, bez czekania na zabicie potwora.
            const save = syncedAchievementSave(character);
            const unlocked = new Set(save.unlockedIds);
            const claimed = new Set(save.claimedIds ?? []);
            const claimedItems = new Set(save.claimedItemIds ?? []);
            const categories = ['Walka','Postęp','Odkrywanie','Łowca'] as const;
            return <>
              <div className="stat-grid"><div><small>ODKRYTE</small><strong>{save.unlockedIds.length}/{ACHIEVEMENTS.length}</strong></div><div><small>DO ODKRYCIA</small><strong>{ACHIEVEMENTS.length-save.unlockedIds.length}</strong></div><div><small>NAGRODY</small><strong>{fmt(ACHIEVEMENTS.filter(row=>claimed.has(row.id)).reduce((sum,row)=>sum+row.rewardYang,0))} Yang</strong></div></div>
              {ACHIEVEMENTS.some(row=>unlocked.has(row.id)&&(!claimed.has(row.id)||!claimedItems.has(row.id))&&!row.weaponChoice) ? <button className="primary-button achievement-claim-all" onClick={()=>void claimAllAchievementRewards()}>Odbierz wszystkie dostępne nagrody</button> : null}
              <InnerTabs label="Kategorie osiągnięć" tabs={categories.map(id => ({ id, label: id }))} active={achievementCategory} onSelect={setAchievementCategory} badges={Object.fromEntries(categories.map(category => [category, ACHIEVEMENTS.filter(row => row.category === category && unlocked.has(row.id) && (!claimed.has(row.id) || (row.rewardItems?.length && !claimedItems.has(row.id)))).length]))} />
              {categories.filter(category => category === achievementCategory).map(category => {
                const rows = ACHIEVEMENTS.filter(row=>row.category===category);
                return <div className="achievement-category" key={category}>
                  <div className="section-kicker spaced">{category.toUpperCase()}</div>
                  <div className="achievement-grid">
                    {rows.map(row => {
                      const done = unlocked.has(row.id);
                      const progress = achievementProgress(row, character);
                      const target = row.rule.kind === 'sideQuest' ? 1 : row.rule.value;
                      return <div className={`achievement-card ${done?'is-unlocked':''}`} key={row.id}>
                        <div className={`achievement-icon${done ? ' done' : ''}`}>{row.rewardItems?.[0] ? <ItemPic vnum={row.rewardItems[0].vnum} size={36} /> : <ItemPic vnum={1} size={36} />}</div>
                        <div className="achievement-copy"><strong>{row.secret && !done ? 'Sekretne osiągnięcie' : row.title}</strong><p>{row.secret && !done ? 'Odkryj ukryty epilog jednej z głównych decyzji.' : row.description}</p><small>{done?(claimed.has(row.id)&&claimedItems.has(row.id)?'NAGRODA ODEBRANA':claimed.has(row.id)?'PRZEDMIOTY DO ODBIORU':'ODKRYTO'): `${fmt(Math.min(progress,target))} / ${fmt(target)}`} · nagroda: {row.rewardExp > 0 ? `${expRewardText(character.level, row.rewardExp, fmt)} · ` : ''}+{fmt(row.rewardYang)} Yang</small>{row.rewardItems?.length ? <div className="item-grid compact" role="list" aria-label="Przedmioty w nagrodzie">{row.rewardItems.map(item=><ItemIcon key={item.vnum} size="sm" name={item.name} proto={protoItemById.get(item.vnum)} vnum={item.vnum} quantity={item.quantity} details={['Nagroda za osiągnięcie']} />)}</div> : null}{row.weaponChoice && !(done && (!claimed.has(row.id)||!claimedItems.has(row.id))) ? <div className="item-grid compact" role="list" aria-label="Broń do wyboru">{achievementWeaponChoices(row.id,character.classId).map(option=><ItemIcon key={option.id} size="sm" name={option.name} proto={protoItemById.get(option.vnum)} vnum={option.vnum} details={['Broń do wyboru — jedna z kilku']} />)}</div> : null}{!done ? <div className="mini-track"><i style={{width:`${Math.min(100,progress/target*100)}%`}} /></div> : (!claimed.has(row.id)||!claimedItems.has(row.id)) ? row.weaponChoice ? <><small className="achievement-item-preview">Wybierz broń — dotknij ikony:</small><div className="item-grid compact" role="list" aria-label="Wybór broni">{achievementWeaponChoices(row.id,character.classId).map(option=><ItemIcon key={option.id} size="sm" name={option.name} proto={protoItemById.get(option.vnum)} vnum={option.vnum} actions={<button className="primary-button" onClick={()=>void claimAchievementReward(row.id,option.id)}>Wybierz tę broń</button>} />)}</div></> : <button className="primary-button achievement-claim" onClick={()=>void claimAchievementReward(row.id)}>{claimed.has(row.id)?'Odbierz przedmioty':'Odbierz nagrodę'}</button> : null}</div>
                      </div>;
                    })}
                  </div>
                </div>;
              })}
            </>;
          })()}
        </section>}

      {view==='osiagniecia' && <section className="panel" aria-label="Tytuły kosmetyczne">
        <Fold title={`Tytuły kosmetyczne · ${discoveryProgress ? TITLES.filter(t => isTitleUnlocked(t, character, discoveryProgress)).length : 0} / ${TITLES.length}`} kicker="KOLEKCJA TYTUŁÓW" defaultOpen>
          <p className="muted tiny">Tytuł jest wyświetlany przy imieniu postaci. Tytuły są wyłącznie kosmetyczne — nie dają bonusów do obrażeń, PŻ, EXP, Yang ani dropu. Odblokowują się za istniejące osiągnięcia i postęp Kolekcji Odkrywcy.</p>
          <div className="title-current"><span>Obecny tytuł: <strong>{equippedTitle?.name ?? 'brak'}</strong></span>{equippedTitle ? <button className="secondary-button" onClick={() => void chooseTitle(null)}>Zdejmij tytuł</button> : null}</div>
          {!collectionReady && <p className="muted tiny">Ładowanie danych świata — tytuły kolekcji pojawią się po wczytaniu map i NPC.</p>}
          {TITLE_CATEGORIES.map(category => <div key={category}><div className="section-kicker spaced">{category.toUpperCase()}</div><div className="boss-list">{TITLES.filter(t => t.category === category).map(t => { const open = !!discoveryProgress && isTitleUnlocked(t, character, discoveryProgress); const worn = character.titleId === t.id; return <div className={`boss-row title-row ${open ? '' : 'undiscovered'}`} key={t.id}><div><strong>{t.name}</strong><small>{titleRequirement(t, Object.fromEntries(DISCOVERY_CATEGORIES.map(row => [row.id, row.label])))}</small></div>{worn ? <span className="status-pill live">Noszony</span> : <button className="secondary-button" disabled={!open} onClick={() => void chooseTitle(t.id)}>{open ? 'Wybierz' : 'Zablokowany'}</button>}</div>; })}</div></div>)}
        </Fold>
      </section>}
      {view==='plecak' && <>
        {!lootSummaryOpen && character.lootSession?.items.length ? <div className="notice loot-session-bar"><b className="art-inline"><ItemPic vnum={30093} size={22} />Łupy z sesji walki: {character.lootSession.items.reduce((sum, item) => sum + item.quantity, 0)} szt.</b> <button className="secondary-button" onClick={() => setLootSummaryOpen(true)}>Podsumowanie i sprzedaż</button></div> : null}
        <section className="panel"><div className="section-kicker">TWÓJ DOBYTEK</div><h2>Wyposażenie</h2>
          <div className="section-kicker spaced">ZAŁOŻONE WYPOSAŻENIE</div><p className="muted tiny">Dotknij slotu, aby zobaczyć przedmiot, zdjąć go lub założyć pasujący z plecaka.</p><div className="paperdoll" role="group" aria-label="Założone wyposażenie">{PAPERDOLL_LAYOUT.map(cell => { const slot = equipmentSlots.find(row => row.id === cell.slot)!; return <div key={slot.id} className={`pd-slot${cell.tall ? ' tall' : ''}${character.equipment?.[slot.id] ? '' : ' empty'}`} style={{ gridColumn: cell.col, gridRow: cell.tall ? `${cell.row} / span 2` : `${cell.row}` }}>{(() => { const item = character.equipment?.[slot.id]; const available = character.inventory.filter(entry => entry.quantity > 0 && entry.vnum && protoItems.some(proto => proto.id === entry.vnum && slotForItem(proto) === slot.id && canEquipItemData(proto, character.classId, character.level))); const slotKind = SLOT_ART[slot.id]; if (!item) return <ItemIcon key={slot.id} name={`${slot.label}: puste miejsce`} artKind={slotKind} blank details={[available.length ? `W plecaku pasuje: ${available.length} szt.` : 'Brak pasującego przedmiotu w plecaku']} actions={available.length > 0 ? <button className="secondary-button" onClick={() => void equipItem(available[0].id)}>Załóż: {available[0].name}</button> : undefined} />; const itemProto = protoItems.find(proto => proto.id === item.vnum); const level = effectiveRefineLevel(item.name, item.refineLevel); return <ItemIcon key={slot.id} name={item.name} proto={itemProto} vnum={item.vnum} artKind={itemProto ? undefined : slotKind} refineLevel={level} details={[slot.label, ...item.applies.map(apply => applyLabel(apply.type) + ': +' + apply.value), item.sockets?.length ? `Kamienie Duszy: ${item.sockets.map(stone => stone.name).join(', ')}` : null, hasRefinePath(itemProto) ? 'Ulepszanie odbywa się w plecaku — zdejmij przedmiot.' : null]} actions={<button className="secondary-button" onClick={() => void unequipItem(slot.id)}>Zdejmij</button>} />; })()}{slot.id === 'weapon' && character.equipment?.weapon ? <WeaponSkinAura skinId={character.weaponSkinId} /> : null}<span className="pd-label">{slot.label}</span></div>; })}</div>
          <Fold title="Bonusy wyposażenia" kicker="PODSUMOWANIE"><div className="notice">Bonusy wyposażenia: +{equipmentBonuses(character).attack} ataku · +{equipmentBonuses(character).defense} obrony · +{equipmentBonuses(character).maxHp} maks. HP · +{equipmentBonuses(character).maxMp} maks. MP · +{equipmentBonuses(character).magicAttack} ataku magicznego · +{equipmentBonuses(character).magicDefense} obrony magicznej · +{equipmentBonuses(character).dodge} uniku · +{Math.min(100, equipmentBonuses(character).blockChance)}% bloku · +{Math.min(100, equipmentBonuses(character).stunChance)}% ogłuszenia · {metin2CombatChance(equipmentBonuses(character).criticalChance)}% krytyka z ekwipunku · {metin2CombatChance(equipmentBonuses(character).penetrateChance)}% przebicia z ekwipunku · {equipmentApplyResistance(character, 'APPLY_RESIST_MAGIC')}% odporności na magię · {equipmentApplyResistance(character, 'APPLY_RESIST_BOW')}% odporności na łuki · {equipmentApplyResistance(character, 'APPLY_POISON_REDUCE')} pkt redukcji trucizny.{equipmentBossBonusSummary(character).length>0&&<><br/>Bonusy na bossów: {equipmentBossBonusSummary(character).join(' · ')}</>}.</div></Fold>
        </section>
        <section className="panel"><div className="section-kicker">PLECAK · {splitAlchemyInventory(character.inventory).backpack.length} POZYCJI</div><h2>Plecak</h2><p className="muted tiny">Dotknij przedmiotu, aby go założyć, ulepszyć, otworzyć lub sprzedać.</p>
          {splitAlchemyInventory(character.inventory).backpack.length ? (() => { const ordered = sortInventoryForView(splitAlchemyInventory(character.inventory).backpack, invSort, vnum => vnum ? protoItemById.get(vnum) : undefined); const pages = pageCount(ordered.length); const page = Math.min(invPage, pages - 1); const visible = pageSlice(ordered, page); const plan = selectionPlan(); return <div className="inv-board"><div className="inv-pages" role="tablist" aria-label="Strony plecaka">{Array.from({ length: pages }, (_, index) => <button key={index} role="tab" aria-selected={index === page} className={index === page ? 'active' : ''} onClick={() => setInvPage(index)}>{pageLabel(index)}</button>)}</div><div className={`inv-grid mode-${invMode}`} role="list" aria-label={`Plecak — strona ${pageLabel(page)}`}>{visible.map(item=>{const itemProto = protoItems.find(proto => proto.id === item.vnum); const hasRefinementLevel = itemProto?.type === 'ITEM_WEAPON' || itemProto?.type === 'ITEM_ARMOR'; return <ItemIcon key={item.id} selected={invMode === 'select' && invSelected.has(item.id)} locked={lockedIds.has(item.id)} dimmed={invMode === 'select' && !sellableNow(item)} onTap={invMode === 'select' ? () => { if (sellableNow(item)) setInvSelected(prev => toggleId(prev, item.id)); else setMessage(lockedIds.has(item.id) ? 'Przedmiot jest zablokowany — odblokuj go, aby sprzedać.' : 'Tego przedmiotu nie można sprzedać.'); } : invMode === 'lock' ? () => toggleLock(item.id) : undefined} name={hasRefinementLevel ? itemDisplayName(item.name, item.refineLevel) : item.name} proto={itemProto} vnum={item.vnum} quantity={item.quantity} refineLevel={hasRefinementLevel ? effectiveRefineLevel(item.name, item.refineLevel) : 0} details={[item.sockets?.length ? `Kamienie Duszy: ${item.sockets.map(stone => stone.name).join(', ')}` : null, ...(itemProto?.applies ?? []).filter(apply => apply.type !== 'APPLY_NONE' && Number(apply.value) !== 0).slice(0, 4).map(apply => `${applyLabel(apply.type)}: +${apply.value}`)]} actions={<>{item.name === 'Skrzynia Zwierzaka' && <button className="secondary-button" onClick={() => void openCompanionChest(item.id)}>Otwórz skrzynię</button>}{item.vnum === DEMON_TOWER_REAPER_CHEST_VNUM && <button className="secondary-button" onClick={() => void openDemonTowerChest(item.id)}>Otwórz szkatułkę</button>}{item.vnum && (() => { const proto = protoItems.find(row => row.id === item.vnum); return <>{proto && canEquipItemData(proto, character.classId, character.level) && <button className="secondary-button" onClick={() => void equipItem(item.id)}>Załóż</button>}{proto && hasTimedEquipmentDuration(proto) && <small className="muted">Kostium czasowy — {item.expiresAt ? `pozostało ${formatDuration(Math.max(0, Math.floor((item.expiresAt - now) / 1000)))}` : 'licznik ruszy przy pierwszym założeniu'}.</small>}{refineAction(item)}{evolveActions(item)}{extractAction(item)}{lockedIds.has(item.id) && <small className="muted">Zablokowany — odblokuj w trybie „Zablokuj”, aby sprzedać.</small>}{shopSellPrice(proto) > 0 && isSellableEntry(character, item) && !lockedIds.has(item.id) && <button className="secondary-button" onClick={() => { if (!confirmSellSocketed(item)) return; void sellInventoryEntry(item.vnum!, item.quantity, item.id); }}>Sprzedaj ×{item.quantity} · {fmt(shopSellPrice(proto) * item.quantity)} Yang</button>}</>; })()}</>} />; })}{Array.from({ length: INVENTORY_PAGE_SIZE - visible.length }, (_, index) => <span key={`empty-${index}`} className="inv-empty" aria-hidden="true" />)}</div>{invMode === 'select' ? <div className="inv-selbar"><span>Zaznaczono <b>{plan.units.toLocaleString('pl-PL')}</b> szt. · <b>{fmt(plan.yang)}</b> Yang</span><button className="secondary-button" disabled={!invSelected.size} onClick={() => setInvSelected(new Set())}>Wyczyść</button><button className="primary-button inv-sell" disabled={!plan.requests.length} onClick={() => void sellSelected()}>Sprzedaj</button></div> : null}{invMode !== 'view' ? <p className="muted tiny inv-hint">{invMode === 'select' ? 'Dotknij przedmiotów do sprzedaży. Zablokowane i niesprzedawalne są przygaszone.' : 'Dotknij przedmiotu, aby go zablokować lub odblokować. Zablokowanych nie sprzedasz w plecaku. Blokady są zapisane na tym urządzeniu.'}</p> : null}<div className="inv-actions"><button onClick={() => { const next: InventorySort = invSort === 'type' ? 'acquired' : 'type'; setInvSort(next); saveSortMode(next); setInvPage(0); }}>Sortuj<small>{invSort === 'type' ? 'wg rodzaju' : 'wg zdobycia'}</small></button><button className={invMode === 'select' ? 'active' : ''} aria-pressed={invMode === 'select'} onClick={() => { setInvSelected(new Set()); setInvMode(invMode === 'select' ? 'view' : 'select'); }}>Zaznacz<small>{invMode === 'select' ? 'zakończ' : 'sprzedaż'}</small></button><button className={invMode === 'lock' ? 'active' : ''} aria-pressed={invMode === 'lock'} onClick={() => { setInvSelected(new Set()); setInvMode(invMode === 'lock' ? 'view' : 'lock'); }}>Zablokuj<small>{invMode === 'lock' ? 'zakończ' : `${lockedIds.size} zablok.`}</small></button></div></div>; })() : <div className="empty-state"><ItemPic vnum={30093} size={48} /><strong>Plecak jest pusty.</strong><p>Wyrusz na polowanie na potwora z tabelą dropu, aby zdobywać przedmioty.</p></div>}
        </section>
      </>}
      {view==='kamienie' && <section className="panel"><SoulStonePanel character={character} protoById={soulStoneProtoById} onSocket={(stoneId, target) => void socketStone(stoneId, target)} /></section>}
      {view==='alchemia' && <section className="panel"><div className="section-kicker">SMOCZA ALCHEMIA · COR DRACONIS</div><h2>Alchemia Smoczych Kamieni</h2>
        <div className="notice">Misja Moc Smoczego Oka odblokowuje się na poziomie 30. Potwory i wyprawy mogą dać Odłamki Smoczego Kamienia (VNUM 30270), które nie mają terminu ważności. Od poziomu 30 każde 10 zebranych odłamków automatycznie zamienia się w surowy Cor Draconis — bez limitu dobowego. Bossowie gwarantowanie upuszczają specjalny Cor, który daje losowy kamień klasy Szlifowanej lub wyższej. Szanse klas Cor z bossów to autorski balans Idle: 60% Szlifowany, 30% Rzadki, 9% Antyczny, 1% Legendarny.</div>
        <div className="stat-grid"><div><small>ODŁAMKI</small><strong>{fmt(alchemyFragments)}</strong></div><div><small>PRZELICZNIK</small><strong>10 → 1 COR</strong></div><div><small>COR DRACONIS</small><strong>{fmt(rawCorCount)}</strong></div><div><small>AKTYWNE KAMIENIE</small><strong>{Object.values(alchemySave.equippedStoneIds).filter(Boolean).length} / 6</strong></div></div>
        <div className="skill-actions"><button className="secondary-button" disabled={rawCorCount < 1} onClick={() => void openAlchemyCor()}>Otwórz surowy Cor · {rawCorCount}</button><button className="secondary-button" disabled={bossCorCount < 1} onClick={() => void openBossAlchemyCor()}>Otwórz Cor z bossa · {bossCorCount}</button></div>
        <p className="muted tiny">Odłamki są bezterminowe. Każde 10 sztuk automatycznie zamienia się w 1 Cor Draconis od poziomu 30, bez limitu dobowego.</p>
        <div className="section-kicker spaced">KOŁO SMOCZEJ ALCHEMII</div><AlchemyWheel caption="Każdy kolor gniazda to inny kamień: biały — Diament, czerwony — Rubin, zielony — Jadeit, niebieski — Szafir, pomarańczowy — Granat, czarny — Onyks (fioletowe gniazdo Ametystu nie występuje w tej wersji gry). Dotknij gniazda, aby zobaczyć bonusy lub zdjąć kamień." renderSlot={type => { const definition = DRAGON_SOUL_TYPES.find(row => row.type === type)!; const item = equippedAlchemyStone(type); const stone = dragonSoulStoneForVnum(item?.vnum); const label = definition.apply === 'INT' ? 'INT' : definition.apply === 'STR' ? 'SIŁ' : definition.apply === 'DEX' ? 'ZR' : definition.apply === 'CON' ? 'WIT' : definition.apply === 'MAX_HP' ? 'maks. PŻ' : 'maks. PE'; return item ? <ItemIcon name={item.name} vnum={item.vnum} details={[definition.name, stone?.gradeName ?? null, `Stały bonus: +${dragonSoulBonusValue(definition.value, stone?.grade ?? 0, stone?.step ?? 0, stone?.strength ?? 0)} ${label}`, stone && stone.grade >= 3 ? `+${dragonSoulBonusValue(10, stone.grade)}% odporności` : null]} actions={<button className="secondary-button" onClick={() => void unequipAlchemyStone(type)}>Zdejmij</button>} /> : <ItemIcon name={`${definition.name}: puste gniazdo`} blank details={['Załóż kamień z listy „Twoje Smocze Kamienie” poniżej.']} />; }} /><Fold title="Bonusy gniazd" kicker="SZCZEGÓŁY"><div className="boss-list">{DRAGON_SOUL_TYPES.map(definition => { const item = equippedAlchemyStone(definition.type); const stone = dragonSoulStoneForVnum(item?.vnum); return <div className="boss-row" key={definition.type}><div><strong>{definition.name}</strong><small>{item ? `${stone?.gradeName ?? 'Kamień'} · VNUM ${item.vnum} · x${item.quantity}` : 'Puste miejsce'}</small>{item ? <><small>Stały bonus: +{dragonSoulBonusValue(definition.value, stone?.grade ?? 0, stone?.step ?? 0, stone?.strength ?? 0)} {definition.apply === 'INT' ? 'INT' : definition.apply === 'STR' ? 'SIŁ' : definition.apply === 'DEX' ? 'ZR' : definition.apply === 'CON' ? 'WIT' : definition.apply === 'MAX_HP' ? 'maks. PŻ' : 'maks. PE'}</small>{stone && stone.grade >= 3 && <small>+{dragonSoulBonusValue(10, stone.grade)}% odporności na {({ice:'Lód',fire:'Ogień',wind:'Wiatr',earth:'Ziemię',lightning:'Błyskawice',dark:'Mrok'} as Record<string,string>)[definition.resistance]}</small>}</> : <small>Brak kamienia — brak bonusu</small>}</div>{item && <button className="secondary-button" onClick={() => void unequipAlchemyStone(definition.type)}>Zdejmij</button>}</div>})}</div></Fold>
        <div className="section-kicker spaced">EKWIPUNEK ALCHEMII</div><p className="muted tiny">Smocze Kamienie i Odłamki Smoczego Kamienia trafiają tutaj, a nie do plecaka. Dotknij przedmiotu, aby zobaczyć szczegóły.</p>
        {(() => { const items = splitAlchemyInventory(character.inventory).alchemy; const cells = Math.max(15, Math.ceil(items.length / 5) * 5); return <div className="inv-board alchemy-board"><div className="inv-grid" role="list" aria-label="Ekwipunek alchemii">{items.map(item => { const stone = dragonSoulStoneForVnum(item.vnum); const equipped = !!stone && alchemySave.equippedStoneIds[stone.type] === item.id; return <ItemIcon key={item.id} name={item.name} vnum={item.vnum} proto={item.vnum ? protoItemById.get(item.vnum) : undefined} quantity={item.quantity} selected={equipped} details={[stone ? `${stone.gradeName} · ${DRAGON_SOUL_TYPES.find(row => row.type === stone.type)?.name ?? ''}` : `Odłamek — co ${DRAGON_SOUL_FRAGMENTS_PER_COR} szt. powstaje Cor Draconis`, equipped ? 'Założony w kole alchemii' : null]} actions={stone ? (equipped ? <button className="secondary-button" onClick={() => void unequipAlchemyStone(stone.type)}>Zdejmij</button> : <button className="secondary-button" onClick={() => void equipAlchemyStone(item.id)}>Załóż</button>) : undefined} />; })}{Array.from({ length: cells - items.length }, (_, index) => <span key={`empty-${index}`} className="inv-empty" aria-hidden="true" />)}</div></div>; })()}
        <div className="section-kicker spaced">TWOJE SMOCZE KAMIENIE</div>
        {character.inventory.filter(item => dragonSoulStoneForVnum(item.vnum)).length ? <div className="boss-list">{character.inventory.filter(item => dragonSoulStoneForVnum(item.vnum)).map(item => { const stone = dragonSoulStoneForVnum(item.vnum); if (!stone) return null; const isEquipped = alchemySave.equippedStoneIds[stone.type] === item.id; const protectedStoneIds = Object.values(alchemySave.equippedStoneIds); const sameStepCount = dragonSoulRefineAvailable(character.inventory, item.id, sameDragonSoulStep, protectedStoneIds); const sameClassCount = dragonSoulRefineAvailable(character.inventory, item.id, sameDragonSoulClass, protectedStoneIds); const gradeRule = DRAGON_SOUL_GRADE_REFINE_RULES.find(rule => rule.input === stone.grade); const stepRule = DRAGON_SOUL_STEP_REFINE_RULES.find(rule => rule.input === stone.step); return <div className="boss-row stone-row" key={item.id}><div><strong className="art-inline">{item.vnum ? <ItemPic vnum={item.vnum} size={28} /> : null}{item.name}</strong><small>{stone.typeName} · {stone.gradeName} · krok {stone.step + 1} · wzmocnienie +{stone.strength} · VNUM {item.vnum} · x{item.quantity}</small>{dragonSoulAdditionalAppliesForStone(stone.type, stone.grade, item.dragonSoulAdditionalApplies ?? []).length ? <small>Dodatkowe atrybuty: {dragonSoulAdditionalAppliesForStone(stone.type, stone.grade, item.dragonSoulAdditionalApplies ?? []).map(formatDragonSoulApply).join(' · ')}</small> : <small>Dodatkowe atrybuty: brak</small>}{stone.nextVnum && <small>Następna klasa VNUM: {dragonSoulStoneForVnum(stone.nextVnum)?.name}</small>}{gradeRule && <small>Klasa: {gradeRule.needCount} kam. · {gradeRule.fee.toLocaleString('pl-PL')} Yang · szansa {gradeRule.successChance}% · porażka: −{gradeRule.failureLoss} kam. ({sameClassCount}/{gradeRule.needCount})</small>}{stepRule && <small>Szlif: {stepRule.needCount} kam. · {stepRule.fee.toLocaleString('pl-PL')} Yang · szansa {stepRule.successChance}% · porażka: −{stepRule.failureLoss} kam. ({sameStepCount}/{stepRule.needCount})</small>}</div>{isEquipped ? <button className="secondary-button" onClick={() => void unequipAlchemyStone(stone.type)}>Zdejmij</button> : <button className="secondary-button" onClick={() => void equipAlchemyStone(item.id)}>Załóż</button>}{gradeRule && <button className="secondary-button" disabled={sameClassCount < gradeRule.needCount || character.yang < gradeRule.fee || isEquipped} onClick={() => void refineAlchemyGrade(item.id)}>Ulepsz klasę</button>}{stepRule && <button className="secondary-button" disabled={sameStepCount < stepRule.needCount || character.yang < stepRule.fee || isEquipped} onClick={() => void refineAlchemyStep(item.id)}>Ulepsz szlif</button>}{canRefineDragonSoulStrength(stone) && DRAGON_SOUL_STRENGTH_MATERIALS.map(rule => { const materialCount = character.inventory.filter(material => material.vnum === rule.vnum && Number.isSafeInteger(material.quantity) && material.quantity > 0 && (material.expiresAt === undefined || (Number.isFinite(material.expiresAt) && material.expiresAt > now)) && (material.refineLevel ?? 0) === 0 && !material.dragonSoulAdditionalApplies?.length).reduce((sum, material) => sum + material.quantity, 0); const chance = rule.chances[stone.strength]; return <button key={rule.vnum} className="secondary-button" disabled={materialCount < 1 || character.yang < rule.fee || isEquipped} onClick={() => void refineAlchemyStrength(item.id, rule.vnum)}>Wzmocnij {rule.name.replace(' Smocza Fasola','')} · {chance}%</button>; })}</div>})}</div> : <div className="empty-state"><ItemPic vnum={50255} size={48} /><strong>Nie masz jeszcze Smoczych Kamieni.</strong><p>Zbieraj odłamki, wymieniaj je na Cor Draconis i otwieraj skrzynie.</p></div>}
        <div className="section-kicker spaced">PODSTAWOWE BONUSY SUROWYCH KAMIENI</div><div className="stat-grid">{DRAGON_SOUL_TYPES.map(definition => <div key={definition.type}><small>{definition.name.toUpperCase()}</small><strong>+{definition.value} {definition.apply === 'INT' ? 'INT' : definition.apply === 'STR' ? 'SIŁ' : definition.apply === 'DEX' ? 'ZR' : definition.apply === 'CON' ? 'WIT' : definition.apply === 'MAX_HP' ? 'PŻ' : 'PE'}</strong></div>)}</div>
        <p className="muted tiny">Każdy kamień umieszczony w slocie alchemii działa stale i bezterminowo — nie wymaga aktywacji koła ani odświeżania czasu. Ulepszone kamienie również pozostają aktywne bez limitu czasu. Obsługiwane są klasy, kroki i wzmocnienia. Kamień legendarny zawsze otrzymuje pełny zestaw bonusów AdditionalApplys właściwy dla swojego rodzaju; starsze kamienie legendarne również wyświetlają i aktywują komplet.</p>
      </section>}
      {view==='wyglad' && <section className="panel"><div className="section-kicker spaced">WYGLĄD BRONI · NAKŁADKI KOSMETYCZNE</div>
        <div className="skin-current"><WeaponSkinLook skinId={character.weaponSkinId} weaponVnum={character.equipment?.weapon?.vnum} size={96} /><div><strong>Nakładka na broń</strong><small>{weaponSkinForId(character.weaponSkinId)?.name ?? 'Brak założonej nakładki'}</small><small className="muted">{character.equipment?.weapon ? `Podgląd na Twojej broni: ${character.equipment.weapon.name}.` : 'Załóż broń, aby zobaczyć nakładkę na niej.'} Nakładka zmienia wyłącznie wygląd — nie dodaje obrażeń ani bonusów.</small>{character.weaponSkinId && <button className="secondary-button" onClick={() => void equipWeaponSkin(null)}>Zdejmij</button>}</div></div>
        <div className="boss-list">{WEAPON_SKINS.map(skin => { const unlocked = isWeaponSkinUnlocked(skin.id, character.level, character.achievements?.unlockedIds); const selected = character.weaponSkinId === skin.id; return <div className={`boss-row skin-card${unlocked ? '' : ' locked'}`} key={skin.id}><div className="skin-row"><span className="skin-row-look"><WeaponSkinLook skinId={skin.id} weaponVnum={character.equipment?.weapon?.vnum} size={64} />{skin.artMob && artUrl('mobs', skin.artMob) ? <ArtPic kind="mobs" name={skin.artMob} size={26} className="skin-boss-badge" /> : null}</span><strong>{skin.name}</strong><small>{skin.description}</small><small>{unlocked ? 'Odblokowana' : (skin.unlockLevel > 0 ? 'Wymagany poziom ' + skin.unlockLevel : 'Wymagane osiągnięcie') + (skin.unlockAchievementId ? ': ' + (ACHIEVEMENTS.find(row => row.id === skin.unlockAchievementId)?.title ?? skin.unlockAchievementId) : '')}</small></div><div>{unlocked && <button className="secondary-button" disabled={selected} onClick={() => void equipWeaponSkin(skin.id)}>{selected ? 'Założona' : 'Załóż'}</button>}</div></div>; })}</div></section>}

      {view==='polowanie' && <>
        {(character.activeBossFight || character.expedition || character.demonTower?.status === 'active') && <div className="notice activity-lock" role="status"><strong>Polowanie wstrzymane.</strong> {activityBlocker(character, 'hunt', isMetinId)} Postać prowadzi jedną walkę naraz: boss, Kamień Metin, wyprawa, Wieża Demonów albo polowanie na potworach. Wybrana grupa wróci do walki po zakończeniu.</div>}
        <CombatLocationsPanel character={character} mobs={protoMobs} bosses={bosses.filter(b => isBossNameUsable(b.name) && ['MONSTER','STONE'].includes(protoMobs.find(m => m.id === Number(b.id))?.type ?? ''))} wikiMaps={wikiCatalog.maps as WikiMapRecord[] | undefined} missions={combatMissions} protoItemById={protoItemById} now={now} onHunt={mobs => startLiveHunt(mobs)} onBossFight={boss => void beginBossFight(boss)} />
        <section className="panel"><div className="section-kicker">AUTO WALKA</div><h2>Aktualna walka</h2>
          <div className={`enemy-card theme-${specializationTheme} ${character.activeBossFight ? 'boss-enemy' : ''}`} aria-label="Aktualny przeciwnik">
            <div className="enemy-card-top"><div><span className="section-kicker">{character.activeBossFight ? 'POJEDYNEK Z BOSSEM' : 'AKTUALNY CEL'}</span><strong>{enemyName}</strong><small>{character.activeBossFight ? 'Walka specjalna' : character.targetMob ? `Poziom ${character.targetMob.level ?? '—'} · VNUM ${character.targetMob.id}` : 'Trening · przeciwnik testowy'}</small></div><ArtPic kind="mobs" name={enemyName} size={72} fallbackVnum={10} className="enemy-portrait" /></div>
            <div className="enemy-hp-label"><span>ZDROWIE PRZECIWNIKA</span><b>{fmt(enemyCurrentHp)} / {fmt(enemyMaxHp)}</b></div>
            <div className="enemy-hp-track"><i style={{width: `${enemyHpPercent}%`}} /></div>
            <div className="enemy-hp-foot"><span>{Math.ceil(enemyHpPercent)}% PŻ</span><span>{character.autoCombat ? 'WALKA AKTYWNA' : 'WALKA WSTRZYMANA'}</span></div>
          </div>
          <HuntGroupStrip character={character} />
          <div className="exp-line"><span>DOŚWIADCZENIE</span><b>{isAtLevelCap(character.level) ? `Poziom maksymalny (${MAX_CHARACTER_LEVEL})` : `${fmt(character.exp)} / ${fmt(expNeededFor(character.level))} EXP`}</b></div><div className="progress-track"><span style={{width:`${progress}%`}}/></div>
          <div className="combat-controls"><button className={`primary-button ${character.autoCombat?'active-combat':''}`} onClick={toggleAuto}>{character.autoCombat?'Ⅱ Wstrzymaj auto walkę':'▶ Wznów auto walkę'}</button></div>
          <div className="combat-summary"><span>Pokonani: <b>{fmt(character.kills)}</b></span><span>Offline: <b>{formatDuration(character.totalOfflineSeconds)}</b></span></div><div className="combat-effects">{(character.activeBossFight?.poisonSeconds ?? character.combatState.poisonSeconds ?? 0)>0&&<span className="effect poison"><SkillIcon skill={{ id: 'mw:2762', name: 'Trująca Chmura', icon: '', role: 'attack' }} size="sm" />Trucizna · {character.activeBossFight?.poisonSeconds ?? character.combatState.poisonSeconds}s</span>}{(character.activeBossFight?.burnSeconds ?? character.combatState.burnSeconds ?? 0)>0&&<span className="effect burn"><SkillIcon skill={{ id: 'mw:229', name: 'Ogniste Uderzenie', icon: '', role: 'attack' }} size="sm" />Ogień · {character.activeBossFight?.burnSeconds ?? character.combatState.burnSeconds}s</span>}{(character.activeBossFight?.stunSeconds ?? character.combatState.stunSeconds ?? 0)>0&&<span className="effect stun"><SkillIcon skill={{ id: 'mw:3310', name: 'Tąpnięcie', icon: '', role: 'attack' }} size="sm" />Ogłuszenie · {character.activeBossFight?.stunSeconds ?? character.combatState.stunSeconds}s</span>}{(character.activeBossFight?.slowSeconds ?? character.combatState.slowSeconds ?? 0)>0&&<span className="effect slow"><SkillIcon skill={{ id: 'mw:67', name: 'Duchowy Cios', icon: '', role: 'attack' }} size="sm" />Spowolnienie · {character.activeBossFight?.slowSeconds ?? character.combatState.slowSeconds}s</span>}</div>
          <div className="notice">{character.targetMob ? <>Aktualny cel polowania: <strong>{character.targetMob.name}</strong> · HP {character.targetMob.hp.toLocaleString('pl-PL')} · EXP {character.targetMob.exp.toLocaleString('pl-PL')} <button className="secondary-button" onClick={()=>void clearHuntTarget()}>Wróć do treningu</button></> : 'Nie wybrano celu. Auto walka używa treningowego przeciwnika.'}</div>
          <Fold title="Automatyczne mikstury" kicker="USTAWIENIA WALKI"><HpPotionSlider value={hpPotionThreshold(character)} onChange={percent => void setHpPotionThreshold(percent)} /><div className="boss-row"><div><strong>Automatyczne mikstury PE: {character.autoMpPotions === false ? 'WYŁ.' : 'WŁ.'}</strong><small>Gdy gotowej umiejętności brakuje PE, postać wypija najmniejszą wystarczającą miksturę (także offline i z bossem). Ceny z item_proto; sprzedaż zawsze tańsza niż kupno.</small></div><button className="secondary-button" onClick={() => void toggleAutoMpPotions()}>{character.autoMpPotions === false ? 'Włącz' : 'Wyłącz'}</button></div></Fold>
        </section>
        <section className="panel"><div className="section-kicker">WYBÓR CELU</div><h2>Rekomendowane cele</h2>
          <Fold title="Najlepsze cele dla Twojej postaci" kicker="SZACUNKI">{recommendedHunts.length > 0 && <div className="notice hunt-advisor"><strong>REKOMENDOWANE CELE DLA TWOJEJ POSTACI</strong><div className="boss-list">{recommendedHunts.map(row => <div className="boss-row" key={row.mob.id}><div><strong className="art-inline"><ArtPic kind="mobs" name={row.mob.name} size={36} />{row.mob.name ?? 'Nieznany potwór'}</strong><small>Szacowany czas pokonania: {Math.ceil(row.estimatedKillSeconds)} s · przeżycie: {Math.floor(row.estimatedSurvivalSeconds)} s</small><small>{isAtLevelCap(character.level) ? 'EXP: poziom maksymalny' : `EXP/min: ${Math.floor(row.expPerMinute).toLocaleString('pl-PL')}`} · Yang/min: {Math.floor(row.yangPerMinute).toLocaleString('pl-PL')}</small><small>Średnio łup/min: {row.expectedDropUnitsPerMinute.toLocaleString('pl-PL',{maximumFractionDigits:3})} szt. (szacunek)</small><small>{row.sustainable ? 'Szacunkowo bezpieczny cel' : 'Ryzyko śmierci przed pokonaniem przeciwnika'}</small></div><button className="secondary-button" disabled={row.mob.hp===null||row.mob.damageMin===null||row.mob.damageMax===null||row.mob.defense===null||row.mob.exp===null||row.mob.goldMin===null||row.mob.goldMax===null} onClick={()=>void chooseHuntTarget(row.mob as ProtoMob)}>Wybierz cel</button></div>)}</div><small className="muted tiny">Szacunki uwzględniają podstawowe obrażenia, obronę, szybkość ataku, odporności, blok, unik, odbicie wręcz, oczekiwaną szansę przebicia z ekwipunku oraz odblokowane umiejętności atakujące w długookresowym budżecie PE (1 PE/5 s). Leczenie umiejętnościami, trucizna, podpalenie, krytyki, pozostałe losowe efekty, premie premium i eventy nie są obecnie modelowane. Łup/min to średnia statystyczna, nie gwarantowany wynik.</small></div>}</Fold>
          <button className="secondary-button" onClick={() => openView('bestiariusz')}>Pełny Bestiariusz — wszystkie potwory</button>
        </section>
        <section className="panel log-panel"><div className="section-kicker">DZIENNIK WALKI</div><h2>Ostatnie wydarzenia</h2>{latestEvents.length ? latestEvents.map((e,i)=><div className={`log-entry ${e.kind}`} key={`${e.at}-${i}`}><span className="log-icon">{LOG_ICON[e.kind] ? <ItemPic vnum={LOG_ICON[e.kind]!} size={20} /> : '·'}</span><p>{plainLogText(e.text)}</p></div>) : <p className="muted">Brak wydarzeń.</p>}</section>
      </>}
      {view==='bossowie' && <section className="panel"><div className="section-kicker">POLOWANIA NA BOSSÓW</div><h2>{character.activeBossFight ? 'Walka z bossem' : 'Wybierz bossa'}</h2>
        {character.activeBossFight ? <div className="expedition-card"><ArtPic kind="mobs" name={bosses.find(b=>b.id===character.activeBossFight?.bossId)?.name} size={84} className="expedition-art" /><strong>{bosses.find(b=>b.id===character.activeBossFight?.bossId)?.name ?? 'Boss'}</strong><p>Auto walka działa również offline. Po zwycięstwie boss otrzyma 30-minutowy cooldown.</p><div className="countdown">HP bossa: {fmt(character.activeBossFight.bossHp)}</div><div className="notice">Walka trwa. Nie rozpoczynaj drugiego polowania jednocześnie.</div><button className="secondary-button" onClick={()=>void retreatFromBoss()}>Wycofaj się (bez nagrody)</button></div> : <><HpPotionSlider value={hpPotionThreshold(character)} onChange={percent => void setHpPotionThreshold(percent)} owned={hpPotionStock(character.inventory)} />{hpPotionThreshold(character) < MAX_HP_POTION_THRESHOLD && <div className="notice">Bossowie są skalibrowani „na styk” przy ekwipunku +7 i automatycznych Czerwonych Miksturach z progiem {MAX_HP_POTION_THRESHOLD}%. Przy obecnym progu {hpPotionThreshold(character)}% walki są znacznie trudniejsze — przed walką przesuń suwak na {MAX_HP_POTION_THRESHOLD}% i miej zapas mikstur.</div>}<Fold title="Zasady walk z bossami" kicker="INFORMACJE"><p className="muted">Każdy boss ma indywidualny cooldown 30 minut liczony od pokonania. Statystyki walki pochodzą z importowanego mob_proto (snapshot TMP4 z 2023 r.), a rasy i żywioły są uzupełniane danymi polskiej Wiki. To społecznościowy snapshot, nie oficjalny dump Gameforge.</p></Fold>{bosses.some(b=>isBossNameUsable(b.name) && ['MONSTER','STONE'].includes(protoMobs.find(m=>m.id===Number(b.id))?.type ?? '')) ? <><InnerTabs label="Zakres bossów" tabs={[{ id: 'level', label: 'Dla mojego poziomu' }, { id: 'all', label: `Wszyscy (${usableBosses.length})` }]} active={bossScope} onSelect={scope => { setBossScope(scope); setListLimits(prev => ({ ...prev, bosses: LIST_STEP })); }} />{scopedBosses.length ? null : <p className="muted">Brak bossów w zakresie poziomów {Math.max(1, character.level - 20)}–{character.level + 10}. Przełącz na „Wszyscy”.</p>}<div className="boss-list">{scopedBosses.slice(0, limitOf('bosses')).map(b=>{ const left=bossCooldownLeft(character,b.id,now); const ready=canFightBoss(character,b,now); const coward=(b.aiFlags??'').split(',').some(flag=>flag.trim().toUpperCase()==='COWARD'); const complete=isBossCombatDataValid(b); return <div className="boss-row with-art" key={b.id}><ArtPic kind="mobs" name={b.name} size={56} className="row-art" /><div><strong>{b.name}</strong><small>{b.level===null?'Poziom: brak danych':`Poziom ${b.level}`} · {b.hp===null?'HP: brak danych':`HP ${fmt(b.hp)}`}</small><small>Nagroda za zwycięstwo: +{fmt(bossYangReward(b))} Yang · {isAtLevelCap(character.level) ? 'EXP: poziom maksymalny' : `+${fmt(b.exp ?? 0)} EXP`} · {isEndgameRewardBoss(b) ? `Yang z mob_proto ×${ENDGAME_BOSS_YANG_MULTIPLIER} (boss endgame, balans Idle)` : 'Yang według źródłowego mob_proto'}</small><details className="row-more"><summary>Szczegóły i łup</summary>{(b.raceBonus||b.element)&&<small>{b.raceBonus?`Silny przeciwko: ${{APPLY_ATTBONUS_UNDEAD:'Nieumarłym',APPLY_ATTBONUS_DEVIL:'Diabłom',APPLY_ATTBONUS_ANIMAL:'Zwierzętom',APPLY_ATTBONUS_ORC:'Orkom',APPLY_ATTBONUS_MILGYO:'Mistycznym',APPLY_ATTBONUS_INSECT:'Owadom',APPLY_ATTBONUS_DESERT:'Pustynnym',APPLY_ATTBONUS_HUMAN:'Ludziom',APPLY_ATTBONUS_MONSTER:'Potworom'}[b.raceBonus]||'—'}`:''}{b.raceBonus&&b.element?' · ':''}{b.element?`Żywioł: ${{fire:'Ogień',wind:'Wiatr',lightning:'Błyskawice',ice:'Lód',earth:'Ziemia',dark:'Mrok',neutral:'Neutralny (brak żywiołu w danych Wiki)'}[b.element]}${['ice','earth','dark'].includes(b.element)?' · brak odpowiadającej odporności w zaimportowanych przedmiotach':''}`:''}</small>}<small>Twój ekwipunek: +{bossRaceDamageBonus(character,b)}% obrażeń · {bossElementResistance(character,b)}% odporności na żywioł · {mobWeaponResistance(character,b)}% odporności bossa na Twoją broń</small><small>Regeneracja HP: {b.regenPercent ?? 0}% co {Math.max(1, b.regenCycle ?? 1)} s</small><small>Typ ataku bossa: {b.battleType ?? 'MELEE'} · odporności: {Object.entries(b.resistances ?? {}).filter(([,v])=>v!==null&&v!==0).map(([k,v])=>`${({sword:'Miecze',twoHand:'Broń dwuręczna',dagger:'Sztylety',bell:'Dzwony',fan:'Wachlarze',bow:'Łuki',fire:'Ogień',electric:'Błyskawice',magic:'Magia',wind:'Wiatr',poison:'Trucizna'} as Record<string,string>)[k] ?? k} ${v}`).join(' · ') || 'brak'}</small>{((b.enchant?.poison ?? 0) > 0 || (b.enchant?.stun ?? 0) > 0 || (b.enchant?.critical ?? 0) > 0 || (b.enchant?.penetrate ?? 0) > 0) && <small>Enchanty: trucizna {b.enchant?.poison ?? 0}% · ogłuszenie {b.enchant?.stun ?? 0}% · krytyk {metin2CombatChance(b.enchant?.critical ?? 0)}% · przebicie {metin2CombatChance(b.enchant?.penetrate ?? 0)}%</small>}{b.drops?.length ? <><small>Możliwy drop ({b.drops.reduce((sum,group)=>sum+group.entries.length,0)}) — dotknij ikony, aby zobaczyć nazwę i szansę:</small><div className="item-grid compact">{b.drops.flatMap(group=>group.entries.map(entry=>({group,entry}))).slice(0,24).map(({group,entry},index)=><ItemIcon key={`${group.type}-${entry.itemVnum}-${index}`} size="sm" name={entry.itemName ?? `VNUM ${entry.itemVnum}`} proto={protoItemById.get(entry.itemVnum)} vnum={entry.itemVnum} quantity={entry.quantity} refineLevel={effectiveRefineLevel(entry.itemName ?? '', undefined)} details={[`Szansa: ${formatBossDropChance(group,entry)}`, group.type === 'limit' ? `Od poziomu ${group.levelLimit ?? '?'}` : group.type === 'kill' ? `Co ${group.killDrop ?? '?'} pokonanie (grupa kill)` : null]} />)}</div>{b.drops.reduce((sum,group)=>sum+group.entries.length,0)>24 && <small>+{b.drops.reduce((sum,group)=>sum+group.entries.length,0)-24} kolejnych</small>}</> : <small>Brak obsługiwanej tabeli dropu w zaimportowanych danych.</small>}<small>Pokonano: {character.bossVictories?.[b.id] ?? 0} razy</small>{ACHIEVEMENTS.filter(row=>row.rule.kind==='bossVictory' && row.rule.bossId===b.id).map(row=>row.rule.kind==='bossVictory' ? <small key={row.id}>{row.title}: {Math.min(row.rule.value,character.bossVictories?.[b.id] ?? 0)}/{row.rule.value}{WEAPON_SKINS.find(skin=>skin.unlockAchievementId===row.id)?.name ? ' · Nakładka: '+WEAPON_SKINS.find(skin=>skin.unlockAchievementId===row.id)?.name : ''}</small> : null)}</details><small>{left>0?`Respawn za ${formatCooldown(left)}`:coward?'Przeciwnik ucieka – poza walką solo':complete?'Gotowy do walki':'Brak kompletnych statystyk walki'}</small></div><button className="secondary-button" disabled={!ready} onClick={()=>void beginBossFight(b)}>{left>0?'Cooldown':complete?'Atakuj':'Niedostępny'}</button></div>})}</div>{moreOf('bosses', scopedBosses.length)}</> : <div className="empty-state"><strong>Baza bossów nie została jeszcze zaimportowana.</strong><p>Importer musi pobrać i zweryfikować rekordy Wiki. Nie dodajemy fikcyjnych bossów ani statystyk.</p></div>}</>}</section>}
      {view==='wieza' && <DemonTowerPanel character={character} protoMobs={protoMobs} protoItems={protoItems} onSaved={setCharacter} onMessage={setMessage} />}
      {view==='wyprawy' && <section className="panel"><div className="section-kicker">WYPRAWY EKSPEDYCYJNE</div><h2>{character.expedition ? 'Wyprawa w toku' : 'Wyślij postać na wyprawę'}</h2>
        {(character.timedExpeditionBuffs ?? []).filter(buff=>buff.expiresAt>now).map(buff=><div className="notice" key={buff.id}>{buff.name} · pozostało {formatDuration(Math.ceil((buff.expiresAt-now)/1000))}. Premie: +{buff.maxHp.toLocaleString('pl-PL')} maks. PŻ i +{buff.monsterDamagePercent}% obrażeń przeciwko potworom.</div>)}
        <p className="muted">Każda ukończona wyprawa ma 20% szansy na dodatkową nagrodę: Rada Pustelnika, Zwój Egzorcyzmu, Magiczny Metal, materiały Biologa lub Skrzynia Zwierzaka. Skrzynia Zwierzaka ma 16% łącznej szansy na jednego z trzech kompanów: Boczusia (10%), Fenka (5%) lub Mini Azraela (1%). Każdy działa przez 7 dni i zapewnia inne bonusy. Rzadkim bonusem pozostaje też 7-dniowe Błogosławieństwo Łowcy (+2000 PŻ i +10% obrażeń przeciwko potworom).</p>
        {character.expedition ? <div className="expedition-card"><ItemPic vnum={27988} size={64} className="expedition-art" /><strong>{character.expedition.name}</strong><p>Postęp wyprawy jest zapisywany i rozliczany także po ponownym uruchomieniu gry.</p><div className="countdown">{now >= character.expedition.endsAt ? 'Oczekiwanie na rozliczenie' : 'Pozostało: ' + formatDuration(Math.ceil((character.expedition.endsAt-now)/1000))}</div><div className="notice">{EXPEDITION_KINDS[character.expedition.kind ?? 'training']} · {EXPEDITION_DIFFICULTIES[character.expedition.difficulty ?? 'normal'].label}. Nagroda: {expeditionRewards(character.level, character.expedition.durationSeconds, character.expedition.difficulty ?? 'normal').exp} EXP i {expeditionRewards(character.level, character.expedition.durationSeconds, character.expedition.difficulty ?? 'normal').yang} Yang. Auto-walka jest wstrzymana na czas wyprawy.</div></div>
        : <div className="boss-list"><div className="boss-row"><div><strong>Nazwa wyprawy</strong><small>Wyprawa korzysta z istniejącego systemu czasu i nagród.</small><input aria-label="Nazwa wyprawy" maxLength={40} value={expeditionName} onChange={event=>setExpeditionName(event.target.value)} /></div></div><div className="boss-row"><div><strong>Rodzaj aktywności</strong><small>Wybór tematyczny wyprawy; nie przyznaje niezweryfikowanych przedmiotów.</small><select aria-label="Rodzaj wyprawy" value={expeditionKind} onChange={event=>setExpeditionKind(event.target.value as keyof typeof EXPEDITION_KINDS)}>{Object.entries(EXPEDITION_KINDS).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></div></div><div className="boss-row"><div><strong>Trudność</strong><small>Autorski balans Idle: Normalna ×1 (poziom 1), Trudna ×1,25 (poziom 20), Elitarna ×1,5 (poziom 40).</small><select aria-label="Trudność wyprawy" value={expeditionDifficulty} onChange={event=>setExpeditionDifficulty(event.target.value as keyof typeof EXPEDITION_DIFFICULTIES)}>{Object.entries(EXPEDITION_DIFFICULTIES).map(([key,value])=><option key={key} value={key} disabled={character.level<value.minLevel}>{value.label} · od poziomu {value.minLevel}</option>)}</select></div></div><div className="boss-row"><div><strong>Czas trwania</strong><small>Dłuższa wyprawa daje większą nagrodę. Przed startem: {expRewardText(character.level, expeditionRewards(character.level, expeditionDuration, expeditionDifficulty).exp, String)} i {expeditionRewards(character.level, expeditionDuration, expeditionDifficulty).yang} Yang.</small><select aria-label="Czas trwania wyprawy" value={expeditionDuration} onChange={event=>setExpeditionDuration(Number(event.target.value))}><option value={1800}>30 minut</option><option value={3600}>1 godzina</option><option value={7200}>2 godziny</option><option value={14400}>4 godziny</option></select></div><button className="primary-button" disabled={!expeditionName.trim()||!!character.activeBossFight||character.level<EXPEDITION_DIFFICULTIES[expeditionDifficulty].minLevel} onClick={()=>void beginExpedition()}>Rozpocznij wyprawę</button></div>{character.activeBossFight&&<div className="notice">Nie można rozpocząć wyprawy podczas walki z bossem.</div>}</div>}</section>}

      {view==='handlarz' && <section className="panel"><div className="section-kicker">NPC · SKLEP Z MIKSTURAMI</div><h2>Handlarz</h2>
        <p className="muted tiny">Ceny z item_proto. Sprzedaż przedmiotów odbywa się w szczegółach przedmiotu w Plecaku lub w podsumowaniu łupów po walce — skup jest zawsze tańszy niż zakup.</p>
        <div className="section-kicker spaced">SKLEP NPC · MIKSTURY</div>
        <div className="boss-list">{HP_POTIONS.map(potion => { const proto = protoItemById.get(potion.vnum); const price = shopBuyPrice(proto); const owned = mpPotionCount(character.inventory, potion.vnum); return <div className="boss-row shop-row" key={potion.vnum}><div className="shop-item"><div className="shop-item-icon"><ItemIcon name={potion.name} proto={proto} vnum={potion.vnum} quantity={owned} details={[`+${potion.hp} PŻ`, `Cena: ${fmt(price)} Yang`]} /></div><small>+{potion.hp} PŻ · {fmt(price)} Yang · masz {fmt(owned)}</small></div><div className="skill-actions">{[1, 10, 100].map(quantity => <button key={quantity} className="secondary-button" disabled={price <= 0 || character.yang < price * quantity} onClick={() => void buyFromShop(potion.vnum, quantity)}>×{quantity}</button>)}</div></div>; })}</div><div className="boss-list">{MP_POTIONS.map(potion => { const proto = protoItemById.get(potion.vnum); const price = shopBuyPrice(proto); const owned = mpPotionCount(character.inventory, potion.vnum); return <div className="boss-row shop-row" key={potion.vnum}><div className="shop-item"><div className="shop-item-icon"><ItemIcon name={potion.name} proto={proto} vnum={potion.vnum} quantity={owned} details={[`+${potion.mp} PE`, `Cena: ${fmt(price)} Yang`]} /></div><small>+{potion.mp} PE · {fmt(price)} Yang · masz {fmt(owned)}</small></div><div className="skill-actions">{[1, 10, 100].map(quantity => <button key={quantity} className="secondary-button" disabled={price <= 0 || character.yang < price * quantity} onClick={() => void buyFromShop(potion.vnum, quantity)}>×{quantity}</button>)}</div></div>; })}</div>
        <div className="dash-actions"><button className="secondary-button" onClick={() => openView('polowanie')}>Ustawienia auto-mikstur</button><button className="secondary-button" onClick={() => openView('plecak')}>Sprzedaż w Plecaku</button></div>
      </section>}
      {view==='kowal' && <>
        <section className="panel"><div className="section-kicker">NPC · ULEPSZANIE +0 → +9</div><h2>Kowal</h2>
          <p className="muted tiny">Przedmioty z plecaka, które Kowal może teraz ulepszyć. Założone przedmioty trzeba najpierw zdjąć.</p>
          {smithCandidates.length ? <div className="boss-list">{smithCandidates.map(item => <div className="boss-row npc-item-row" key={item.id}><div className="npc-item"><div className="item-grid compact npc-item-icon"><ItemIcon size="sm" name={itemDisplayName(item.name, item.refineLevel)} proto={protoItemById.get(item.vnum!)} vnum={item.vnum} refineLevel={effectiveRefineLevel(item.name, item.refineLevel)} /></div><strong>{itemDisplayName(item.name, item.refineLevel)}</strong></div><div className="skill-actions">{refineAction(item)}</div></div>)}</div> : <div className="empty-state"><ItemPic vnum={25040} size={48} /><strong>Brak przedmiotów do ulepszenia.</strong><p>Zdobądź broń lub zbroję z ścieżką ulepszania i miej ją w plecaku.</p></div>}
          <div className="section-kicker spaced">ULEPSZANIE ZWOJAMI · TMP4</div>
{character.inventory.some(scroll => scroll.vnum && refineScrollKindFromProto(protoItems.find(proto => proto.id === scroll.vnum))) ? <div className="boss-list">{character.inventory.filter(scroll => scroll.vnum && refineScrollKindFromProto(protoItems.find(proto => proto.id === scroll.vnum))).map(scroll => <div className="boss-row" key={scroll.id}><div><strong>{scroll.name} ×{scroll.quantity}</strong><small>Wybierz przedmiot z recepturą RefineSet, na którym użyć zwoju:</small>{!refineRecipes.length && <small className="muted">Brak zweryfikowanej tabeli refine_proto: szansa bazowa i koszt pochodzą z jawnej tabeli Idle; porażka działa według zasad zwoju.</small>}{character.inventory.filter(target => target.id !== scroll.id && target.vnum && target.quantity > 0).map(target => { const targetProto = protoItems.find(proto => proto.id === target.vnum); const recipe = resolveRefineRecipe(refineRecipes, targetProto?.refineSet, effectiveRefineLevel(target.name, target.refineLevel)); return hasRefinePath(targetProto) && protoItems.some(row => row.id === targetProto.refine && row.type === targetProto.type) && recipe ? <button className="secondary-button" key={target.id} onClick={() => void useRefineScroll(target.id, scroll.id)}>Użyj na: {target.name} +{effectiveRefineLevel(target.name, target.refineLevel)} · {(() => { const kind = refineScrollKindFromProto(protoItems.find(proto => proto.id === scroll.vnum)); const level = effectiveRefineLevel(target.name, target.refineLevel); const lower = level > 0 && protoItems.filter(row => row.refine === targetProto!.id && row.type === targetProto!.type).length === 1; const scrollProto = protoItems.find(proto => proto.id === scroll.vnum); const rule = kind ? resolveRefineScrollRule(kind, { refineLevel: level, baseSuccessChance: recipe.successChance, hasDowngradeTarget: lower, memoRequiredLevel: typeof scrollProto?.values?.[1] === 'number' ? scrollProto.values[1] as number : undefined, targetKind: targetProto?.type === 'ITEM_METIN' ? 'metin' : 'item' }) : null; return (rule?.valid ? rule.successChance + '%' : 'niedostępny') + ' · ' + fmt(recipe.yangCost) + (recipe.idleFallback ? ' Yang' : ' Yang + materiały'); })()}</button> : null; })}</div></div>)}</div> : <div className="notice">Zwoje pojawią się tutaj po zdobyciu przedmiotów z item_proto. Użycie wymaga zaimportowanej receptury refine_proto, materiałów i Yang.</div>}
          <Fold title="Podgląd ścieżek ulepszania" kicker="DANE PROTOTYPU"><div className="section-kicker spaced">ULEPSZANIE · PODGLĄD ŚCIEŻKI</div>
        {refinementCandidates.length ? <div className="boss-list">{refinementCandidates.map(({item,next,chain,issue})=><div className="boss-row" key={item.id}><div><strong>{item.name ?? 'Nieznany przedmiot'}</strong><small>{chain.map(row => `${row.name ?? 'Nieznany przedmiot'} [${row.id}]`).join(' → ')}</small><small>{next ? `Następny poziom: ${next.name ?? 'Nieznany przedmiot'} · VNUM ${next.id}` : 'Brak kolejnego poziomu w danych prototypu'}</small><small>RefineSet: {item.refineSet ?? 'brak'} · {(() => { const recipe = findRefineRecipe(refineRecipes, item.refineSet); return recipe ? `receptura: ${recipe.successChance}% · ${fmt(recipe.yangCost)} Yang · ${recipe.materials.length} materiałów` : 'brak zaimportowanej receptury'; })()} · {chain.length > 1 ? `${chain.length - 1} przejść w łańcuchu` : 'brak potwierdzonego przejścia'}</small>{issue && <small className="warning-text">{issue}</small>}<small>Podgląd danych prototypu, bez aktywnego ulepszania.</small></div></div>)}</div> : <div className="empty-state"><strong>Brak przedmiotów z dalszą ścieżką ulepszania.</strong><p>Załóż lub zdobądź przedmiot z polem refine w prototypie.</p></div>}<div className="notice">Ulepszanie zgodne z TMP4 jest aktywne wyłącznie po załadowaniu zweryfikowanej tabeli refine_proto. Bez niej próby zwykłego ulepszania i użycia zwojów są blokowane — gra nie zgaduje szans, kosztów ani materiałów. Zaimportowane receptury: {refineRecipes.length}; odrzucone rekordy: {refineRecipeRejected}. Importer oznacza nowy eksport jako niezweryfikowany; status „verified” można nadać dopiero po sprawdzeniu pochodzenia i wersji danych. Standardowe DoRefine niszczy przedmiot po porażce, a warianty DoRefineWithScroll mają odrębne reguły.</div></Fold>
        </section>
        <section className="panel"><div className="section-kicker">KOWALE WIEŻY DEMONÓW</div><h2>Jubiler · Brońmistrz · Płatnerz</h2><p className="muted tiny">Pojawiają się tylko podczas przejścia Wieży Demonów (losowo jeden po pokonaniu Elitarnego Króla Demonów). Ich usługa jest dostępna w zakładce Wieży.</p><button className="secondary-button" onClick={() => openView('wieza')}>Otwórz Wieżę Demonów</button></section>
      </>}
      {view==='ewolucje' && <section className="panel"><div className="section-kicker">NPC · PRZERABIANIE +9 → KOLEJNY PRZEDMIOT</div><h2>Ewolucje wyposażenia</h2>
        <p className="muted tiny">Przedmiot +9 można przerobić na kolejny model +0 u wskazanego NPC. Lista pokazuje przedmioty z plecaka, które mają dostępną ewolucję.</p>
        {evolutionCandidates.length ? <div className="boss-list">{evolutionCandidates.map(item => <div className="boss-row npc-item-row" key={item.id}><div className="npc-item"><div className="item-grid compact npc-item-icon"><ItemIcon size="sm" name={itemDisplayName(item.name, item.refineLevel)} proto={protoItemById.get(item.vnum!)} vnum={item.vnum} refineLevel={effectiveRefineLevel(item.name, item.refineLevel)} /></div><strong>{itemDisplayName(item.name, item.refineLevel)}</strong></div><div className="skill-actions">{evolveActions(item)}</div></div>)}</div> : <div className="empty-state"><ItemPic vnum={30300} size={48} /><strong>Brak przedmiotów +9 gotowych do ewolucji.</strong><p>Ulepsz przedmiot do +9 u Kowala.</p></div>}
        <Fold title="Mistrzowie ewolucji i koszty" kicker="RECEPTURY">{Object.values(EVOLUTION_RECIPES).map(recipe => <div className="boss-row" key={recipe.id}><div><strong>{recipe.npc} · {recipe.npcPlace}</strong><small>Od poziomu {recipe.minCharacterLevel} · szansa {recipe.successChance}% · {fmt(recipe.yangCost)} Yang</small><small>Materiały: {recipe.materials.map(m => `${m.quantity}× ${m.name}`).join(', ')}</small><small className="muted">{recipe.source}</small></div></div>)}</Fold>
      </section>}
      {view==='alchemik' && <section className="panel"><div className="section-kicker">NPC · ODŁAMKI ENERGII</div><h2>Alchemik</h2>
        <p className="muted tiny">Alchemik rozbija przedmioty na Odłamki Energii. Przy porażce przedmiot przepada — każda próba wymaga potwierdzenia.</p>
        {extractionCandidates.length ? <div className="boss-list">{extractionCandidates.map(item => <div className="boss-row npc-item-row" key={item.id}><div className="npc-item"><div className="item-grid compact npc-item-icon"><ItemIcon size="sm" name={itemDisplayName(item.name, item.refineLevel)} proto={protoItemById.get(item.vnum!)} vnum={item.vnum} refineLevel={effectiveRefineLevel(item.name, item.refineLevel)} /></div><strong>{itemDisplayName(item.name, item.refineLevel)}</strong></div><div className="skill-actions">{extractAction(item)}</div></div>)}</div> : <div className="empty-state"><ItemPic vnum={27001} size={48} /><strong>Brak przedmiotów, które Alchemik może rozbić.</strong></div>}
        <button className="secondary-button" onClick={() => openView('alchemia')}>Smocza Alchemia (Cor Draconis)</button>
      </section>}
      {view==='biolog' && (() => {
        const saved = character.biologist ?? emptyBiologistSave();
        const task = BIOLOGIST_TASKS.find(row => row.id === saved.taskId) ?? BIOLOGIST_TASKS.find(row => !saved.completedTaskIds.includes(row.id) && (!row.requiresTaskId || saved.completedTaskIds.includes(row.requiresTaskId)));
        const finalItem = Boolean(task && saved.taskId === task.id && saved.awaitingCompletionItem);
        const requiredVnum = finalItem ? task?.completionItemVnum : task?.itemVnum;
        const requiredName = finalItem ? task?.completionItemName : task?.itemName;
        const available = character.inventory.find(item => item.vnum === requiredVnum)?.quantity ?? 0;
        const cooldown = biologistCooldownLeft(saved, now);
        return <section className="panel"><div className="section-kicker">BADANIA BIOLOGA CHAEGIRAB</div><h2>Biolog</h2><p className="muted">Oddawaj przedmioty pojedynczo. Każda próba ma własną szansę przyjęcia i czas oczekiwania. Nieudana próba zużywa przedmiot, zgodnie z zasadami polskiej Wiki.</p>
          {task ? <div className="boss-row"><div><strong>{task.title}</strong><small>Wymagany poziom {task.levelRequired} · {finalItem ? 'Przedmiot końcowy' : `Przyjęte: ${saved.taskId === task.id ? saved.acceptedCount : 0}/${task.requiredCount}`}</small><small className="muted">Skąd zdobyć: {task.itemName} — {(BIOLOGIST_ITEM_SOURCES[task.itemVnum] ?? []).map(id => protoMobs.find(mob => mob.id === id)?.name).filter(Boolean).slice(0, 8).join(', ') || 'brak danych'} ({task.itemVnum === 30168 ? '20% z bossa' : '2% na zabicie'}, bez limitu poziomu){task.completionItemName ? ` · ${task.completionItemName} — każdy kamień Metin (5%)` : ''}.</small>{requiredVnum ? <div className="item-grid compact" role="list" aria-label="Wymagany przedmiot"><ItemIcon size="sm" name={requiredName ?? ''} proto={protoItemById.get(requiredVnum)} vnum={requiredVnum} quantity={available} details={[`W plecaku: ${available}`]} />{(task.rewardItems ?? []).map(item => <ItemIcon key={item.vnum} size="sm" name={item.name} proto={protoItemById.get(item.vnum)} vnum={item.vnum} quantity={item.quantity} details={['Nagroda za badanie']} />)}</div> : null}<small>{finalItem ? `Oddaj ${requiredName} ×1, aby zakończyć badanie.` : `Wymagane łącznie ${task.requiredCount} szt.`}</small><small>{finalItem ? 'Kamień końcowy: oddanie bez dodatkowego oczekiwania' : `Szansa przyjęcia: ${task.acceptanceChance}% · Po przyjęciu: ${Math.round(task.cooldownMs/3600000)} h cooldownu. Nieudana próba nie blokuje kolejnej.`}</small><small>Nagroda stała: {task.reward.moveSpeedPercent ? `+${task.reward.moveSpeedPercent}% szybkości ruchu` : ''}{task.reward.attackSpeedPercent ? `+${task.reward.attackSpeedPercent}% szybkości ataku · ` : ''}{task.reward.attackPercent ? `+${task.reward.attackPercent}% ataku · ` : ''}{task.reward.attack ? `+${task.reward.attack} ataku · ` : ''}{task.reward.defense ? `+${task.reward.defense} obrony · ` : ''}{task.reward.monsterDamageReductionPercent ? `+${task.reward.monsterDamageReductionPercent}% odporności na potwory · ` : ''}{task.reward.playerDamageReductionPercent ? `+${task.reward.playerDamageReductionPercent}% odporności na graczy · ` : ''}{task.reward.playerDamageBonusPercent ? `+${task.reward.playerDamageBonusPercent}% ataku przeciw graczom` : ''}</small>{task.rewardItems?.length ? <small>Nagroda przedmiotowa: {task.rewardItems.map(item => `${item.name} ×${item.quantity}`).join(', ')}</small> : null}{task.sourceUrl && <a href={task.sourceUrl} target="_blank" rel="noreferrer">Źródło: Metin2 Wiki ↗</a>}</div><div className="skill-actions"><strong>×{available}</strong><button className="primary-button" disabled={character.level<task.levelRequired || cooldown>0 || available<1} onClick={()=>void turnInBiologist()}>{cooldown>0 ? formatDuration(Math.ceil(cooldown/1000)) : finalItem ? 'Oddaj kamień' : 'Oddaj 1 szt.'}</button></div></div> : <div className="empty-state"><strong>Wszystkie dostępne badania ukończone.</strong></div>}
          <div className="section-kicker spaced">STAŁE BONUSY BIOLOGA</div><div className="stat-grid"><div><small>SZYBKOŚĆ RUCHU</small><strong>+{saved.permanentBonus.moveSpeedPercent ?? 0}%</strong></div><div><small>SZYBKOŚĆ ATAKU</small><strong>+{saved.permanentBonus.attackSpeedPercent ?? 0}%</strong></div><div><small>ATAK</small><strong>+{saved.permanentBonus.attack} / +{saved.permanentBonus.attackPercent ?? 0}%</strong></div><div><small>ODPORNOŚĆ NA POTWORY</small><strong>+{saved.permanentBonus.monsterDamageReductionPercent ?? 0}%</strong></div><div><small>OBRAŻENIA PRZECIW POTWOROM</small><strong>+{saved.permanentBonus.monsterDamageBonusPercent ?? 0}%</strong></div><div><small>OBRONA</small><strong>+{saved.permanentBonus.defense}</strong></div><div><small>MAKS. PŻ</small><strong>+{saved.permanentBonus.maxHp}</strong></div><div><small>MAKS. PE</small><strong>+{saved.permanentBonus.maxMp}</strong></div></div>
          <div className="section-kicker spaced">UKOŃCZONE BADANIA</div>{saved.completedTaskIds.length ? saved.completedTaskIds.map(id=><div className="log-entry reward" key={id}>✓ {BIOLOGIST_TASKS.find(row=>row.id===id)?.title ?? id}</div>) : <p className="muted tiny">Nie ukończono jeszcze żadnego badania.</p>}
        </section>;
      })()}
      {view==='mieszkancy' && <section className="panel"><div className="section-kicker">ROZMOWY I USŁUGI</div><h2>Mieszkańcy świata</h2><p className="muted tiny">NPC z polskiej Wiki. Rozmowa prowadzi do usługi, jeśli istnieje w grze.</p><input aria-label="Szukaj NPC" value={catalogQuery} onChange={e=>setCatalogQuery(e.target.value)} placeholder="Szukaj NPC..." />
        <div className="section-kicker spaced">NPC · {(wikiCatalog.npcs ?? []).length}</div>
        {selectedNpcId && (() => {
          const npc = (wikiCatalog.npcs ?? []).find(row => row.id === selectedNpcId);
          if (!npc) return null;
          const n = npc.normalized ?? {};
          const raw = String(n.function_raw ?? '');
          const quests = String(n.quests_raw ?? '');
          const destination = npcDestinationFor(npc.name, raw);
          const destinationLabel = destination === 'biolog' ? 'Przejdź do badań Biologa' : destination === 'alchemia' ? 'Otwórz warsztat alchemii' : destination === 'ekwipunek' ? 'Otwórz wyposażenie i ulepszanie' : 'Otwórz dziennik zadań';
          const locations = n.locations_raw && typeof n.locations_raw === 'object' ? Object.entries(n.locations_raw as Record<string,unknown>).map(([k,v])=>k+': '+String(v)).join(' · ') : 'Brak danych o lokalizacji.';
          return <div className="panel npc-dialogue"><div className="section-kicker">ROZMOWA Z NPC</div><h3>{npc.name}</h3><p>{raw.replace(/<[^>]*>/g,' ').replace(/\[\[|\]\]/g,'').replace(/\s+/g,' ').trim() || 'Ten mieszkaniec świata nie ma opisanego zawodu w źródłowej Wiki.'}</p><small>Lokalizacje: {locations}</small><div className="skill-actions"><button onClick={()=>openView(VIEW_FOR_NPC_DESTINATION[destination])}>{destinationLabel}</button><button className="secondary-button" onClick={()=>setSelectedNpcId(null)}>Zamknij rozmowę</button></div>{quests && <><div className="section-kicker spaced">ZADANIA POWIĄZANE Z POSTACIĄ</div><p className="muted tiny">{quests.replace(/<[^>]*>/g,' ').replace(/\[\[|\]\]|\*|File:[^\n]*/g,'').replace(/\s+/g,' ').trim()}</p></>}{npc.source_url && <a href={npc.source_url} target="_blank" rel="noreferrer">Źródło danych NPC ↗</a>}</div>;
        })()}
        {filteredWikiNpcs.length ? <><div className="boss-list">{filteredWikiNpcs.slice(0, limitOf('npcs')).map(npc=>{const n=npc.normalized ?? {}; return <div className="boss-row wiki-row" key={npc.id}><div><strong>{npc.name}</strong><small>{npc.id} · {String(n.type ?? 'Typ niepodany')}</small><details className="row-more"><summary>Funkcja, misje i lokalizacje</summary><p>Funkcja: {String(n.function_raw ?? '—')}</p><small>Misje: {String(n.quests_raw ?? '—')}</small><small>Lokalizacje: {n.locations_raw && typeof n.locations_raw==='object' ? Object.entries(n.locations_raw as Record<string,unknown>).map(([k,v])=>k+': '+String(v)).join(' · ') : '—'}</small></details>{npc.source_url && <a href={npc.source_url} target="_blank" rel="noreferrer">Otwórz źródło Wiki ↗</a>}<button className="secondary-button" onClick={()=>talkToNpc(npc.id)}>{selectedNpcId===npc.id?'Rozmowa otwarta':'Porozmawiaj'}</button></div></div>})}</div>{moreOf('npcs', filteredWikiNpcs.length)}</> : <p className="muted tiny">Brak wyników NPC.</p>}</section>}

      {view==='questy' && <>
        <InnerTabs label="Rodzaje zadań" tabs={QUEST_TABS} active={questTab} onSelect={setQuestTab} badges={questTabBadges} />
        {questTab==='saga' && <section className="panel story-journal">
          <div className="section-kicker">GŁÓWNA SAGA · {STORY_QUESTS.length} AUTORSKICH ZADAŃ · {STORY_CHAPTERS.length} ROZDZIAŁÓW · 3 SAGI</div>
          <h2>Kroniki Trzech Imperiów</h2>
          <p className="muted">Długa opowieść o tajemniczych znakach, zaginionych ekspedycjach i pieczęci, która łączy losy trzech imperiów. Każde zadanie ma własną historię, zleceniodawcę, cel i nagrodę. To autorska fabuła Stones Chronicles, niezależna od archiwalnych wpisów Wiki.</p>
          {(() => {
            const save = character.storyQuests ?? emptyStoryQuestSave();
            const active = STORY_QUESTS.find(row => row.id === save.activeQuestId);
            const next = currentStoryQuest(save, character.level);
            const firstIncomplete = STORY_QUESTS.find(row => !save.completedIds.includes(row.id));
            const locked = !next && !save.pendingDecisionId && firstIncomplete;
            const pendingDecision = save.pendingDecisionId ? STORY_DECISIONS[save.pendingDecisionId as keyof typeof STORY_DECISIONS] : null;
            return <>
              {pendingDecision ? <div className="story-card story-decision">
                <div className="section-kicker">WYBÓR FABULARNY · TWOJA DECYZJA MA ZNACZENIE</div>
                <h3>{pendingDecision.title}</h3>
                <p>{pendingDecision.prompt}</p>
                <div className="story-choices">{pendingDecision.choices.map(choice=><button className="story-choice" key={choice.id} onClick={()=>void chooseStoryDecisionFromJournal(save.pendingDecisionId!,choice.id)}><strong>{choice.title}</strong><span>{choice.description}</span></button>)}</div>
              </div> : null}
              {active ? <div className="story-card">
                <div className="section-kicker">ROZDZIAŁ {active.chapter} · {active.chapterTitle}</div>
                <h3>{active.title}</h3>
                <p className="muted tiny">Zleceniodawca: {active.giver}{active.targetMobName ? ` · wymagany cel: ${active.targetMobName}` : ''}</p>
                <p>{active.introduction}</p>
                <div className="story-objective"><strong>Aktualny cel</strong><span>{active.objectiveText}</span><div className="mini-track"><i style={{width:`${Math.min(100,save.progress/active.requiredKills*100)}%`}} /></div><small>{save.progress} / {active.requiredKills} · nagroda: {isAtLevelCap(character.level) ? 'EXP: poziom maksymalny' : `+${fmt(active.rewardExp)} EXP`} · +{fmt(active.rewardYang)} Yang</small></div>
              </div> : next ? <div className="story-card">
                <div className="section-kicker">ROZDZIAŁ {next.chapter} · {next.chapterTitle}</div>
                <h3>{next.title}</h3>
                <p className="muted tiny">Zleceniodawca: {next.giver} · wymagany poziom {next.levelRequired}{next.targetMobName ? ` · cel: ${next.targetMobName}` : ''}</p>
                <p>{next.introduction}</p>
                <div className="story-objective"><strong>Cel zadania</strong><span>{next.objectiveText}</span><small>Nagroda: {isAtLevelCap(character.level) ? 'EXP: poziom maksymalny' : `+${fmt(next.rewardExp)} EXP`} · +{fmt(next.rewardYang)} Yang</small></div>
                <button className="primary-button" onClick={()=>void acceptStoryQuestFromJournal(next.id)}>Przyjmij zadanie</button>
              </div> : pendingDecision ? null : locked ? <div className="empty-state"><strong>{locked.title}</strong><p>Osiągnij poziom {locked.levelRequired}, aby odblokować dalszą część opowieści.</p></div> : <div className="empty-state"><strong>Ukończono wszystkie trzy sagi!</strong><p>{endingForDecision(save.decisions?.['three-oaths'])}</p><p>{STORY_EPILOGUE}</p><p>W kronice zapisano wszystkie {STORY_QUESTS.length} zadań.</p></div>}
              <div className="stat-grid"><div><small>WYKONANE ZADANIA</small><strong>{save.completedIds.length}/{STORY_QUESTS.length}</strong></div><div><small>ROZDZIAŁY</small><strong>{STORY_CHAPTERS.filter(chapter=>STORY_QUESTS.filter(row=>row.chapter===chapter).every(row=>save.completedIds.includes(row.id))).length}/{STORY_CHAPTERS.length}</strong></div><div><small>AKTYWNE ZADANIE</small><strong>{active ? '1' : '0'}</strong></div></div>
              <div className="section-kicker spaced">DZIENNIK SAGI</div>
              {STORY_SAGAS.map(saga=><div key={saga.id}><div className="section-kicker spaced">{saga.title}</div>{saga.chapters.map(chapter=> {
                const rows = STORY_QUESTS.filter(row=>row.chapter===chapter);
                if (!rows.length) return null;
                const done = rows.filter(row=>save.completedIds.includes(row.id)).length;
                return <div className="story-chapter" key={chapter}>
                  <div className="story-chapter-heading"><strong>Rozdział {chapter}: {rows[0].chapterTitle}</strong><span>{done}/{rows.length}</span></div>
                  <div className="mini-track"><i style={{width:`${done/rows.length*100}%`}} /></div>
                  {rows.map(row=><div className="log-entry" key={row.id}>{save.completedIds.includes(row.id) ? '✓' : active?.id===row.id ? '◉' : '—'} {row.title} <small> · {row.giver} · poz. {row.levelRequired}</small></div>)}
                </div>;
              })}</div>)}
            </>;
          })()}
        </section>}
        {questTab==='poboczne' && <section className="panel side-quest-journal">
          <div className="section-kicker">ZADANIA POBLOCZNE · OPOWIEŚCI ŚWIATA</div>
          <h2>Wątki poboczne</h2>
          <p className="muted">Niezależne historie, które odkrywasz obok głównej sagi. Każdy łańcuch ma własnych bohaterów, tajemnice i finał.</p>
          {(() => {
            const save = character.sideQuests ?? emptySideQuestSave();
            const active = SIDE_QUESTS.find(row => row.id === save.activeQuestId);
            const next = currentSideQuest(save, character.level, character.storyQuests?.decisions ?? {});
            const latestCompleted = [...SIDE_QUESTS].reverse().find(row => save.completedIds.includes(row.id));
            return <>
              {active ? <div className="story-card">
                <div className="section-kicker">{active.chainTitle.toUpperCase()}</div>
                <h3>{active.title}</h3>
                <p className="muted tiny">Zleceniodawca: {active.giver} · cel: {active.targetMobName}</p>
                <p>{active.introduction}</p>
                <div className="story-objective"><strong>Aktualny cel</strong><span>{active.objectiveText}</span><div className="mini-track"><i style={{width:`${Math.min(100,save.progress/active.requiredKills*100)}%`}} /></div><small>{save.progress} / {active.requiredKills} · nagroda: {isAtLevelCap(character.level) ? 'EXP: poziom maksymalny' : `+${fmt(active.rewardExp)} EXP`} · +{fmt(active.rewardYang)} Yang</small></div>
                <div className="story-note"><strong>Po wykonaniu zadania</strong><p>{active.conclusion}</p></div>
              </div> : next ? <div className="story-card">
                <div className="section-kicker">{next.chainTitle.toUpperCase()}</div>
                <h3>{next.title}</h3>
                <p className="muted tiny">Zleceniodawca: {next.giver} · wymagany poziom {next.levelRequired} · cel: {next.targetMobName}</p>
                <p>{next.introduction}</p>
                <div className="story-objective"><strong>Cel zadania</strong><span>{next.objectiveText}</span><small>Nagroda: {isAtLevelCap(character.level) ? 'EXP: poziom maksymalny' : `+${fmt(next.rewardExp)} EXP`} · +{fmt(next.rewardYang)} Yang</small></div>
                <button className="primary-button" onClick={()=>void acceptSideQuestFromJournal(next.id)}>Przyjmij zadanie poboczne</button>
              </div> : <div className="empty-state"><strong>Na razie nie ma nowego wątku</strong><p>Ukończ aktywne łańcuchy i osiągnij wymagany poziom, aby odkryć kolejne historie.</p></div>}
              {latestCompleted ? <div className="story-note"><strong>Ostatni zapis w kronice · {latestCompleted.title}</strong><p>{latestCompleted.conclusion}</p></div> : null}
              <div className="stat-grid"><div><small>WYKONANE</small><strong>{save.completedIds.length}/{SIDE_QUESTS.length}</strong></div><div><small>ŁAŃCUCHY</small><strong>{new Set(save.completedIds.map(id=>SIDE_QUESTS.find(row=>row.id===id)?.chain).filter(Boolean)).size}/5</strong></div><div><small>AKTYWNE</small><strong>{active ? '1' : '0'}</strong></div></div>
              <div className="section-kicker spaced">DZIENNIK WĄTKÓW</div>
              {Array.from(new Set(SIDE_QUESTS.map(row=>row.chain))).map(chain=> {
                const rows = SIDE_QUESTS.filter(row=>row.chain===chain);
                const done = rows.filter(row=>save.completedIds.includes(row.id)).length;
                return <div className="story-chapter" key={chain}>
                  <div className="story-chapter-heading"><strong>{rows[0].chainTitle}</strong><span>{done}/{rows.length}</span></div>
                  <div className="mini-track"><i style={{width:`${done/rows.length*100}%`}} /></div>
                  {rows.map(row=><div className="log-entry" key={row.id}>{save.completedIds.includes(row.id) ? '✓' : active?.id===row.id ? '◉' : row.levelRequired<=character.level && row.prerequisiteIds.every(id=>save.completedIds.includes(id)) && (!row.requiredStoryDecision || character.storyQuests?.decisions?.[row.requiredStoryDecision.decisionId]===row.requiredStoryDecision.choiceId) ? '◆' : '—'} {row.title} <small> · {row.giver}</small></div>)}
                </div>;
              })}
            </>;
          })()}
        </section>}
        {questTab==='zlecenia' && <section className="panel">
          <div className="section-kicker">TABLICA ZLECEŃ · AUTORSKI SYSTEM IDLE</div><h2>Polowania</h2>
          <p className="muted">Przyjmuj kontrakty na potwory z aktualnego prototypu. Postać automatycznie poluje na wskazany cel, a każde zwycięstwo nad właściwym potworem zwiększa postęp. Nagroda EXP i Yang jest przyznawana automatycznie po wykonaniu zlecenia.</p>
          {character.huntQuests?.active ? (() => { const active = character.huntQuests.active!; return <div className="boss-row"><div><strong className="art-inline"><ArtPic kind="mobs" name={active.mobName} size={28} />{active.mobName}</strong><small>Cel: VNUM {active.mobId} · poziom {active.mobLevel}</small><small>Postęp: {active.progress} / {active.requiredKills} pokonanych</small><div className="mini-track"><i style={{width:`${Math.min(100,active.progress/active.requiredKills*100)}%`}} /></div><small>Nagroda po ukończeniu: {isAtLevelCap(character.level) ? 'EXP: poziom maksymalny' : `+${fmt(active.rewardExp)} EXP`} · +{fmt(active.rewardYang)} Yang</small><small>{character.targetMob?.id === active.mobId ? 'Ten potwór jest aktualnym celem auto walki.' : 'Kontrakt nadal liczy zabójstwa tego potwora, nawet jeśli zmienisz cel polowania.'}</small></div><div className="skill-actions"><span className="status-pill live">AKTYWNE</span><button className="secondary-button" onClick={()=>void abandonActiveHuntContract()}>Porzuć</button></div></div>; })()
          : huntContracts.length ? <div className="boss-list">{huntContracts.map(contract => <div className="boss-row" key={contract.id}><div><strong className="art-inline"><ArtPic kind="mobs" name={contract.mobName} size={28} />Polowanie: {contract.mobName}</strong><small>Potwór poziomu {contract.mobLevel} · VNUM {contract.mobId}</small><small>Cel: pokonaj {contract.requiredKills} potworów</small><small>Nagroda: {expRewardText(character.level, contract.rewardExp, fmt)} · +{fmt(contract.rewardYang)} Yang</small></div><button className="primary-button" onClick={()=>void acceptHuntContractFromBoard(contract)}>Przyjmij</button></div>)}</div>
          : <div className="empty-state"><strong>Brak dostępnych kontraktów na tym poziomie.</strong><p>Rozwiń postać lub sprawdź tablicę po awansie do kolejnego poziomu.</p></div>}
          <div className="section-kicker spaced">POSTĘP ZLECEŃ</div>
          <div className="stat-grid"><div><small>UKOŃCZONE KONTRAKTY</small><strong>{character.huntQuests?.completedIds.length ?? 0}</strong></div><div><small>AKTYWNE ZLECENIE</small><strong>{character.huntQuests?.active ? '1 / 1' : 'BRAK'}</strong></div><div><small>CEL POLOWANIA</small><strong>{character.targetMob?.name ?? 'Brak'}</strong></div></div>
        </section>}
        {questTab==='kampania' && <section className="panel">
          <div className="section-kicker">KAMPANIA FABULARNA · AUTORSKA ŚCIEŻKA POSTĘPU</div><h2>Droga bohatera</h2>
          <p className="muted">Rozdziały kampanii odblokowują się wraz z poziomem postaci. Każde zwycięstwo w walce przybliża Cię do ukończenia bieżącego rozdziału. Postęp jest zapisywany i nagradzany EXP oraz Yang.</p>
          {(() => {
            const save = character.campaign ?? emptyCampaignSave();
            const chapter = currentCampaignChapter(save, character.level);
            const nextLocked = CAMPAIGN_CHAPTERS.find(row => !save.completedChapterIds.includes(row.id) && character.level < row.levelRequired);
            return <>
              {chapter ? <div className="boss-row"><div><strong className="art-inline"><ItemPic vnum={30001} size={26} />{chapter.title}</strong><small>{chapter.description}</small><small>Wymagany poziom: {chapter.levelRequired} · Pokonaj przeciwników: {save.activeChapterId === chapter.id ? save.progress : 0}/{chapter.requiredKills}</small><div className="mini-track"><i style={{width:`${Math.min(100,(save.activeChapterId === chapter.id ? save.progress : 0)/chapter.requiredKills*100)}%`}} /></div><small>Nagroda: {expRewardText(character.level, chapter.rewardExp, fmt)} · +{fmt(chapter.rewardYang)} Yang</small></div><span className="status-pill live">W TOKU</span></div>
              : nextLocked ? <div className="empty-state"><strong>Następny rozdział: {nextLocked.title}</strong><p>Wymagany poziom {nextLocked.levelRequired}. Aktualny poziom: {character.level}.</p></div>
              : <div className="empty-state"><strong>Ukończono wszystkie dostępne rozdziały kampanii.</strong><p>Kolejne rozdziały zostaną dodane w dalszym rozwoju świata.</p></div>}
              <div className="stat-grid"><div><small>UKOŃCZONE ROZDZIAŁY</small><strong>{save.completedChapterIds.length}/{CAMPAIGN_CHAPTERS.length}</strong></div><div><small>POSTĘP KAMPANII</small><strong>{Math.floor(save.completedChapterIds.reduce((sum,id)=>sum+(CAMPAIGN_CHAPTERS.find(row=>row.id===id)?.requiredKills ?? 0),0)).toLocaleString('pl-PL')} / {CAMPAIGN_CHAPTERS.reduce((sum,row)=>sum+row.requiredKills,0)}</strong></div><div><small>POZIOM POSTACI</small><strong>{character.level}</strong></div></div>
              <div className="section-kicker spaced">DZIENNIK KAMPANII</div>
              {CAMPAIGN_CHAPTERS.map(row => <div className="log-entry" key={row.id}>{save.completedChapterIds.includes(row.id) ? '✓' : chapter?.id === row.id ? '◉' : '—'} {row.title} · poziom {row.levelRequired} · {save.completedChapterIds.includes(row.id) ? 'ukończono' : chapter?.id === row.id ? `${save.activeChapterId === row.id ? save.progress : 0}/${row.requiredKills}` : 'zablokowano'}</div>)}
            </>;
          })()}
        </section>}
        {questTab==='archiwum' && <section className="panel"><Fold title="Questy z Wiki" kicker="ARCHIWUM MISJI" defaultOpen><div className="section-kicker">ARCHIWUM MISJI · {(wikiCatalog.quests ?? []).length.toLocaleString('pl-PL')}</div><h2>Questy z Wiki</h2><p className="muted">Katalog źródłowych misji z polskiej Wiki. Dane historyczne są oddzielone od aktywnych kontraktów, które faktycznie wpływają na postęp postaci.</p><input aria-label="Szukaj questa" value={catalogQuery} onChange={e=>setCatalogQuery(e.target.value)} placeholder="Szukaj misji lub ID..." />{filteredWikiQuests.length ? <><div className="boss-list">{filteredWikiQuests.slice(0, limitOf('wikiQuests')).map(q=>{const n=q.normalized ?? {}; return <div className="boss-row wiki-row" key={q.id}><div><strong>{q.name}</strong><small>{n.level ? 'Poziom '+n.level : 'Poziom niepodany'} · {q.id}</small><details className="row-more"><summary>Opis, wymagania i nagroda</summary><p>{String(n.short_description_raw ?? 'Brak krótkiego opisu w szablonie Wiki.')}</p><small>Wymagane: {String(n.required_items_raw ?? '—')}</small><small>Nagroda: {String(n.rewards_raw ?? '—')}</small></details>{(() => { const npc = findNpcQuestGiver(String(n.giver_raw ?? ''), wikiCatalog.npcs ?? []); return npc ? <button className="secondary-button" onClick={()=>{talkToNpc(npc.id);openView('mieszkancy');}}>Porozmawiaj ze zleceniodawcą: {npc.name}</button> : null; })()}{q.source_url && <a href={q.source_url} target="_blank" rel="noreferrer">Otwórz źródło Wiki ↗</a>}</div></div>})}</div>{moreOf('wikiQuests', filteredWikiQuests.length)}</> : <div className="empty-state"><strong>Nie znaleziono misji.</strong></div>}</Fold></section>}
      </>}
      {view==='bestiariusz' && <section className="panel"><div className="section-kicker">ENCYCLOPEDIA POTWORÓW · {protoMobs.length.toLocaleString('pl-PL')}</div><h2>Bestiariusz</h2><p className="muted tiny">Cele polowania z kompletnymi danymi: {mobCombatReadiness.huntable.toLocaleString('pl-PL')} · Potwory bez kompletu statystyk: {mobCombatReadiness.incomplete.toLocaleString('pl-PL')}. Bossowie i królowie są obsługiwani przez osobny system walk.</p>
        <div className="collection-progress" aria-label="Postęp Bestiariusza"><div><small>ODKRYTE WPISY (POTWORY, BOSSOWIE, METINY)</small><strong>{bestiaryDiscovered.toLocaleString('pl-PL')} / {bestiaryTotal.toLocaleString('pl-PL')}</strong></div><div className="progress-track"><i style={{ width: `${bestiaryTotal ? Math.floor(bestiaryDiscovered / bestiaryTotal * 100) : 0}%` }} /></div><small className="muted tiny">Liczniki pokonań zwykłych potworów są zapisywane od wersji Stage 18; bossowie i Metiny korzystają z dotychczasowych zwycięstw.</small></div>
        <InnerTabs label="Rodzaj wpisu" tabs={BESTIARY_KINDS} active={bestiaryFilters.kind} onSelect={kind => { setBestiaryFilters(prev => ({ ...prev, kind })); setListLimits(prev => ({ ...prev, mobs: LIST_STEP })); }} />
        <div className="filter-row">
          <label><span>Mapa</span><select value={bestiaryFilters.mapId} onChange={e => { const mapId = e.target.value; setBestiaryFilters(prev => ({ ...prev, mapId })); setListLimits(prev => ({ ...prev, mobs: LIST_STEP })); }}><option value="">Wszystkie mapy</option>{worldLocations.filter(row => !row.comingSoon).map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
          <label><span>Poziom</span><select value={bestiaryFilters.level} onChange={e => { const level = e.target.value as BestiaryFilters['level']; setBestiaryFilters(prev => ({ ...prev, level })); setListLimits(prev => ({ ...prev, mobs: LIST_STEP })); }}>{BESTIARY_LEVEL_BANDS.map(row => <option key={row.id} value={row.id}>{row.label}</option>)}</select></label>
          <label><span>Status</span><select value={bestiaryFilters.status} onChange={e => { const status = e.target.value as BestiaryFilters['status']; setBestiaryFilters(prev => ({ ...prev, status })); setListLimits(prev => ({ ...prev, mobs: LIST_STEP })); }}>{BESTIARY_STATUSES.map(row => <option key={row.id} value={row.id}>{row.label}</option>)}</select></label>
        </div>
        <input aria-label="Szukaj potwora" value={catalogQuery} onChange={e=>setCatalogQuery(e.target.value)} placeholder="Szukaj potwora, VNUM lub rangi..." />{bestiaryMobs.length ? <><p className="muted tiny">Wyniki: {bestiaryMobs.length.toLocaleString('pl-PL')}</p><div className="boss-list">{bestiaryMobs.slice(0, limitOf('mobs')).map(mob=>{ const kind = bestiaryKindOf(mob, bossIdSet); const found = isMobDiscovered(character, mob.id); const defeats = defeatsOf(character, mob.id); const places = worldLocations.filter(row => !row.comingSoon && (row.monsterIds.includes(mob.id) || row.bossIds.includes(mob.id) || row.metinIds.includes(mob.id))).map(row => row.name); return <div className={`boss-row with-art ${found ? '' : 'undiscovered'}`} key={mob.id}><ArtPic kind="mobs" name={mob.name} size={56} className="row-art" /><div><strong>{mob.name ?? 'Nieznany potwór'}</strong><small>{kind === 'boss' ? 'Boss' : kind === 'metin' ? 'Kamień Metin' : kind === 'monster' ? 'Potwór' : mob.type} · <span className={`status-pill ${found ? 'live' : ''}`}>{found ? 'Odkryty' : 'Nieodkryty'}</span>{defeats > 0 ? ` · Pokonano: ${defeats.toLocaleString('pl-PL')}` : ''}</small><small>VNUM {mob.id} · Poziom {mob.level ?? '—'} · {mob.rank} · {mob.battleType}</small>{places.length ? <small>Występowanie: {places.slice(0, 4).join(', ')}{places.length > 4 ? ` +${places.length - 4}` : ''}</small> : null}<small>HP {mob.hp?.toLocaleString('pl-PL') ?? '—'} · DMG {mob.damageMin ?? '—'}–{mob.damageMax ?? '—'} · DEF {mob.defense ?? '—'} · Typ ataku: {mob.battleType}</small><details className="row-more"><summary>Odporności, bonusy i drop</summary><small>Regeneracja HP: {mob.regenPercent ?? 0}% co {Math.max(1, mob.regenCycle ?? 1)} s</small><small>Kategoria: {({APPLY_ATTBONUS_UNDEAD:'Nieumarli',APPLY_ATTBONUS_DEVIL:'Diabły',APPLY_ATTBONUS_ANIMAL:'Zwierzęta',APPLY_ATTBONUS_ORC:'Orki',APPLY_ATTBONUS_MILGYO:'Mistycy',APPLY_ATTBONUS_INSECT:'Insekty',APPLY_ATTBONUS_DESERT:'Potwory Pustyni',APPLY_ATTBONUS_HUMAN:'Ludzie',APPLY_ATTBONUS_MONSTER:'Potwory'} as Record<string,string>)[classifyMobRaceFlags(mob.raceFlags,mob.type).raceBonus ?? ''] ?? 'Brak kategorii'} · Żywioł: {{fire:'Ogień',wind:'Wiatr',lightning:'Błyskawice',ice:'Lód',earth:'Ziemia',dark:'Mrok',neutral:'Neutralny'}[classifyMobRaceFlags(mob.raceFlags,mob.type).element ?? 'neutral']}</small><small>EXP {mob.exp?.toLocaleString('pl-PL') ?? '—'} · Yang {mob.goldMin ?? '—'}–{mob.goldMax ?? '—'} · Drop VNUM {mob.dropItem || '—'}</small><small>Odporności: {Object.entries(mob.resistances).filter(([,v])=>v!==null&&v!==0).map(([k,v])=>`${({sword:'Miecze',twoHand:'Broń dwuręczna',dagger:'Sztylety',bell:'Dzwony',fan:'Wachlarze',bow:'Łuki',fire:'Ogień',electric:'Błyskawice',magic:'Magia',wind:'Wiatr',poison:'Trucizna'} as Record<string,string>)[k] ?? k} ${v}`).join(' · ') || 'brak'}</small>{((mob.enchant?.poison ?? 0) > 0 || (mob.enchant?.stun ?? 0) > 0 || (mob.enchant?.critical ?? 0) > 0 || (mob.enchant?.penetrate ?? 0) > 0) && <small>Enchanty: trucizna {mob.enchant?.poison ?? 0}% · ogłuszenie {mob.enchant?.stun ?? 0}% · krytyk {metin2CombatChance(mob.enchant?.critical ?? 0)}% · przebicie {metin2CombatChance(mob.enchant?.penetrate ?? 0)}%</small>}<small>Twój ekwipunek: +{mobRaceDamageBonus(character, classifyMobRaceFlags(mob.raceFlags,mob.type))}% obrażeń przeciwko tej kategorii · {mobElementResistance(character, classifyMobRaceFlags(mob.raceFlags,mob.type))}% odporności na żywioł · {mobWeaponResistance(character, mob)}% odporności na Twoją broń</small>{mob.drops?.some(group=>group.entries.length) ? <><small>Drop — dotknij ikony, aby zobaczyć nazwę i szansę:</small><div className="item-grid compact">{mob.drops.flatMap(group=>group.entries.map(d=>({group,d}))).slice(0,16).map(({group,d},index)=>{const chance=mobDropChancePercent(group,d);return <ItemIcon key={`${group.type}-${d.itemVnum}-${index}`} size="sm" name={d.itemName ?? `VNUM ${d.itemVnum}`} proto={protoItemById.get(d.itemVnum)} vnum={d.itemVnum} quantity={d.quantity} refineLevel={effectiveRefineLevel(d.itemName ?? '', undefined)} details={[`Szansa: ${chance===null?'—':`${chance.toLocaleString('pl-PL',{maximumFractionDigits:6})}%`}`, group.type==='kill'&&group.killDrop ? `Grupa kill: 1/${group.killDrop}` : null, group.type==='limit' ? `Od poziomu ${group.levelLimit ?? '?'}` : null]} />;})}</div>{mob.drops.reduce((sum,group)=>sum+group.entries.length,0)>16 && <small>+{mob.drops.reduce((sum,group)=>sum+group.entries.length,0)-16} kolejnych</small>}</> : <small>Brak tabeli dropu dla tego potwora w zaimportowanym źródle.</small>}</details>{mob.rank!=='BOSS'&&mob.rank!=='KING'&&<button className="secondary-button" disabled={mob.hp===null||mob.damageMin===null||mob.damageMax===null||mob.defense===null||mob.exp===null||mob.goldMin===null||mob.goldMax===null} title={mob.hp===null||mob.damageMin===null||mob.damageMax===null||mob.defense===null||mob.exp===null||mob.goldMin===null||mob.goldMax===null?'Brak kompletnych statystyk walki w prototypie serwera':''} onClick={()=>void chooseHuntTarget(mob)}>{mob.hp===null||mob.damageMin===null||mob.damageMax===null||mob.defense===null||mob.exp===null||mob.goldMin===null||mob.goldMax===null?'Brak statystyk walki':'Poluj na tego potwora'}</button>}{kind === 'boss' && <button className="secondary-button" onClick={() => openView('bossowie')}>Przejdź do bossów</button>}</div></div>; })}</div>{moreOf('mobs', bestiaryMobs.length)}</> : <div className="empty-state"><strong>Nie znaleziono potworów.</strong><p>Zmień filtry mapy, poziomu lub statusu.</p></div>}<p className="muted tiny">Lista jest stronicowana przyciskiem „Pokaż kolejne”. Szanse dropu to neutralne wartości bazowe przeliczone z protokołu; nie uwzględniają premii premium, eventów ani modyfikatorów różnicy poziomów. Dane pochodzą z TMP4 2023.</p>
        <Fold title="Potwory z polskiej Wiki" kicker="ARCHIWUM WIKI"><div className="section-kicker spaced">POTWORY Z POLSKIEJ WIKI · {(wikiCatalog.monsters ?? []).length.toLocaleString('pl-PL')}</div><p className="muted tiny">Poziom, EXP i opis dropu pochodzą z Wiki. HP, obrażenia i obrona nie są dostępne w rozpoznanym szablonie Wiki, więc nie są tu zgadywane. Statystyki walki powyżej pochodzą osobno z prototypu serwera.</p>{filteredWikiMonsters.length ? <><div className="boss-list">{filteredWikiMonsters.slice(0, limitOf('wikiMobs')).map(m=>{const n=m.normalized ?? {}; return <div className="boss-row wiki-row" key={m.id}><div><strong>{m.name}</strong><small>{m.id} · Poziom {String(n.level ?? '—')} · EXP {String(n.base_exp ?? '—')} · {String(n.race ?? 'rasa niepodana')}</small><details className="row-more"><summary>Występowanie i drop</summary><small>Występowanie: {String(n.spawn_locations_raw ?? '—')}</small><small>Drop broni: {String(n.weapon_drops_raw ?? '—')}</small><small>Drop zbroi: {String(n.armor_drops_raw ?? '—')}</small><small>Pozostały drop: {String(n.other_drops_raw ?? '—')}</small></details>{m.source_url && <a href={m.source_url} target="_blank" rel="noreferrer">Otwórz źródło Wiki ↗</a>}</div></div>})}</div>{moreOf('wikiMobs', filteredWikiMonsters.length)}</> : <div className="empty-state"><strong>Nie znaleziono potworów Wiki.</strong></div>}</Fold>
      </section>}
      {view==='kolekcja' && <section className="panel discovery-collection">
        <div className="section-kicker">KOLEKCJA ODKRYWCY{discoveryProgress ? ` · ${discoveryProgress.all.discovered.toLocaleString('pl-PL')} / ${discoveryProgress.all.total.toLocaleString('pl-PL')}` : ''}</div><h2>Kolekcja Odkrywcy</h2>
        <p className="muted tiny">Mapy, potwory, bossowie, Kamienie Metin, NPC i systemy gry pochodzą z istniejących danych (polska Wiki, mob_proto, lista bossów). Wpis odkrywa się, gdy pokonasz przeciwnika, porozmawiasz z NPC lub skorzystasz z systemu. Kolekcja nie daje bonusów bojowych — za postęp odbierasz nagrody celów odkrywcy i odblokowujesz kosmetyczne tytuły.</p>
        {!collectionReady || !discovery || !discoveryProgress ? <div className="empty-state"><strong>Wczytywanie danych świata…</strong></div> : <>
          <div className="collection-summary">{DISCOVERY_CATEGORIES.map(row => <button key={row.id} className={`collection-chip ${collectionCategory === row.id ? 'active' : ''}`} onClick={() => { setCollectionCategory(row.id); setListLimits(prev => ({ ...prev, collection: LIST_STEP })); }}><small>{row.label}</small><strong>{discoveryProgress[row.id].discovered}/{discoveryProgress[row.id].total}</strong><span className="progress-track"><i style={{ width: `${discoveryProgress[row.id].percent}%` }} /></span></button>)}</div>
          <Fold title="Cele odkrywcy" kicker="CELE DŁUGOTERMINOWE" defaultOpen>
            <p className="muted tiny">Cele liczone z kolekcji. Progi 25%, 50% i 100% dają jednorazowe nagrody materiałowe (bez EXP i Yang); część progów odblokowuje też tytuł kosmetyczny.</p>
            {claimableExplorerGoals(explorerGoals).length > 0 && <button className="primary-button" onClick={() => void claimExplorerGoals(claimableExplorerGoals(explorerGoals).map(goal => goal.id))}>Odbierz nagrody celów ({claimableExplorerGoals(explorerGoals).length})</button>}
            <div className="boss-list">{nextExplorerGoals(explorerGoals, 4).map(goal => <div className="boss-row" key={goal.id}><div><strong>{goal.title}</strong><small>{goal.description}</small><div className="progress-track"><i style={{ width: `${Math.floor(goal.progress / goal.target * 100)}%` }} /></div><small>{goal.progress}/{goal.target}{goal.unlocksTitle ? ` · Tytuł: ${goal.unlocksTitle.name}` : ''}</small>{goal.reward ? <div className="item-grid compact">{goal.reward.map(item => <ItemIcon key={item.vnum} size="sm" name={item.name} proto={protoItemById.get(item.vnum)} vnum={item.vnum} quantity={item.quantity} />)}</div> : null}</div></div>)}</div>
            <details className="row-more"><summary>Wszystkie cele ({explorerGoals.filter(goal => goal.done).length}/{explorerGoals.length})</summary><div className="boss-list">{explorerGoals.map(goal => <div className={`boss-row ${goal.done ? '' : 'undiscovered'}`} key={goal.id}><div><strong>{goal.done ? '✓ ' : ''}{goal.title}</strong><small>{goal.description} · {goal.progress}/{goal.target}</small>{goal.reward ? <small>Nagroda: {goal.reward.map(item => `${item.name} ×${item.quantity}`).join(', ')}{goal.claimed ? ' · odebrano' : ''}</small> : null}</div>{goal.done && goal.reward && !goal.claimed ? <button className="secondary-button" onClick={() => void claimExplorerGoals([goal.id])}>Odbierz</button> : null}</div>)}</div></details>
          </Fold>
          <InnerTabs label="Kategoria kolekcji" tabs={DISCOVERY_CATEGORIES} active={collectionCategory} onSelect={category => { setCollectionCategory(category); setListLimits(prev => ({ ...prev, collection: LIST_STEP })); }} />
          <p className="muted tiny">{DISCOVERY_CATEGORIES.find(row => row.id === collectionCategory)?.label}: odkryto {discoveryProgress[collectionCategory].discovered} z {discoveryProgress[collectionCategory].total} ({discoveryProgress[collectionCategory].percent}%).</p>
          <div className="boss-list">{discovery[collectionCategory].slice(0, limitOf('collection')).map(entry => <div className={`boss-row with-art ${entry.discovered ? '' : 'undiscovered'}`} key={entry.id}>
            {'vnum' in entry.art ? <span className="art-pic row-art" style={{ width: 56, height: 56 }}><ItemPic vnum={entry.art.vnum} size={40} /></span> : <ArtPic kind={entry.art.kind} name={entry.art.name} size={56} className="row-art" />}
            <div><strong>{entry.name}</strong><small><span className={`status-pill ${entry.discovered ? 'live' : ''}`}>{entry.discovered ? 'Odkryte' : 'Nieodkryte'}</span>{entry.count ? ` · Pokonano: ${entry.count.toLocaleString('pl-PL')}` : ''}</small><small>{entry.description}</small>{entry.places.length ? <small>Występowanie: {entry.places.slice(0, 3).join(', ')}{entry.places.length > 3 ? ` +${entry.places.length - 3}` : ''}</small> : null}</div>
            <button className="secondary-button" onClick={() => { if (entry.category === 'npcs') talkToNpc(entry.id.slice(4)); if (entry.category === 'monsters' || entry.category === 'metins') { openView('bestiariusz'); setCatalogQuery(entry.name); return; } openView(entry.link); }}>{entry.category === 'npcs' ? 'Porozmawiaj' : entry.category === 'maps' ? 'Lokacje walki' : entry.category === 'bosses' ? 'Bossowie' : entry.category === 'systems' ? 'Otwórz' : 'Bestiariusz'}</button>
          </div>)}</div>{moreOf('collection', discovery[collectionCategory].length)}
        </>}
      </section>}
      {view==='swiat' && <section className="panel"><div className="section-kicker">ATLAS ŚWIATA · {(wikiCatalog.maps ?? []).length.toLocaleString('pl-PL')} MAP</div><h2>Mapy i lokacje</h2><p className="muted">Informacje, teleporty, metiny, NPC i potwory pochodzą z polskiej Wiki. Dane map nie zmieniają mechaniki walki.</p><input aria-label="Szukaj mapy" value={catalogQuery} onChange={e=>setCatalogQuery(e.target.value)} placeholder="Szukaj mapy, imperium lub ID..." />{filteredWikiMaps.length ? <><div className="boss-list">{filteredWikiMaps.slice(0, limitOf('maps')).map(m=>{const n=m.normalized ?? {}; return <div className="boss-row wiki-row" key={m.id}><div><strong>{m.name}</strong><small>{String(n.empire ?? 'Imperium niepodane')} · {m.id}</small><details className="row-more"><summary>Opis, teleporty, NPC i potwory</summary><p>{String(n.information_raw ?? 'Brak opisu mapy.')}</p><small>Teleporty: {String(n.teleports_raw ?? '—')}</small><small>Metiny: {String(n.metins_raw ?? '—')}</small><small>NPC: {String(n.npcs_raw ?? '—')}</small><small>Potwory: {String(n.monsters_raw ?? '—')}</small></details>{m.source_url && <a href={m.source_url} target="_blank" rel="noreferrer">Otwórz źródło Wiki ↗</a>}</div></div>})}</div>{moreOf('maps', filteredWikiMaps.length)}</> : <div className="empty-state"><strong>Nie znaleziono map.</strong></div>}
        <Fold title="Umiejętności z Wiki" kicker="ARCHIWUM WIKI"><div className="section-kicker spaced">UMIEJĘTNOŚCI · {(wikiCatalog.skills ?? []).length}</div>{filteredWikiSkills.length ? <div className="boss-list">{filteredWikiSkills.map(skill=>{const n=skill.normalized ?? {}; return <div className="boss-row wiki-row" key={skill.id}><div><strong>{skill.name}</strong><small>{String(n.class ?? 'Klasa niepodana')} · {String(n.type ?? '—')} · cooldown {String(n.cooldown_seconds ?? '—')} s · koszt PE {String(n.mana_cost ?? '—')}</small><p>{String(n.effect ?? n.description_raw ?? 'Brak opisu.')}</p>{skill.source_url && <a href={skill.source_url} target="_blank" rel="noreferrer">Otwórz źródło Wiki ↗</a>}</div></div>})}</div> : <p className="muted tiny">Brak wyników umiejętności.</p>}</Fold>
      </section>}
      {view==='przedmioty' && <section className="panel"><div className="section-kicker">ENCYKLOPEDIA</div><h2>Przedmioty</h2>
        <div className="section-kicker spaced">KATALOG PRZEDMIOTÓW · {protoItems.length.toLocaleString('pl-PL')}</div><input aria-label="Szukaj przedmiotu" value={catalogQuery} onChange={e=>setCatalogQuery(e.target.value)} placeholder="Szukaj nazwy, VNUM lub typu..." /><label className="catalog-filter"><input type="checkbox" checked={equipableOnly} onChange={e=>setEquipableOnly(e.target.checked)} /> Pokaż tylko przedmioty możliwe do założenia przez moją postać</label>{filteredItems.length ? <><div className="boss-list">{filteredItems.slice(0, limitOf('items')).map(item=><div className="boss-row" key={item.id}><div><strong>{item.name ?? 'Nieznany przedmiot'}</strong><small>VNUM {item.id} · {item.type} / {item.subtype}{formatBlockedClasses(item.antiFlag) ? ` · Niedostępny dla: ${formatBlockedClasses(item.antiFlag)}` : ''}{item.limits.some(limit=>limit.type==='LEVEL'&&typeof limit.value==='number'&&limit.value>0) ? ` · Wymagany poziom ${Math.max(...item.limits.filter(limit=>limit.type==='LEVEL'&&typeof limit.value==='number').map(limit=>limit.value as number))}` : ''}</small><small>{item.applies.filter(a=>a.type!=='APPLY_NONE' && a.value!==0).map(a=>`${applyLabel(a.type)}: ${a.value}`).join(' · ') || 'Brak dodatkowych bonusów'}{item.values.some(v=>v!==0 && v!==null) ? ` · Wartości: ${item.values.join(' / ')}` : ''}{item.refine ? ` · Refine VNUM ${item.refine} · RefineSet ${item.refineSet ?? '—'}` : ''}</small>{slotForItem(item) && <small>Porównanie z założonym: {compareItemBonuses(item, character.equipment?.[slotForItem(item)!]).join(' · ')}</small>}</div></div>)}</div>{moreOf('items', filteredItems.length)}</> : <div className="empty-state"><strong>Nie znaleziono przedmiotów.</strong></div>}<p className="muted tiny">Wyświetlono maksymalnie 60 wyników. Dane źródłowe pochodzą z prototypu TMP4 2023; nazwy są pobrane z plików polskiej lokalizacji.</p>
        <Fold title="Broń i zbroje z Wiki" kicker="ARCHIWUM WIKI"><div className="section-kicker spaced">ARCHIWUM WIKI · BROŃ I ZBROJE</div><p className="muted tiny">Poziomy, wartości ataku/obrony i koszty ulepszeń pochodzą z Wiki. Nie są automatycznie używane jako statystyki postaci.</p>{wikiWeaponsAndArmors.length ? <><div className="boss-list">{wikiWeaponsAndArmors.slice(0, limitOf('wikiGear')).map(row=>{const n=row.normalized ?? {}; const weapon=(wikiCatalog.weapons ?? []).some(x=>x.id===row.id); const values=weapon?n.attack_values_by_upgrade:n.defense_by_upgrade; return <div className="boss-row wiki-row" key={row.id}><div><strong>{row.name}</strong><small>{weapon?'Broń':'Zbroja'} · {row.id} · {n.class ? String(n.class) : 'Klasa niepodana'} · poziom {String(n.required_level ?? (Array.isArray(n.required_level_range)?n.required_level_range.join('–'):'—'))}</small><small>{weapon?'Atak':'Obrona'}: {values && typeof values==='object' ? Object.entries(values as Record<string,unknown>).slice(0,4).map(([k,v])=>'+ '+k+': '+(Array.isArray(v)?v.join('–'):String(v))).join(' · ') : 'brak danych'} · Koszt ulepszenia: {n.upgrade_costs && typeof n.upgrade_costs==='object' ? Object.entries(n.upgrade_costs as Record<string,unknown>).slice(0,3).map(([k,v])=>'+'+k+': '+v).join(' · ') : '—'}</small>{row.source_url && <a href={row.source_url} target="_blank" rel="noreferrer">Otwórz źródło Wiki ↗</a>}</div></div>})}</div>{moreOf('wikiGear', wikiWeaponsAndArmors.length)}</> : <div className="empty-state"><strong>Katalog Wiki ładuje się lub jest niedostępny.</strong></div>}</Fold>
        <Fold title="Katalog przedmiotów Wiki" kicker="ARCHIWUM WIKI"><div className="section-kicker spaced">KATALOG PRZEDMIOTÓW WIKI · {(wikiCatalog.items ?? []).length.toLocaleString('pl-PL')}</div><p className="muted tiny">Lista nazw przedmiotów i odnośników do oryginalnych stron Wiki.</p>{filteredWikiItems.length ? <><div className="boss-list">{filteredWikiItems.slice(0, limitOf('wikiItems')).map(item=><div className="boss-row" key={item.id}><div><strong>{item.name}</strong><small>{item.id}</small>{item.source_url && <a href={item.source_url} target="_blank" rel="noreferrer">Otwórz źródło Wiki ↗</a>}</div></div>)}</div>{moreOf('wikiItems', filteredWikiItems.length)}</> : <div className="empty-state"><strong>Nie znaleziono przedmiotów Wiki.</strong></div>}</Fold>
      </section>}
      {view==='ustawienia' && <section className="panel character-roster" aria-label="Postacie">
        <div className="section-kicker">POSTACIE · {roster.length} / {MAX_CHARACTERS}</div><h2>Twoje postacie</h2>
        <p className="muted tiny">Wszystkie postacie robią postęp w tym samym czasie: po przełączeniu postać rozlicza czas nieobecności jak po zamknięciu gry (do 8 h).</p>
        <div className="roster-list">{roster.map(row => { const klass = classes.find(c => c.id === row.classId); const spec = klass?.specs.find(sp => sp.id === row.specializationId); const active = row.id === character.id; return <div className={`roster-row ${active ? 'active' : ''}`} key={row.id}>
          <ArtPic kind="classes" name={klass?.name} size={48} className="row-art" />
          <span className="roster-main"><strong>{row.name}</strong><small>{klass?.name ?? ''} · {spec?.name ?? ''} · Poz. {row.level}</small></span>
          <span className="roster-actions">{active ? <span className="status-pill live">Aktywna</span> : <button className="secondary-button" onClick={() => void switchCharacter(row.id)}>Graj</button>}<button className="secondary-button roster-delete" onClick={() => void removeCharacter(row)} aria-label={`Usuń postać ${row.name}`}>Usuń</button></span>
        </div>; })}</div>
        <button className="primary-button" disabled={roster.length >= MAX_CHARACTERS} onClick={() => { setName(''); setCreatingCharacter(true); if (typeof window.scrollTo === 'function') window.scrollTo({ top: 0 }); }}>{roster.length >= MAX_CHARACTERS ? `Limit ${MAX_CHARACTERS} postaci` : 'Nowa postać'}</button>
      </section>}
      {view==='ustawienia' && <section className="panel"><div className="section-kicker">DANE I ZAPIS</div><h2>Ustawienia</h2><button className="secondary-button" onClick={()=>void exportSave()}>Eksportuj zapis postaci</button><label className="secondary-button file-button">Importuj zapis<input type="file" accept="application/json" onChange={e=>void handleImport(e.target.files?.[0])}/></label><IconPackPanel /><div className="data-status"><strong>Lokalna baza gry</strong><span>Rekordy załadowane z paczek JSON</span>{Object.entries(dataCounts).map(([k,v])=><div key={k}><span>{k}.json</span><b>{v.toLocaleString('pl-PL')}</b></div>)}</div><p className="muted tiny">Katalog Wiki: {wikiManifest.imported_at ? new Date(wikiManifest.imported_at).toLocaleString('pl-PL') : 'oczekuje na dane'} · źródło: Metin2 Wiki PL.</p><p className="muted tiny">Zera oznaczają brak rekordów w danym pliku. Proto TMP4 2023 i dane polskiej Wiki są osobnymi źródłami; nie należy ich traktować jako tej samej wersji serwera.</p></section>}
      <BottomNav active={mainTab} badges={tabBadges} onSelect={selectTab} />
    </>}
    {message && <div className="toast" role="status">{message}<button onClick={()=>setMessage('')} aria-label="Zamknij komunikat">×</button></div>}
    <footer>STONES CHRONICLES <span>·</span> WERSJA ROZWOJOWA {APP_VERSION}</footer>
  </main>;
}

/** Y5: suwak progu automatycznych mikstur PŻ (0% = wyłączone). */
function HpPotionSlider({ value, onChange, owned }: { value: number; onChange: (percent: number) => void; owned?: number }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return <div className="boss-row hp-potion-slider"><div><strong>Automatyczne mikstury PŻ: {draft === 0 ? 'WYŁ.' : `poniżej ${draft}% PŻ`}</strong>
    <small>Postać sama pije Czerwoną Miksturę, gdy PŻ spadną poniżej progu — w polowaniu, offline i w walce z bossem. Najpierw najmniejsza wystarczająca. Ustawienie jest zapamiętywane (domyślnie {DEFAULT_HP_POTION_THRESHOLD}%).{owned !== undefined ? ` Masz ${owned.toLocaleString('pl-PL')} szt.` : ''}</small>
    <input type="range" min={0} max={MAX_HP_POTION_THRESHOLD} step={5} value={draft} aria-label="Próg mikstur PŻ w procentach"
      onChange={event => setDraft(Number(event.target.value))}
      onPointerUp={() => onChange(draft)} onTouchEnd={() => onChange(draft)} onKeyUp={() => onChange(draft)} onBlur={() => { if (draft !== value) onChange(draft); }} /></div></div>;
}
