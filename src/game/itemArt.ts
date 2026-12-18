// Autorskie ikony przedmiotów Stones Chronicles (bez grafik Metin2/Gameforge).
// Czysta logika: kategoria grafiki, kolory i ranga na podstawie danych item_proto.
import { blockedClassesByAntiFlag } from './itemRules';

export type ItemArtKind =
  | 'sword' | 'twohand' | 'dagger' | 'bow' | 'arrow' | 'bell' | 'fan' | 'spear'
  | 'armor' | 'helmet' | 'shield' | 'boots' | 'bracelet' | 'necklace' | 'earrings' | 'belt'
  | 'costume' | 'hair' | 'potion' | 'scroll' | 'book' | 'soulstone' | 'dragonstone' | 'ore'
  | 'material' | 'chest' | 'quest' | 'fish' | 'food' | 'key' | 'gem' | 'unknown';

export interface ItemArtProto {
  id?: number;
  name?: string | null;
  type?: string | null;
  subtype?: string | null;
  wear?: string | null;
  antiFlag?: string | null;
  limits?: { type: string; value: number | string | null }[] | null;
}

const WEAPON: Record<string, ItemArtKind> = {
  WEAPON_SWORD: 'sword', WEAPON_TWO_HANDED: 'twohand', WEAPON_DAGGER: 'dagger', WEAPON_BOW: 'bow',
  WEAPON_ARROW: 'arrow', WEAPON_BELL: 'bell', WEAPON_FAN: 'fan', WEAPON_MOUNT_SPEAR: 'spear'
};
const ARMOR: Record<string, ItemArtKind> = {
  ARMOR_BODY: 'armor', ARMOR_HEAD: 'helmet', ARMOR_SHIELD: 'shield', ARMOR_FOOTS: 'boots',
  ARMOR_WRIST: 'bracelet', ARMOR_NECK: 'necklace', ARMOR_EAR: 'earrings'
};

export function itemArtKind(proto: ItemArtProto | undefined, fallbackName = ''): ItemArtKind {
  const name = (proto?.name ?? fallbackName ?? '').toLowerCase();
  const type = proto?.type ?? '';
  const subtype = proto?.subtype ?? '';
  if (type === 'ITEM_WEAPON') return WEAPON[subtype] ?? 'sword';
  if (type === 'ITEM_ARMOR') return ARMOR[subtype] ?? 'armor';
  if (type === 'ITEM_BELT') return 'belt';
  if (type === 'ITEM_COSTUME') return subtype === 'COSTUME_HAIR' ? 'hair' : 'costume';
  if (type === 'ITEM_METIN') return 'soulstone';
  if (type === 'ITEM_DS') return 'dragonstone';
  if (type === 'ITEM_SKILLBOOK' || /księga|ksiega/.test(name)) return 'book';
  if (type === 'ITEM_GIFTBOX' || type === 'ITEM_TREASURE_BOX' || /szkatuł|skrzyni|sakiewk|paczk/.test(name)) return 'chest';
  if (type === 'ITEM_TREASURE_KEY' || /klucz/.test(name)) return 'key';
  if (type === 'ITEM_FISH') return 'fish';
  if (/mikstur|eliksir|napój|wywar|butelk/.test(name) || subtype.startsWith('USE_POTION')) return 'potion';
  if (/zwój|zwoj|rada pustelnika|list|mapa/.test(name)) return 'scroll';
  if (/pieczon|mięso|papka|robak/.test(name)) return 'food';
  if (/kamień kowala|magiczny kamień|marmur|perła|diament|klejnot|kryształ/.test(name)) return 'gem';
  if (/odłamek|ruda|metal|żelazo|srebro|złoto/.test(name) || type === 'ITEM_RESOURCE') return 'ore';
  if (type === 'ITEM_QUEST' || type === 'ITEM_SPECIAL') return 'quest';
  if (type === 'ITEM_MATERIAL') return 'material';
  return 'unknown';
}

/** Kolory grafiki: stały odcień dla danego VNUM (różne bronie wyglądają różnie), mikstury według nazwy. */
export function itemArtPalette(proto: ItemArtProto | undefined, fallbackName = ''): { main: string; accent: string } {
  const name = (proto?.name ?? fallbackName ?? '').toLowerCase();
  if (/czerwon/.test(name)) return { main: '#c93a3a', accent: '#ff9a8a' };
  if (/niebiesk/.test(name)) return { main: '#2f63c9', accent: '#8fb4ff' };
  if (/zielon/.test(name)) return { main: '#2f9a55', accent: '#8be0a8' };
  if (/fiolet/.test(name)) return { main: '#7a3fc0', accent: '#c9a2ff' };
  if (/złot|zlot/.test(name)) return { main: '#c79a2e', accent: '#ffe08a' };
  const hues = [32, 200, 0, 140, 270, 48, 180, 320];
  const seed = Math.abs(proto?.id ?? [...name].reduce((sum, char) => sum + char.charCodeAt(0), 0));
  const hue = hues[seed % hues.length];
  return { main: `hsl(${hue} 45% 52%)`, accent: `hsl(${hue} 70% 78%)` };
}

export type ItemRarity = { id: 'common' | 'uncommon' | 'rare' | 'epic' | 'quest'; label: string; color: string };

/** Ranga wizualna (tylko wygląd ramki): zależy od poziomu ulepszenia albo rodzaju przedmiotu. */
export function itemRarity(proto: ItemArtProto | undefined, refineLevel = 0): ItemRarity {
  if (proto?.type === 'ITEM_QUEST') return { id: 'quest', label: 'Przedmiot fabularny', color: '#d6b66e' };
  if (refineLevel >= 9) return { id: 'epic', label: 'Epicki', color: '#b07cff' };
  if (refineLevel >= 7) return { id: 'rare', label: 'Rzadki', color: '#5a9cff' };
  if (refineLevel >= 4) return { id: 'uncommon', label: 'Niepospolity', color: '#58c27a' };
  return { id: 'common', label: 'Zwykły', color: '#a08a62' };
}

const CLASS_LABEL: Record<string, string> = { warrior: 'Wojownik', ninja: 'Ninja', sura: 'Sura', shaman: 'Szaman' };

export function isWearableProto(proto: ItemArtProto | undefined): boolean {
  return proto?.type === 'ITEM_WEAPON' || proto?.type === 'ITEM_ARMOR' || proto?.type === 'ITEM_BELT' || proto?.type === 'ITEM_COSTUME';
}

/** Linie opisu do okienka po dotknięciu ikony: poziom, „Do ubrania”, klasy. */
export function itemTooltipFacts(proto: ItemArtProto | undefined): string[] {
  if (!proto) return [];
  const facts: string[] = [];
  const level = Number(proto.limits?.find(limit => limit.type === 'LEVEL')?.value ?? 0);
  if (Number.isFinite(level) && level > 0) facts.push(`Od poziomu: ${level}`);
  if (isWearableProto(proto)) {
    facts.push('[ Do ubrania ]');
    const blocked = new Set(blockedClassesByAntiFlag(proto.antiFlag));
    const allowed = Object.keys(CLASS_LABEL).filter(id => !blocked.has(id as never)).map(id => CLASS_LABEL[id]);
    if (allowed.length && allowed.length < 4) facts.push(allowed.join(' '));
    else if (allowed.length === 4) facts.push('Wszystkie klasy');
  }
  return facts;
}
