import type { CharacterSave, InventoryEntry } from '../database/db';

/** Mikstury PE: VNUM i ilość PE (`values[1]`) z item_proto; ceny w sklepie z `shopBuy` (src/game/shop.ts). */
export const MP_POTIONS = [
  { vnum: 27004, name: 'Niebieska Mikstura(M)', mp: 100 },
  { vnum: 27005, name: 'Niebieska Mikstura(Ś)', mp: 250 },
  { vnum: 27006, name: 'Niebieska Mikstura(D)', mp: 400 }
] as const;

/**
 * Mikstury PŻ (decyzja Y5, 18.12.2026): VNUM i ilość PŻ (`values[0]`) z item_proto; ceny w sklepie z `shopBuy`.
 */
export const HP_POTIONS = [
  { vnum: 27001, name: 'Czerwona Mikstura(M)', hp: 300 },
  { vnum: 27002, name: 'Czerwona Mikstura(Ś)', hp: 800 },
  { vnum: 27003, name: 'Czerwona Mikstura(D)', hp: 1200 }
] as const;

/** Domyślny próg automatycznych mikstur PŻ (% maks. PŻ); 0 wyłącza mechanikę. */
export const DEFAULT_HP_POTION_THRESHOLD = 50;
export const MAX_HP_POTION_THRESHOLD = 90;

export function hpPotionThreshold(c: Pick<CharacterSave, 'autoHpPotionPercent'>): number {
  const value = c.autoHpPotionPercent;
  if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULT_HP_POTION_THRESHOLD;
  return Math.max(0, Math.min(MAX_HP_POTION_THRESHOLD, Math.round(value)));
}

/**
 * D-10-0 (decyzja właściciela 19.12.2026): domyślny próg pozostaje 50%, ale przed pierwszą walką z bossem w sesji, gdy próg
 * jest niższy niż próg kalibracji bossów (90%), gra pyta, czy ustawić 90%. Odpowiedź „nie” zostawia ustawienie gracza.
 */
export function shouldAskForBossHpThreshold(c: Pick<CharacterSave, 'autoHpPotionPercent'>, alreadyAskedThisSession: boolean): boolean {
  return !alreadyAskedThisSession && hpPotionThreshold(c) < MAX_HP_POTION_THRESHOLD;
}
export function bossHpThresholdQuestion(c: Pick<CharacterSave, 'autoHpPotionPercent'>, hpPotionsOwned?: number): string {
  // Stage 11F: bez Czerwonych Mikstur próg nic nie zmienia — gracz dowiaduje się o tym przed walką, a nie z dziennika po porażce.
  const stockNote = hpPotionsOwned === undefined ? '' : hpPotionsOwned > 0
    ? `\nMasz ${hpPotionsOwned} Czerwonych Mikstur (bossowie 103–110 zużywają ich zwykle 20–40 na walkę).`
    : '\nNie masz Czerwonych Mikstur — próg nie zadziała. Kup je u Handlarza (zakładka NPC → Handlarz).';
  return `Próg automatycznych mikstur PŻ wynosi ${hpPotionThreshold(c)}%. Bossowie są skalibrowani „na styk” przy progu ${MAX_HP_POTION_THRESHOLD}%.${stockNote}\n\nOK — ustaw ${MAX_HP_POTION_THRESHOLD}% i rozpocznij walkę.\nAnuluj — walcz z obecnym progiem.\n\nPytanie pojawia się raz na sesję.`;
}

/** Łączna liczba Czerwonych Mikstur, których automat może użyć (Stage 11F). */
export function hpPotionStock(inventory: readonly InventoryEntry[]): number {
  return HP_POTIONS.reduce((sum, potion) => sum + mpPotionCount(inventory, potion.vnum), 0);
}

const usablePotionEntry = (entry: InventoryEntry, vnum: number) =>
  entry.vnum === vnum && entry.source === 'server-proto' && Number.isSafeInteger(entry.quantity) && entry.quantity > 0 &&
  entry.expiresAt === undefined && (entry.refineLevel ?? 0) === 0 && !entry.dragonSoulAdditionalApplies?.length;

export function mpPotionCount(inventory: readonly InventoryEntry[], vnum: number): number {
  return inventory.filter(entry => usablePotionEntry(entry, vnum)).reduce((sum, entry) => sum + entry.quantity, 0);
}

/**
 * Automatyczne użycie Niebieskiej Mikstury (decyzja właściciela 18.12.2026): tylko gdy gotowa umiejętność
 * nie ma wystarczająco PE. Wybiera najmniejszą miksturę pokrywającą brak, a jeśli żadna nie wystarcza — największą.
 * `autoMpPotions === false` wyłącza mechanikę.
 */
export function drinkMpPotion(c: CharacterSave, missingMp: number, effectiveMaxMp: number): { character: CharacterSave; potion: (typeof MP_POTIONS)[number]; restored: number } | null {
  if (c.autoMpPotions === false || !(missingMp > 0) || c.mp >= effectiveMaxMp) return null;
  const owned = MP_POTIONS.filter(potion => mpPotionCount(c.inventory, potion.vnum) > 0);
  if (!owned.length) return null;
  const potion = owned.find(candidate => candidate.mp >= missingMp) ?? owned[owned.length - 1];
  let consumed = false;
  const inventory = c.inventory.map(entry => {
    if (consumed || !usablePotionEntry(entry, potion.vnum)) return entry;
    consumed = true;
    return { ...entry, quantity: entry.quantity - 1 };
  }).filter(entry => entry.quantity > 0);
  const mp = Math.min(effectiveMaxMp, c.mp + potion.mp);
  return { character: { ...c, inventory, mp }, potion, restored: mp - c.mp };
}

/**
 * Automatyczne użycie Czerwonej Mikstury (decyzja Y5, 18.12.2026): gdy PŻ spadną poniżej progu ustawionego suwakiem
 * (`autoHpPotionPercent`, domyślnie 50% — decyzja 19.12.2026, 0 = wyłączone). Wybiera najmniejszą miksturę pokrywającą brak do pełnych PŻ,
 * a jeśli żadna nie wystarcza — największą. Jedna mikstura na wywołanie (po każdym otrzymanym ciosie lub ticku trucizny).
 */
/**
 * Decyzja właściciela 19.12.2026: postać z 0 PŻ przy rozpoczęciu walki pije Czerwone Mikstury z ekwipunku aż do 100% maks. PŻ
 * (najmniejsza wystarczająca, w razie potrzeby kolejne). Bez mikstur — nic się nie zmienia. Działa niezależnie od progu auto-mikstur.
 */
export function refillHpFromZero(c: CharacterSave, effectiveMaxHp: number): { character: CharacterSave; used: { vnum: number; name: string; count: number }[]; restored: number } | null {
  if (c.hp > 0 || !(effectiveMaxHp > 0)) return null;
  let hp = 0;
  let inventory = c.inventory;
  const used = new Map<number, { vnum: number; name: string; count: number }>();
  while (hp < effectiveMaxHp) {
    const owned = HP_POTIONS.filter(potion => mpPotionCount(inventory, potion.vnum) > 0);
    if (!owned.length) break;
    const missing = effectiveMaxHp - hp;
    const potion = owned.find(candidate => candidate.hp >= missing) ?? owned[owned.length - 1];
    let consumed = false;
    inventory = inventory.map(entry => {
      if (consumed || !usablePotionEntry(entry, potion.vnum)) return entry;
      consumed = true;
      return { ...entry, quantity: entry.quantity - 1 };
    }).filter(entry => entry.quantity > 0);
    if (!consumed) break;
    hp = Math.min(effectiveMaxHp, hp + potion.hp);
    const row = used.get(potion.vnum) ?? { vnum: potion.vnum, name: potion.name, count: 0 };
    used.set(potion.vnum, { ...row, count: row.count + 1 });
  }
  if (!used.size) return null;
  return { character: { ...c, inventory, hp }, used: [...used.values()], restored: hp };
}

export function drinkHpPotion(c: CharacterSave, effectiveMaxHp: number): { character: CharacterSave; potion: (typeof HP_POTIONS)[number]; restored: number } | null {
  const threshold = hpPotionThreshold(c);
  if (threshold <= 0 || !(c.hp > 0) || !(effectiveMaxHp > 0) || c.hp >= effectiveMaxHp * threshold / 100) return null;
  const owned = HP_POTIONS.filter(potion => mpPotionCount(c.inventory, potion.vnum) > 0);
  if (!owned.length) return null;
  const missing = effectiveMaxHp - c.hp;
  const potion = owned.find(candidate => candidate.hp >= missing) ?? owned[owned.length - 1];
  let consumed = false;
  const inventory = c.inventory.map(entry => {
    if (consumed || !usablePotionEntry(entry, potion.vnum)) return entry;
    consumed = true;
    return { ...entry, quantity: entry.quantity - 1 };
  }).filter(entry => entry.quantity > 0);
  const hp = Math.min(effectiveMaxHp, c.hp + potion.hp);
  return { character: { ...c, inventory, hp }, potion, restored: hp - c.hp };
}
