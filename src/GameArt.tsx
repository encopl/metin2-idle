// Oryginalne grafiki Metin2 zapisane w grze: ikony przedmiotów, potwory/bossowie, NPC, mapy, chowańce.
// Bez rysunków zastępczych: gdy grafiki brak, zostaje sama ramka.
import { useSyncExternalStore } from 'react';
import { artUrl, iconPackVersion, itemPicUrl, subscribeIconPack, type ArtKind } from './game/iconPack';

function useIcons() { useSyncExternalStore(subscribeIconPack, iconPackVersion, iconPackVersion); }

/** Ikona przedmiotu po VNUM-ie (np. jako ikona sekcji, alertu, skrótu). */
export function ItemPic({ vnum, size = 24, className = '' }: { vnum: number; size?: number; className?: string }) {
  useIcons();
  const url = itemPicUrl(vnum);
  return url ? <img className={`item-pic ${className}`} src={url} alt="" width={size} height={size} draggable={false} loading="lazy" decoding="async" /> : <span className={`item-pic empty ${className}`} style={{ width: size, height: size }} aria-hidden="true" />;
}

/** Portret potwora/bossa/NPC/mapy/chowańca z Wiki; `fallbackVnum` — oryginalna ikona przedmiotu, gdy portretu brak. */
export function ArtPic({ kind, name, size = 48, fallbackVnum, className = '' }: { kind: ArtKind; name: string | null | undefined; size?: number; fallbackVnum?: number; className?: string }) {
  useIcons();
  const url = artUrl(kind, name) ?? (fallbackVnum ? itemPicUrl(fallbackVnum) : null);
  return <span className={`art-pic art-${kind} ${className}`} style={{ width: size, height: size }} aria-hidden="true">
    {url ? <img src={url} alt="" draggable={false} loading="lazy" decoding="async" /> : null}
  </span>;
}

/** Panorama mapy z Wiki (oryginalna grafika mapy Metin2); bez grafiki zostaje sama ramka. */
export function MapArt({ name, className = '' }: { name: string; className?: string }) {
  useIcons();
  const url = artUrl('maps', name);
  return <span className={`map-art ${url ? '' : 'empty'} ${className}`} aria-hidden="true">
    {url ? <img src={url} alt="" draggable={false} loading="lazy" decoding="async" /> : null}
  </span>;
}
