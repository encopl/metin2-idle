import type { BiologistSave, BiologistTask } from './biologist';
import { BIOLOGIST_TASKS } from './biologistTasks';

/**
 * Dropy przedmiotów misji i Kamieni Duszy (decyzje właściciela L1, 18.12.2026). Autorski balans Idle.
 *
 * - Przedmiot aktywnego zadania Biologa wypada z potworów wskazanych przez polską Wiki (pole „pochodzenie”),
 *   bez ograniczeń poziomu (także przy przewadze 20+ poziomów i poniżej wymaganego poziomu zadania).
 * - Przedmiot końcowy zadania (Kamień Duszy Jinunggyi itd.) wypada z każdego kamienia Metin, gdy zadanie jest aktywne.
 * - Kamienie Duszy do osadzania (+0–+4) wypadają z każdego kamienia Metin: poniżej poziomu 45 tylko +0–+2,
 *   od poziomu 45 tylko +3 i +4.
 */
export const BIOLOGIST_ITEM_DROP_CHANCE = 0.02;
/** Notatka Przywódcy wypada wyłącznie z bossów (30-minutowy cooldown), więc ma wyższą szansę. */
export const BIOLOGIST_BOSS_ITEM_DROP_CHANCE = 0.2;
export const BIOLOGIST_COMPLETION_STONE_DROP_CHANCE = 0.05;
export const SOUL_STONE_DROP_CHANCE = 0.05;
export const SOUL_STONE_HIGH_GRADE_MIN_METIN_LEVEL = 45;

/** VNUM-y potworów z mob_proto dla źródeł z Wiki; Czerw. Konar: potwory Czerwonego Lasu (reguła Idle, Wiki nie podaje źródła). */
export const BIOLOGIST_ITEM_SOURCES: Readonly<Record<number, readonly number[]>> = {
  30006: [601, 636, 656],
  30047: [706, 756],
  30015: [1001],
  // Decyzja D3 (18.12.2026): poza Golemem z Wiki także Góra Sohan (Lodowy Golem, Zaczarowany Lód, Wredny Zaczarowany Lód, Lodowy Wieloryb Zab.).
  30050: [1137, 1107, 1101, 1171, 1102],
  30165: [2301, 2303, 2304, 2305, 2313, 2315],
  30166: [1401, 1402, 1403, 1601, 1602, 1603],
  30167: [2311, 2312, 2313, 2314, 2315],
  // Decyzja D4 (18.12.2026): poza bossami z Wiki także potwory Krainy Gigantów (zwykła szansa 2%).
  30168: [1901, 1092, 791, 1091, 2091, 2206, 2191, 792, 1093, 3590, 3090, 3290, 3291, 3490, 3690, 3190, 2495, 3912, 3890, 3913, 3491, 2598, 1401, 1402, 1403, 1601, 1602, 1603]
};
/** Źródła-bossowie Notatki Przywódcy (z Wiki): szansa 20%. Potwory Krainy Gigantów mają zwykłe 2%. */
export const BIOLOGIST_BOSS_SOURCES: Readonly<Record<number, readonly number[]>> = {
  30168: [1901, 1092, 791, 1091, 2091, 2206, 2191, 792, 1093, 3590, 3090, 3290, 3291, 3490, 3690, 3190, 2495, 3912, 3890, 3913, 3491, 2598]
};

/** Kamienie Duszy do osadzania z item_proto: VNUM = 28000 + 100 × stopień + przesunięcie rodzaju. */
export const SOUL_STONE_KINDS = [
  { offset: 0, name: 'Kamień Duszy Masakry' }, { offset: 4, name: 'Kamień Duszy Paranoi' },
  { offset: 8, name: 'Kamień Duszy Traumy' }, { offset: 12, name: 'Kamień Duszy Likanów' },
  { offset: 30, name: 'Kamień Duszy Penetr.' }, { offset: 31, name: 'Kamień Duszy Śmierci' },
  { offset: 32, name: 'Kamień Duszy Powtórki' }, { offset: 33, name: 'Kamień Duszy Wojownika' },
  { offset: 34, name: 'Kamień Duszy Ninja' }, { offset: 35, name: 'Kamień Duszy Sury' },
  { offset: 36, name: 'Kamień Duszy Szamana' }, { offset: 37, name: 'Kamień Duszy Potwora' },
  { offset: 38, name: 'Kamień Duszy Uchylenia' }, { offset: 39, name: 'Kamień Duszy Uniku' },
  { offset: 40, name: 'Kamień Duszy Magii' }, { offset: 42, name: 'Kamień Duszy Obrony' },
  { offset: 43, name: 'Kamień Duszy Przysp.' }
] as const;

/**
 * Decyzja właściciela (18.12.2026): z dropu usunięto rodzaje bez efektu w grze idle — premie przeciw klasom
 * (Wojownika, Ninja, Sury, Szamana), szybkość zaklęć (Powtórki), szybkość ruchu (Przysp.) oraz cztery rodzaje
 * z nietypowymi bonusami w TMP4 (Masakry, Paranoi, Traumy, Likanów). Kamienie tych rodzajów, które gracz już ma,
 * nadal można osadzić.
 */
const SOUL_STONE_DROP_OFFSETS: readonly number[] = [30, 31, 37, 38, 39, 40, 42];
export const SOUL_STONE_DROP_KINDS = SOUL_STONE_KINDS.filter(kind => SOUL_STONE_DROP_OFFSETS.includes(kind.offset));

export function soulStoneVnum(offset: number, grade: number): number {
  return 28000 + grade * 100 + offset;
}

export type QuestDrop = { vnum: number; name: string; quantity: number };

/** Aktywne zadanie Biologa: pierwsze nieukończone w łańcuchu (poziom postaci nie ma znaczenia dla dropu). */
export function activeBiologistTask(save: BiologistSave | null | undefined): BiologistTask | null {
  const completed = save?.completedTaskIds ?? [];
  return BIOLOGIST_TASKS.find(task => !completed.includes(task.id) && (!task.requiresTaskId || completed.includes(task.requiresTaskId))) ?? null;
}

const roll = (random: () => number): number | null => {
  const value = random();
  return Number.isFinite(value) && value >= 0 && value < 1 ? value : null;
};

export function rollBiologistQuestDrops(
  save: BiologistSave | null | undefined,
  mob: { id: number; mobType?: string },
  random: () => number = Math.random
): QuestDrop[] {
  const task = activeBiologistTask(save);
  if (!task) return [];
  const drops: QuestDrop[] = [];
  const awaitingCompletion = save?.taskId === task.id && save.awaitingCompletionItem === true;
  if (!awaitingCompletion && (BIOLOGIST_ITEM_SOURCES[task.itemVnum] ?? []).includes(mob.id)) {
    const chance = (BIOLOGIST_BOSS_SOURCES[task.itemVnum] ?? []).includes(mob.id) ? BIOLOGIST_BOSS_ITEM_DROP_CHANCE : BIOLOGIST_ITEM_DROP_CHANCE;
    const value = roll(random);
    if (value !== null && value < chance) drops.push({ vnum: task.itemVnum, name: task.itemName, quantity: 1 });
  }
  if (task.completionItemVnum !== undefined && task.completionItemName && mob.mobType?.toUpperCase() === 'STONE') {
    const value = roll(random);
    if (value !== null && value < BIOLOGIST_COMPLETION_STONE_DROP_CHANCE) drops.push({ vnum: task.completionItemVnum, name: task.completionItemName, quantity: 1 });
  }
  return drops;
}

/** Kamień Duszy do osadzania z kamienia Metin (5%): poniżej poz. 45 stopnie +0–+2, od poz. 45 tylko +3 (75%) i +4 (25%). */
export function rollSoulStoneDrop(metin: { mobType?: string; level: number | null }, random: () => number = Math.random): QuestDrop | null {
  if (metin.mobType?.toUpperCase() !== 'STONE') return null;
  const chanceRoll = roll(random);
  if (chanceRoll === null || chanceRoll >= SOUL_STONE_DROP_CHANCE) return null;
  const kindRoll = roll(random);
  const gradeRoll = roll(random);
  if (kindRoll === null || gradeRoll === null) return null;
  const kind = SOUL_STONE_DROP_KINDS[Math.floor(kindRoll * SOUL_STONE_DROP_KINDS.length)];
  const high = (metin.level ?? 0) >= SOUL_STONE_HIGH_GRADE_MIN_METIN_LEVEL;
  const grade = high ? (gradeRoll < 0.75 ? 3 : 4) : Math.floor(gradeRoll * 3);
  return { vnum: soulStoneVnum(kind.offset, grade), name: `${kind.name}+${grade}`, quantity: 1 };
}
