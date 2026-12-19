/**
 * Mapy łowieckie (decyzja właściciela T1, 18.12.2026).
 *
 * Przylądek Smoczego Ognia — lista potworów, bossów i Metinów z polskiej Wiki
 * (https://pl-wiki.metin2.gameforge.com/index.php/Przyl%C4%85dek_Smoczego_Ognia), VNUM-y i statystyki z mob_proto.
 * Wejście od poziomu 90 (Wiki: teleport od Lv 90).
 *
 * Reguła Idle: na tej mapie potwory dają EXP, Yang i drop postaciom do poziomu 120 włącznie, także gdy różnica
 * poziomów przekracza ogólną granicę 20 poziomów (najwyższe zwykłe potwory mapy mają poz. 95–101, więc bez tej
 * reguły nagrody kończyłyby się na poz. 114–120). Statystyki potworów pozostają źródłowe.
 */
import { isAtLevelCap } from './expCurve';

export interface HuntMapMob { id: number; name: string; group: string }
export interface HuntMap {
  id: string; name: string; minLevel: number; rewardMaxLevel: number; source: string;
  mobs: readonly HuntMapMob[]; bossIds: readonly number[]; metinIds: readonly number[];
  groups: readonly { name: string; element: string; bonuses: string }[];
  npcs: readonly string[];
}

export const CAPE_OF_DRAGON_FIRE: HuntMap = {
  id: 'cape-dragon-fire',
  name: 'Przylądek Smoczego Ognia',
  minLevel: 90,
  rewardMaxLevel: 120,
  source: 'https://pl-wiki.metin2.gameforge.com/index.php/Przyl%C4%85dek_Smoczego_Ognia',
  groups: [
    { name: 'Amazońscy Ludzie', element: 'Ziemia', bonuses: 'Silny przeciwko Ludziom, Siła Ziemi' },
    { name: 'Gnolle', element: 'Ziemia', bonuses: 'Silny przeciwko Zwierzętom, Siła Ziemi' },
    { name: 'Mantykory', element: 'Wiatr', bonuses: 'Silny przeciwko Zwierzętom, Siła Wiatru' }
  ],
  mobs: [
    { id: 3501, name: 'Czerwona Amazonka', group: 'Amazońscy Ludzie' },
    { id: 3502, name: 'Czerwony Asasyn', group: 'Amazońscy Ludzie' },
    { id: 3503, name: 'Czerwony Mag', group: 'Amazońscy Ludzie' },
    { id: 3504, name: 'Czerwony Kat', group: 'Amazońscy Ludzie' },
    { id: 3505, name: 'Czarny Generał', group: 'Amazońscy Ludzie' },
    { id: 3001, name: 'Gnoll Wojownik', group: 'Gnolle' },
    { id: 3002, name: 'Gnoll Łucznik', group: 'Gnolle' },
    { id: 3003, name: 'Gnoll Obrońca', group: 'Gnolle' },
    { id: 3004, name: 'Gnoll Mag', group: 'Gnolle' },
    { id: 3005, name: 'Gnoll Generał', group: 'Gnolle' },
    { id: 3201, name: 'Mantykora Wojownik', group: 'Mantykory' },
    { id: 3202, name: 'Mantykora Żołnierz', group: 'Mantykory' },
    { id: 3203, name: 'Mantykora Mag', group: 'Mantykory' },
    { id: 3204, name: 'Mantykora Kat', group: 'Mantykory' },
    { id: 3205, name: 'Generał Kor', group: 'Mantykory' }
  ],
  bossIds: [3090, 3091, 3290, 3291, 3590],
  metinIds: [8051, 8052],
  npcs: ['Jae-Seon Kim — przerabianie broni 80+9 → 87+0', 'Alchemik (System Energii) — Odłamki Energii']
};

export const HUNT_MAPS: readonly HuntMap[] = [CAPE_OF_DRAGON_FIRE];

const mapByMobId = new Map<number, HuntMap>();
for (const map of HUNT_MAPS) for (const id of [...map.mobs.map(m => m.id), ...map.bossIds, ...map.metinIds]) mapByMobId.set(id, map);

export function huntMapForMob(mobId: number | null | undefined): HuntMap | null {
  return mobId === null || mobId === undefined ? null : mapByMobId.get(mobId) ?? null;
}

/** Czy reguła mapy przyznaje nagrody mimo ogólnej granicy różnicy poziomów. */
export function mapGrantsRewardsDespiteLevelGap(characterLevel: number, mobId: number | null | undefined): boolean {
  const map = huntMapForMob(mobId);
  // D-10-1 (decyzja właściciela 19.12.2026): stare zapisy z poziomem powyżej limitu 120 (D-C1) też dostają tu Yang i drop
  // (EXP i tak nie jest naliczany na poziomie maksymalnym).
  return map !== null && (characterLevel <= map.rewardMaxLevel || isAtLevelCap(characterLevel));
}
