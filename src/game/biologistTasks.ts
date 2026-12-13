import type { BiologistTask } from './biologist';

// Dane wymagań i nagród pochodzą z oficjalnej polskiej Metin2 Wiki.
// VNUM-y przedmiotów zweryfikowano w dołączonym proto_items.json (TMP4 2023).
// Bonusy szybkości są przechowywane jako premie biologa; ich wpływ na symulację ruchu/ataku jest osobnym etapem.
export const BIOLOGIST_TASKS: BiologistTask[] = [
  {
    id: 'biologist-research-1',
    title: 'Badania Biologa 1 – Zęby Orków',
    levelRequired: 30,
    itemVnum: 30006,
    itemName: 'Ząb Orka',
    requiredCount: 10,
    acceptanceChance: 60,
    cooldownMs: 12 * 60 * 60 * 1000,
    completionItemVnum: 30220,
    completionItemName: 'Kamień Duszy Jinunggyi',
    reward: { moveSpeedPercent: 10 },
    rewardItems: [{ vnum: 50109, name: 'Czerw. Ebonit. Szkatuła', quantity: 1 }],
    source: 'wiki',
    sourceUrl: 'https://pl-wiki.metin2.gameforge.com/index.php/Badania_Biologa_1'
  },
  {
    id: 'biologist-research-2',
    title: 'Badania Biologa 2 – Księgi Klątw',
    levelRequired: 40,
    itemVnum: 30047,
    itemName: 'Księga Klątw',
    requiredCount: 15,
    acceptanceChance: 60,
    cooldownMs: 12 * 60 * 60 * 1000,
    completionItemVnum: 30221,
    completionItemName: 'Świątynny Kamień Duszy',
    requiresTaskId: 'biologist-research-1',
    reward: { attackSpeedPercent: 5 },
    rewardItems: [{ vnum: 50110, name: 'Drog. Ebonit. Szkatułka', quantity: 1 }],
    source: 'wiki',
    sourceUrl: 'https://pl-wiki.metin2.gameforge.com/index.php/Badania_Biologa_2'
  },
  {
    id: 'biologist-research-3',
    title: 'Badania Biologa 3 – Pamiątki Po Demonie',
    levelRequired: 50,
    itemVnum: 30015,
    itemName: 'Pamiątka Po Demonie',
    requiredCount: 15,
    acceptanceChance: 60,
    cooldownMs: 22 * 60 * 60 * 1000,
    completionItemVnum: 30222,
    completionItemName: 'Kamień Duszy Sagyi',
    requiresTaskId: 'biologist-research-2',
    reward: { defense: 60 },
    rewardItems: [{ vnum: 50111, name: 'Żółta Ebonit. Szkatułka', quantity: 1 }],
    source: 'wiki',
    sourceUrl: 'https://pl-wiki.metin2.gameforge.com/index.php/Badania_Biologa_3'
  },
  {
    id: 'biologist-research-4',
    title: 'Badania Biologa 4 – Matowe Lody',
    levelRequired: 60,
    itemVnum: 30050,
    itemName: 'Matowy Lód',
    requiredCount: 20,
    acceptanceChance: 60,
    cooldownMs: 22 * 60 * 60 * 1000,
    completionItemVnum: 30223,
    completionItemName: 'Kamień Duszy Aurtumryu',
    requiresTaskId: 'biologist-research-3',
    reward: { attack: 50 },
    rewardItems: [{ vnum: 50112, name: 'J.Ziel. Ebon. Szkat.', quantity: 1 }],
    source: 'wiki',
    sourceUrl: 'https://pl-wiki.metin2.gameforge.com/index.php/Badania_Biologa_4'
  }
];
