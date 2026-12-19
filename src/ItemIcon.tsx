import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { iconPackVersion, iconUrlsForItem, subscribeIconPack } from './game/iconPack';
import { itemRarity, itemTooltipFacts, type ItemArtKind, type ItemArtProto } from './game/itemArt';

/** Autorska grafika przedmiotu (SVG 64×64). */
export function ItemArt({ kind, main, accent }: { kind: ItemArtKind; main: string; accent: string }) {
  const metal = '#d9dde3';
  const dark = '#2a2730';
  const shapes: Record<ItemArtKind, ReactNode> = {
    sword: <><path d="M44 8 L52 12 L26 40 L22 36 Z" fill={metal} stroke={dark} strokeWidth="1.5" /><path d="M46 11 L49 13 L25 38 L24 37 Z" fill="#fff" opacity=".6" /><rect x="14" y="36" width="16" height="5" rx="2" transform="rotate(-45 22 38)" fill={main} stroke={dark} /><path d="M20 42 L12 50" stroke="#6b4a2a" strokeWidth="5" strokeLinecap="round" /><circle cx="10" cy="52" r="3.5" fill={accent} stroke={dark} /></>,
    twohand: <><path d="M46 6 L56 10 L28 44 L20 38 Z" fill={metal} stroke={dark} strokeWidth="1.5" /><path d="M40 12 L50 16 L44 22 L36 18 Z" fill={main} opacity=".7" /><rect x="10" y="38" width="24" height="6" rx="2" transform="rotate(-45 22 41)" fill={main} stroke={dark} /><path d="M20 44 L9 55" stroke="#6b4a2a" strokeWidth="6" strokeLinecap="round" /></>,
    dagger: <><path d="M42 14 L48 17 L30 38 L27 35 Z" fill={metal} stroke={dark} strokeWidth="1.5" /><rect x="20" y="36" width="14" height="4" rx="2" transform="rotate(-45 27 38)" fill={main} stroke={dark} /><path d="M25 41 L17 49" stroke="#5a3d22" strokeWidth="5" strokeLinecap="round" /></>,
    bow: <><path d="M18 8 Q50 32 18 56" fill="none" stroke={main} strokeWidth="5" strokeLinecap="round" /><path d="M18 8 Q50 32 18 56" fill="none" stroke={accent} strokeWidth="1.5" /><path d="M18 8 L18 56" stroke="#e8e2d0" strokeWidth="1.2" /><path d="M14 32 L50 32" stroke={metal} strokeWidth="2" /><path d="M50 32 L44 28 L44 36 Z" fill={metal} /></>,
    arrow: <><path d="M10 54 L50 14" stroke="#8a6438" strokeWidth="3" /><path d="M50 14 L42 16 L48 22 Z" fill={metal} stroke={dark} /><path d="M10 54 L8 46 M10 54 L18 56" stroke={main} strokeWidth="3" /></>,
    bell: <><path d="M32 10 C20 10 18 24 18 34 L14 44 L50 44 L46 34 C46 24 44 10 32 10 Z" fill={main} stroke={dark} strokeWidth="1.5" /><path d="M24 18 C22 26 22 32 22 38" stroke={accent} strokeWidth="2" fill="none" /><circle cx="32" cy="48" r="4" fill={accent} stroke={dark} /><path d="M32 4 L32 10" stroke="#6b4a2a" strokeWidth="4" /></>,
    fan: <><path d="M32 52 L8 22 A30 30 0 0 1 56 22 Z" fill={main} stroke={dark} strokeWidth="1.5" /><path d="M32 52 L16 16 M32 52 L32 10 M32 52 L48 16" stroke={accent} strokeWidth="1.5" /><circle cx="32" cy="52" r="4" fill="#6b4a2a" /></>,
    spear: <><path d="M12 52 L46 18" stroke="#7a5532" strokeWidth="4" strokeLinecap="round" /><path d="M46 18 L56 8 L52 22 Z" fill={metal} stroke={dark} /><path d="M42 22 L48 16" stroke={main} strokeWidth="5" /></>,
    armor: <><path d="M20 10 L26 14 L32 12 L38 14 L44 10 L54 18 L48 28 L46 54 L18 54 L16 28 L10 18 Z" fill={main} stroke={dark} strokeWidth="1.5" /><path d="M26 14 L32 30 L38 14" fill="none" stroke={accent} strokeWidth="2" /><path d="M20 40 L44 40" stroke={accent} strokeWidth="2" opacity=".7" /></>,
    helmet: <><path d="M12 38 C12 18 52 18 52 38 L52 44 L12 44 Z" fill={main} stroke={dark} strokeWidth="1.5" /><path d="M32 16 L32 44" stroke={accent} strokeWidth="2.5" /><path d="M18 44 L18 52 L26 50 M46 44 L46 52 L38 50" stroke={dark} strokeWidth="2" fill={main} /><path d="M30 12 Q32 4 34 12" fill={accent} /></>,
    shield: <><path d="M32 8 L52 14 C52 34 46 48 32 56 C18 48 12 34 12 14 Z" fill={main} stroke={dark} strokeWidth="1.5" /><path d="M32 14 L46 18 C46 32 42 42 32 48 C22 42 18 32 18 18 Z" fill="none" stroke={accent} strokeWidth="2" /><circle cx="32" cy="30" r="5" fill={accent} /></>,
    boots: <><path d="M20 10 L34 10 L34 40 L52 46 L52 54 L16 54 L16 40 Z" fill={main} stroke={dark} strokeWidth="1.5" /><path d="M20 18 L34 18" stroke={accent} strokeWidth="2" /><path d="M16 50 L52 50" stroke={dark} strokeWidth="2" /></>,
    bracelet: <><ellipse cx="32" cy="34" rx="18" ry="12" fill="none" stroke={main} strokeWidth="7" /><ellipse cx="32" cy="34" rx="18" ry="12" fill="none" stroke={accent} strokeWidth="1.5" /><circle cx="32" cy="22" r="5" fill={accent} stroke={dark} /></>,
    necklace: <><path d="M14 12 Q32 44 50 12" fill="none" stroke="#c9b27a" strokeWidth="2.5" strokeDasharray="3 2" /><path d="M32 36 L40 46 L32 56 L24 46 Z" fill={main} stroke={dark} strokeWidth="1.5" /><path d="M32 40 L36 46 L32 50" fill={accent} /></>,
    earrings: <><circle cx="22" cy="14" r="3" fill="#c9b27a" /><circle cx="42" cy="14" r="3" fill="#c9b27a" /><path d="M22 17 L22 26 M42 17 L42 26" stroke="#c9b27a" strokeWidth="2" /><path d="M22 26 L28 38 L22 48 L16 38 Z" fill={main} stroke={dark} /><path d="M42 26 L48 38 L42 48 L36 38 Z" fill={main} stroke={dark} /></>,
    belt: <><rect x="6" y="26" width="52" height="12" rx="3" fill="#6b4a2a" stroke={dark} /><rect x="24" y="22" width="16" height="20" rx="3" fill={main} stroke={dark} strokeWidth="1.5" /><rect x="29" y="27" width="6" height="10" fill={accent} /></>,
    costume: <><path d="M22 8 L32 14 L42 8 L56 20 L48 28 L46 56 L18 56 L16 28 L8 20 Z" fill={main} stroke={dark} strokeWidth="1.5" /><path d="M32 14 L32 56" stroke={accent} strokeWidth="2" /><circle cx="26" cy="36" r="3" fill={accent} /><circle cx="38" cy="44" r="3" fill={accent} /></>,
    hair: <><path d="M14 40 C10 14 54 14 50 40 C46 30 40 26 32 26 C24 26 18 30 14 40 Z" fill={main} stroke={dark} strokeWidth="1.5" /><path d="M20 22 C26 18 38 18 44 22" stroke={accent} strokeWidth="2" fill="none" /></>,
    potion: <><path d="M26 8 L38 8 L38 20 C48 24 50 34 48 44 C46 54 18 54 16 44 C14 34 16 24 26 20 Z" fill={main} stroke={dark} strokeWidth="1.5" /><path d="M18 38 C24 34 40 34 46 38 C46 50 18 50 18 38 Z" fill={accent} opacity=".55" /><rect x="24" y="4" width="16" height="6" rx="2" fill="#8a6438" /><path d="M24 26 C22 30 22 34 22 36" stroke="#fff" strokeWidth="2" opacity=".6" fill="none" /></>,
    scroll: <><rect x="14" y="14" width="36" height="36" rx="3" fill="#e8dcc0" stroke={dark} strokeWidth="1.5" /><rect x="10" y="10" width="44" height="7" rx="3.5" fill={main} stroke={dark} /><rect x="10" y="47" width="44" height="7" rx="3.5" fill={main} stroke={dark} /><path d="M20 26 L44 26 M20 32 L40 32 M20 38 L42 38" stroke="#8a7a5a" strokeWidth="2" /></>,
    book: <><path d="M12 12 L30 16 L30 54 L12 50 Z" fill={main} stroke={dark} strokeWidth="1.5" /><path d="M52 12 L34 16 L34 54 L52 50 Z" fill={main} stroke={dark} strokeWidth="1.5" /><path d="M30 16 L34 16 L34 54 L30 54 Z" fill={accent} /><path d="M16 24 L26 26 M38 26 L48 24" stroke={accent} strokeWidth="2" /></>,
    soulstone: <><path d="M32 6 L52 24 L32 58 L12 24 Z" fill={main} stroke={dark} strokeWidth="1.5" /><path d="M12 24 L52 24 M32 6 L24 24 L32 58 L40 24 Z" fill="none" stroke={accent} strokeWidth="1.5" /><path d="M24 14 L28 20" stroke="#fff" strokeWidth="2" opacity=".7" /></>,
    dragonstone: <><path d="M32 6 L54 20 L54 44 L32 58 L10 44 L10 20 Z" fill={main} stroke={dark} strokeWidth="1.5" /><path d="M32 14 L46 23 L46 41 L32 50 L18 41 L18 23 Z" fill={accent} opacity=".5" /><circle cx="32" cy="32" r="5" fill="#fff" opacity=".7" /></>,
    ore: <><path d="M10 44 L18 24 L32 16 L48 22 L56 40 L44 52 L22 54 Z" fill="#6d6a72" stroke={dark} strokeWidth="1.5" /><path d="M22 30 L30 26 L32 34 Z M38 36 L46 34 L42 44 Z" fill={main} /><path d="M24 44 L30 42" stroke={accent} strokeWidth="2" /></>,
    material: <><path d="M14 18 C26 8 44 10 50 22 C56 36 46 52 30 52 C16 52 8 34 14 18 Z" fill={main} stroke={dark} strokeWidth="1.5" /><path d="M20 24 C28 20 38 22 42 30" stroke={accent} strokeWidth="2" fill="none" /></>,
    chest: <><rect x="10" y="26" width="44" height="26" rx="3" fill={main} stroke={dark} strokeWidth="1.5" /><path d="M10 28 C10 12 54 12 54 28 Z" fill={main} stroke={dark} strokeWidth="1.5" /><rect x="10" y="26" width="44" height="5" fill={accent} opacity=".7" /><rect x="28" y="30" width="8" height="10" rx="1.5" fill="#e6c46a" stroke={dark} /></>,
    quest: <><rect x="14" y="10" width="36" height="44" rx="3" fill="#e8dcc0" stroke={dark} strokeWidth="1.5" /><path d="M20 20 L44 20 M20 26 L40 26 M20 32 L42 32" stroke="#8a7a5a" strokeWidth="2" /><circle cx="40" cy="44" r="7" fill={main} stroke={dark} /><path d="M37 44 L43 44 M40 41 L40 47" stroke={accent} strokeWidth="2" /></>,
    fish: <><path d="M8 32 C18 18 40 18 48 32 C40 46 18 46 8 32 Z" fill={main} stroke={dark} strokeWidth="1.5" /><path d="M48 32 L58 22 L58 42 Z" fill={main} stroke={dark} /><circle cx="18" cy="30" r="2.5" fill={dark} /><path d="M26 26 C30 30 30 34 26 38" stroke={accent} strokeWidth="2" fill="none" /></>,
    food: <><ellipse cx="32" cy="40" rx="22" ry="10" fill="#d8cbb0" stroke={dark} /><path d="M14 36 C18 24 46 24 50 36 Z" fill={main} stroke={dark} strokeWidth="1.5" /><path d="M24 30 L28 28 M36 28 L40 30" stroke={accent} strokeWidth="2" /></>,
    key: <><circle cx="20" cy="24" r="10" fill="none" stroke={main} strokeWidth="5" /><path d="M27 31 L50 54 M42 46 L48 40 M46 50 L52 44" stroke={main} strokeWidth="5" strokeLinecap="round" /></>,
    gem: <><path d="M16 22 L24 12 L40 12 L48 22 L32 54 Z" fill={main} stroke={dark} strokeWidth="1.5" /><path d="M16 22 L48 22 M24 12 L28 22 L32 54 M40 12 L36 22 L32 54" fill="none" stroke={accent} strokeWidth="1.5" /></>,
    unknown: <><circle cx="32" cy="32" r="18" fill={main} stroke={dark} strokeWidth="1.5" /><path d="M26 26 C26 18 40 18 40 26 C40 32 32 32 32 38 M32 44 L32 46" stroke={accent} strokeWidth="3.5" fill="none" strokeLinecap="round" /></>
  };
  return <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">{shapes[kind]}</svg>;
}

type IconProps = {
  name: string;
  proto?: ItemArtProto;
  quantity?: number;
  refineLevel?: number;
  /** Dodatkowe linie w okienku (np. szansa dropu, cena). */
  details?: (string | false | null | undefined)[];
  /** Akcje w okienku (przyciski). */
  actions?: ReactNode;
  selected?: boolean;
  dimmed?: boolean;
  size?: 'sm' | 'md';
  /** Wymuszona grafika (np. pusty slot wyposażenia). */
  artKind?: ItemArtKind;
  /** VNUM, gdy nie ma prototypu (do grafiki z paczki gracza). */
  vnum?: number | null;
  /** Tryb zaznaczania/blokowania: dotknięcie wywołuje akcję zamiast otwierać okienko. */
  onTap?: () => void;
  locked?: boolean;
  /** Pusty slot: sama ramka, bez rysunku. */
  blank?: boolean;
};

const OPEN_EVENT = 'item-icon-open';

/** Ikona przedmiotu: grafika, „+N”, liczba sztuk; po dotknięciu (lub najechaniu) okienko z nazwą i akcjami. */
export function ItemIcon({ name, proto, quantity, refineLevel = 0, details = [], actions, selected, dimmed, size = 'md', artKind: _artKind, vnum, onTap, locked, blank }: IconProps) {
  useSyncExternalStore(subscribeIconPack, iconPackVersion, iconPackVersion);
  // Stage 13: zawsze oryginalna ikona (bez rysunków zastępczych); `artKind` służy już tylko do opisu slotu.
  const candidateUrls = iconUrlsForItem(vnum ?? proto?.id, proto?.name ?? name, proto?.type);
  const [failedUrls, setFailedUrls] = useState<ReadonlySet<string>>(() => new Set());
  const iconUrl = candidateUrls.find(url => !failedUrls.has(url)) ?? null;
  const id = useId();
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState(false);
  const tileRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number; above: boolean } | null>(null);
  const visible = open || hover;
  const rarity = itemRarity(proto, refineLevel);

  useEffect(() => {
    const onOther = (event: Event) => { if ((event as CustomEvent).detail !== id) setOpen(false); };
    const onDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!tileRef.current?.contains(target) && !popRef.current?.contains(target)) setOpen(false);
    };
    window.addEventListener(OPEN_EVENT, onOther);
    document.addEventListener('pointerdown', onDown);
    return () => { window.removeEventListener(OPEN_EVENT, onOther); document.removeEventListener('pointerdown', onDown); };
  }, [id]);

  // Przewijanie (także to wywołane samym dotknięciem na iOS) przesuwa okienko zamiast je zamykać;
  // zamyka je dopiero, gdy ikona zniknie z ekranu.
  const place = () => {
    if (!tileRef.current) return;
    const rect = tileRef.current.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) { setOpen(false); setHover(false); return; }
    const width = Math.min(280, window.innerWidth - 16);
    const left = Math.max(8, Math.min(window.innerWidth - width - 8, rect.left + rect.width / 2 - width / 2));
    const popHeight = popRef.current?.offsetHeight ?? 140;
    const above = rect.bottom + popHeight + 8 > window.innerHeight && rect.top - popHeight - 8 > 0;
    setPos({ left, top: above ? rect.top - popHeight - 6 : rect.bottom + 6, above });
  };
  useLayoutEffect(() => {
    if (!visible) return;
    place();
    const onMove = () => place();
    window.addEventListener('scroll', onMove, { passive: true, capture: true });
    window.addEventListener('resize', onMove);
    return () => { window.removeEventListener('scroll', onMove, { capture: true }); window.removeEventListener('resize', onMove); };
  }, [visible]);

  const facts = itemTooltipFacts(proto);
  const lines = details.filter((line): line is string => typeof line === 'string' && line.length > 0);
  return <>
    <button
      ref={tileRef}
      type="button"
      className={`item-tile item-tile-${size} rarity-${rarity.id}${selected ? ' selected' : ''}${dimmed ? ' dimmed' : ''}`}
      style={{ ['--rarity' as string]: rarity.color }}
      aria-label={`${name}${refineLevel ? ` +${refineLevel}` : ''}${quantity && quantity > 1 ? `, ${quantity} szt.` : ''}${locked ? ', zablokowany' : ''}`}
      aria-expanded={open}
      aria-pressed={onTap ? !!selected : undefined}
      onClick={() => { if (onTap) { setOpen(false); onTap(); return; } setOpen(prev => !prev); window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: id })); }}
      onPointerEnter={event => { if (event.pointerType === 'mouse' && !onTap) setHover(true); }}
      onPointerLeave={event => { if (event.pointerType === 'mouse') setHover(false); }}
    >
      {blank ? null : iconUrl ? <img className="item-tile-img" src={iconUrl} alt="" draggable={false} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailedUrls(prev => new Set(prev).add(iconUrl))} /> : <span className="item-tile-name">{name.replace(/\s*\+\d+$/, '')}</span>}
      {refineLevel > 0 && <span className="item-tile-refine">+{refineLevel}</span>}
      {quantity !== undefined && quantity > 1 && <span className="item-tile-qty">{quantity > 999 ? `${Math.floor(quantity / 1000)}k` : quantity}</span>}
      {selected && <span className="item-tile-check" aria-hidden="true">✓</span>}
      {locked && <span className="item-tile-lock" aria-hidden="true"><svg viewBox="0 0 16 16" width="12" height="12"><path fill="currentColor" d="M4 7V5a4 4 0 1 1 8 0v2h1v8H3V7h1zm2 0h4V5a2 2 0 1 0-4 0v2z" /></svg></span>}
    </button>
    {visible && createPortal(<div ref={popRef} className="item-pop" role="tooltip" style={{ left: pos?.left ?? -9999, top: pos?.top ?? -9999, width: Math.min(280, window.innerWidth - 16), ['--rarity' as string]: rarity.color }}
>
      <strong className="item-pop-name">{name}{refineLevel > 0 && !/\+\d+$/.test(name) ? ` +${refineLevel}` : ''}</strong>
      {quantity !== undefined && quantity > 1 && <span>Ilość: {quantity.toLocaleString('pl-PL')}</span>}
      {facts.map(line => <span key={line}>{line}</span>)}
      {lines.map(line => <span key={line} className="item-pop-detail">{line}</span>)}
      <span className="item-pop-rarity">{rarity.label}</span>
      {actions && open && <div className="item-pop-actions">{actions}</div>}
    </div>, document.body)}
  </>;
}

/** Siatka ikon. */
export function ItemGrid({ children, label }: { children: ReactNode; label?: string }) {
  return <div className="item-grid" role="list" aria-label={label}>{children}</div>;
}
