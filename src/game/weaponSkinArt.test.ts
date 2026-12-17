import { describe, expect, it } from 'vitest';
import { WEAPON_SKINS } from './weaponSkins';
import { WEAPON_SKIN_ART, weaponSkinArtFor } from './weaponSkinArt';

describe('grafika nakładek na broń', () => {
  it('każda nakładka z katalogu ma własną grafikę i poprawne kolory', () => {
    for (const skin of WEAPON_SKINS) {
      const art = WEAPON_SKIN_ART[skin.id];
      expect(art, skin.id).toBeDefined();
      for (const color of [...art.blade, art.glow, art.accent]) expect(color).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });
  it('nie ma grafik dla nieistniejących nakładek, a nieznany identyfikator ma bezpieczną wartość domyślną', () => {
    const ids = new Set(WEAPON_SKINS.map(skin => skin.id));
    for (const id of Object.keys(WEAPON_SKIN_ART)) expect(ids.has(id), id).toBe(true);
    expect(weaponSkinArtFor('nie-istnieje').motif).toBe('polish');
    expect(weaponSkinArtFor(null).motif).toBe('polish');
  });
  it('nakładki zmieniają wyłącznie wygląd: grafika nie niesie żadnych bonusów', () => {
    for (const art of Object.values(WEAPON_SKIN_ART)) expect(Object.keys(art).sort()).toEqual(['accent', 'blade', 'glow', 'motif']);
  });
});
