/**
 * Autorska grafika nakładek na broń: wektorowa, generowana z palety i motywu.
 * Nie używa żadnych zasobów z gry Metin2 ani z innych źródeł. Zmienia wyłącznie wygląd.
 */
export type SkinMotif = 'polish' | 'flame' | 'bolt' | 'crown' | 'scale' | 'eclipse' | 'axe' | 'frost' | 'web' | 'venom' | 'ember' | 'leaf';

export interface WeaponSkinArtSpec { blade: [string, string]; glow: string; accent: string; motif: SkinMotif }

const DEFAULT_ART: WeaponSkinArtSpec = { blade: ['#e8ecf2', '#8d97a6'], glow: '#b8c4d6', accent: '#dfbd82', motif: 'polish' };

export const WEAPON_SKIN_ART: Readonly<Record<string, WeaponSkinArtSpec>> = {
  'steel-glow': DEFAULT_ART,
  'crimson-dragon': { blade: ['#ffd2c8', '#b2342a'], glow: '#ff6a4d', accent: '#ffcf70', motif: 'flame' },
  'azure-tempest': { blade: ['#d8f0ff', '#3b82c4'], glow: '#59b8ff', accent: '#fff3a8', motif: 'bolt' },
  'obsidian-king': { blade: ['#6b6478', '#15131c'], glow: '#8c6bd6', accent: '#e8c46a', motif: 'crown' },
  'beran-wrath': { blade: ['#ffe0b0', '#9b3b1a'], glow: '#ff9a3c', accent: '#ffe27a', motif: 'scale' },
  'beran-emperor': { blade: ['#fff0c4', '#b07d1c'], glow: '#ffd23c', accent: '#ff7a3c', motif: 'scale' },
  'beran-eclipse': { blade: ['#3a3350', '#0b0912'], glow: '#ffb84d', accent: '#ffe9a8', motif: 'eclipse' },
  'orc-warlord': { blade: ['#c7e6b0', '#3f6a2a'], glow: '#7bd44a', accent: '#d9c28a', motif: 'axe' },
  'blue-death-frost': { blade: ['#e6f6ff', '#5aa4d6'], glow: '#8fd8ff', accent: '#ffffff', motif: 'frost' },
  'witchfrost': { blade: ['#f1fbff', '#7fb8d8'], glow: '#b8ecff', accent: '#e6d4ff', motif: 'frost' },
  'spider-empress': { blade: ['#5a4a6a', '#1a1222'], glow: '#b06ad6', accent: '#e8d8f4', motif: 'web' },
  'spider-venom': { blade: ['#d6f2a8', '#4a7a1c'], glow: '#9be03a', accent: '#f4ffc8', motif: 'venom' },
  'dragon-ember': { blade: ['#ffd8a8', '#a8300f'], glow: '#ff5a1f', accent: '#ffd23c', motif: 'ember' },
  'ancient-roots': { blade: ['#cfe6b8', '#5c4a2a'], glow: '#6fbf5a', accent: '#b88a4a', motif: 'leaf' }
};

export function weaponSkinArtFor(id: unknown): WeaponSkinArtSpec {
  return (typeof id === 'string' && WEAPON_SKIN_ART[id]) || DEFAULT_ART;
}
