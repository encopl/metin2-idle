export interface NpcDirectoryEntry {
  id: string;
  name: string;
}

export type NpcServiceDestination = 'biolog' | 'alchemia' | 'ekwipunek' | 'questy';

export function normalizeNpcMarkup(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/\{\{(?:tm|npc)\|([^}|]+)(?:\|[^}]*)?\}\}/gi, '$1')
    .replace(/\[\[File:[^\]]+\]\]/gi, ' ')
    .replace(/\[\[([^|\]]+)(?:\|[^\]]+)?\]\]/g, '$1')
    .replace(/[*:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function npcDestinationFor(name: string, functionRaw = ''): NpcServiceDestination {
  const searchable = (name + ' ' + functionRaw).toLocaleLowerCase('pl-PL');
  if (/biolog chaegirab|\bbiolog\b/.test(searchable)) return 'biolog';
  if (/alchemik/.test(searchable)) return 'alchemia';
  if (/kowal|płatnerz|jubiler/.test(searchable)) return 'ekwipunek';
  return 'questy';
}

export function findNpcQuestGiver(raw: string, npcs: readonly NpcDirectoryEntry[]): NpcDirectoryEntry | null {
  const giver = normalizeNpcMarkup(raw).toLocaleLowerCase('pl-PL');
  if (!giver) return null;
  const exact = npcs.find(npc => npc.name.toLocaleLowerCase('pl-PL') === giver);
  if (exact) return exact;
  const candidates = npcs
    .filter(npc => npc.name.length > 3 && giver.includes(npc.name.toLocaleLowerCase('pl-PL')))
    .sort((a, b) => b.name.length - a.name.length);
  return candidates[0] ?? null;
}
