import { describe, expect, it } from 'vitest';
import { isWeaponSkinUnlocked, unlockedWeaponSkins, weaponSkinForId, WEAPON_SKINS } from './weaponSkins';

describe('autorski katalog nakładek na broń', () => {
  it('ma unikalne stabilne identyfikatory i nie udaje VNUM-ów item_proto', () => {
    const ids = WEAPON_SKINS.map(skin => skin.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const skin of WEAPON_SKINS) {
      expect(skin.id).toMatch(/^[a-z0-9-]+$/);
      expect(Number.isSafeInteger(skin.unlockLevel)).toBe(true);
      expect(skin.unlockLevel).toBeGreaterThanOrEqual(1);
      expect(skin.icon.trim().length).toBeGreaterThan(0);
      expect(skin).not.toHaveProperty('vnum');
      expect(skin).not.toHaveProperty('applies');
    }
  });

  it('odblokowuje wyglądy według poziomu, bez wpływu na statystyki postaci', () => {
    expect(unlockedWeaponSkins(1).map(skin => skin.id)).toEqual(['steel-glow']);
    expect(unlockedWeaponSkins(74).map(skin => skin.id)).toEqual(['steel-glow', 'crimson-dragon']);
    expect(unlockedWeaponSkins(75).map(skin => skin.id)).toContain('azure-tempest');
    expect(unlockedWeaponSkins(90).map(skin => skin.id)).toHaveLength(4);
    expect(isWeaponSkinUnlocked('obsidian-king', 89)).toBe(false);
    expect(isWeaponSkinUnlocked('obsidian-king', 90)).toBe(true);
    expect(isWeaponSkinUnlocked('unknown-skin', 99)).toBe(false);
    expect(unlockedWeaponSkins(Number.NaN)).toEqual([]);
  });

  it('bezpiecznie rozpoznaje wyłącznie znane identyfikatory', () => {
    expect(weaponSkinForId('steel-glow')?.name).toBe('Stalowy Blask');
    expect(weaponSkinForId('2493')).toBeUndefined();
    expect(weaponSkinForId(null)).toBeUndefined();
  });
});
