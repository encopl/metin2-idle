// Wygląd nakładki kosmetycznej: oryginalna ikona broni z Metin2 + autorski efekt nakładki
// (zabarwienie samej broni, poświata i animowane cząsteczki: jad, płomienie, szron, iskry, liście…).
import type { CSSProperties } from 'react';
import { useSyncExternalStore } from 'react';
import { iconPackVersion, itemPicUrl, subscribeIconPack } from './game/iconPack';
import { weaponSkinForId } from './game/weaponSkins';

const PARTICLES = 7;

/** Sama aura (bez broni) — nakładana na kafelek założonej broni. */
export function WeaponSkinAura({ skinId }: { skinId: string | null | undefined }) {
  const skin = weaponSkinForId(skinId);
  if (!skin) return null;
  const style = { '--fx-glow': skin.fx.glow, '--fx-accent': skin.fx.accent, '--fx-tint': skin.fx.tint } as CSSProperties;
  return <span className={`skin-aura fx-${skin.fx.pattern}`} style={style} aria-hidden="true">
    {Array.from({ length: PARTICLES }, (_, index) => <i key={index} style={{ '--i': index } as CSSProperties} />)}
  </span>;
}

/** Podgląd nakładki: broń (założona albo wzorcowa) z zabarwieniem i efektem nakładki. */
export function WeaponSkinLook({ skinId, weaponVnum, size = 72 }: { skinId: string | null | undefined; weaponVnum?: number; size?: number }) {
  useSyncExternalStore(subscribeIconPack, iconPackVersion, iconPackVersion);
  const skin = weaponSkinForId(skinId);
  const vnum = weaponVnum ?? skin?.artVnum ?? 10;
  const url = itemPicUrl(vnum) ?? itemPicUrl(skin?.artVnum ?? 10);
  const style = { width: size, height: size, ...(skin ? { '--fx-glow': skin.fx.glow, '--fx-accent': skin.fx.accent, '--fx-tint': skin.fx.tint } : {}) } as CSSProperties;
  return <span className={`skin-look ${skin ? `fx-${skin.fx.pattern}` : 'fx-none'}`} style={style} aria-hidden="true">
    {skin ? <span className="skin-look-bg" /> : null}
    {url ? <img className="skin-look-weapon" src={url} alt="" draggable={false} /> : null}
    {skin && url ? <span className="skin-look-tint" style={{ WebkitMaskImage: `url(${url})`, maskImage: `url(${url})` }} /> : null}
    {skin ? <span className="skin-aura">{Array.from({ length: PARTICLES }, (_, index) => <i key={index} style={{ '--i': index } as CSSProperties} />)}</span> : null}
  </span>;
}
