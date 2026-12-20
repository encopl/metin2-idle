import { useEffect, useRef, type ReactNode } from 'react';
import { MAIN_TABS, SUB_VIEWS, type MainTab, type View } from './game/uiNavigation';

/** Stały dolny pasek nawigacji (Stage 12): ikona, krótki podpis, badge. */
export function BottomNav({ active, badges, onSelect }: { active: MainTab; badges: Record<MainTab, number>; onSelect: (tab: MainTab) => void }) {
  return <nav className="tabs bottom-nav" aria-label="Główna nawigacja">
    {MAIN_TABS.map(tab => <button key={tab.id} className={active === tab.id ? 'active' : ''} aria-current={active === tab.id ? 'page' : undefined} onClick={() => onSelect(tab.id)}>
      <span className="nav-icon" aria-hidden="true"><img className="nav-art" src={`./${tab.art}`} alt="" draggable={false} />{badges[tab.id] > 0 ? <i className="nav-badge">{badges[tab.id] > 9 ? '9+' : badges[tab.id]}</i> : null}</span>
      {tab.label}
      {badges[tab.id] > 0 ? <em className="visually-hidden"> ({badges[tab.id]} do sprawdzenia)</em> : null}
    </button>)}
  </nav>;
}

/** Przełącznik widoków w obrębie zakładki. */
export function SubTabs({ tab, active, badges, onSelect }: { tab: MainTab; active: View; badges?: Partial<Record<View, number>>; onSelect: (view: View) => void }) {
  const views = SUB_VIEWS[tab];
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Aktywna sekcja zawsze widoczna w przewijanym pasku (wąskie ekrany iPhone).
    const button = ref.current?.querySelector<HTMLButtonElement>('button.active');
    if (button && ref.current) ref.current.scrollLeft = Math.max(0, button.offsetLeft - 12);
  }, [active]);
  if (views.length < 2) return null;
  return <div className="subtabs" role="tablist" aria-label="Sekcje zakładki" ref={ref}>
    {views.map(view => <button key={view.id} role="tab" aria-selected={active === view.id} className={active === view.id ? 'active' : ''} onClick={() => onSelect(view.id)}>
      {view.label}{badges?.[view.id] ? <i className="subtab-dot" aria-label={`${badges[view.id]} do sprawdzenia`}>{badges[view.id]}</i> : null}
    </button>)}
  </div>;
}

/** Zwijana sekcja dla informacji drugorzędnych. */
export function Fold({ title, kicker, defaultOpen = false, children }: { title: string; kicker?: string; defaultOpen?: boolean; children: ReactNode }) {
  return <details className="fold" open={defaultOpen}>
    <summary>{kicker ? <span className="section-kicker">{kicker}</span> : null}<strong>{title}</strong></summary>
    <div className="fold-body">{children}</div>
  </details>;
}

const pct = (value: number, max: number) => `${Math.max(0, Math.min(100, max > 0 ? value / max * 100 : 0))}%`;

/** Górny pasek statusu postaci — widoczny na każdej zakładce. */
export function StatusBar({ icon, name, title, subtitle, level, hp, maxHp, mp, maxMp, expPercent, yang, autoCombat, activity, onOpen, onSettings }: {
  icon: ReactNode; name: string; title?: string | null; subtitle: string; level: number; hp: number; maxHp: number; mp: number; maxMp: number;
  expPercent: number; yang: string; autoCombat: boolean; activity: string; onOpen: () => void; onSettings?: () => void;
}) {
  return <section className="status-bar" aria-label="Status postaci">
    <button className="status-bar-main" onClick={onOpen} aria-label="Otwórz kartę postaci">
      <span className="avatar">{icon}</span>
      <span className="status-bar-id">{title ? <em className="title-badge">{title}</em> : null}<strong>{name}</strong><small>{subtitle}</small></span>
      <span className="level">POZ. <b>{level}</b></span>
    </button>
    {onSettings ? <button className="status-settings" onClick={onSettings} aria-label="Ustawienia i zapis"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M19.4 13a7.6 7.6 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.4 7.4 0 0 0-1.7-1L15 3.5h-4l-.4 2.5a7.4 7.4 0 0 0-1.7 1l-2.4-1-2 3.4L6.6 11a7.6 7.6 0 0 0 0 2l-2.1 1.6 2 3.4 2.4-1c.5.4 1.1.8 1.7 1l.4 2.5h4l.4-2.5c.6-.2 1.2-.6 1.7-1l2.4 1 2-3.4zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z" transform="translate(-1 0)" /></svg></button> : null}
    <div className="status-bars">
      <div className="sbar hp" title="Punkty życia"><i style={{ width: pct(hp, maxHp) }} /><span>PŻ {Math.floor(hp).toLocaleString('pl-PL')}</span></div>
      <div className="sbar mp" title="Energia"><i style={{ width: pct(mp, maxMp) }} /><span>PE {Math.floor(mp).toLocaleString('pl-PL')}</span></div>
      <div className="sbar exp" title="Doświadczenie"><i style={{ width: `${Math.max(0, Math.min(100, expPercent))}%` }} /><span>EXP {expPercent.toFixed(1)}%</span></div>
    </div>
    <div className="status-bar-foot"><span className="yang-line"><img className="yang-icon" src="./icons/items/w1.png" alt="" />{yang} Yang</span><span className={autoCombat ? 'ok' : 'warn'}>{activity}</span></div>
  </section>;
}

// Stage 15: wspólne elementy UI (okno, zakładki wewnętrzne, „Pokaż więcej”) — jeden wygląd w całej grze.

/** Okno dialogowe dopasowane do wysokości ekranu: treść przewija się w środku, akcje są zawsze na dole. */
export function Sheet({ title, onClose, footer, children }: { title: string; onClose: () => void; footer?: ReactNode; children: ReactNode }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = previous; };
  }, [onClose]);
  return <div className="sheet-overlay" role="presentation" onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="sheet" role="dialog" aria-modal="true" aria-label={title}>
      <header className="sheet-head"><h2>{title}</h2><button className="sheet-close" onClick={onClose} aria-label="Zamknij">×</button></header>
      <div className="sheet-body">{children}</div>
      {footer ? <footer className="sheet-foot">{footer}</footer> : null}
    </section>
  </div>;
}


/** Zakładki wewnątrz panelu (jak w zakładce Walka): podkreślona aktywna, przewijane poziomo na wąskich ekranach. */
export function InnerTabs<T extends string>({ tabs, active, onSelect, label, badges }: { tabs: readonly { id: T; label: string }[]; active: T; onSelect: (id: T) => void; label: string; badges?: Partial<Record<T, number>> }) {
  return <div className="inner-tabs" role="tablist" aria-label={label}>
    {tabs.map(tab => <button key={tab.id} role="tab" aria-selected={active === tab.id} className={active === tab.id ? 'active' : ''} onClick={() => onSelect(tab.id)}>
      {tab.label}{badges?.[tab.id] ? <i className="loc-count" aria-label={`${badges[tab.id]} do sprawdzenia`}>{badges[tab.id]}</i> : null}
    </button>)}
  </div>;
}

/** Przycisk dociągania długiej listy (pokazuje, ile pozycji jest widocznych). */
export function MoreButton({ shown, total, step, onMore }: { shown: number; total: number; step: number; onMore: () => void }) {
  if (shown >= total) return total > step ? <p className="more-line">Pokazano wszystkie: {total.toLocaleString('pl-PL')}</p> : null;
  return <button className="secondary-button more-button" onClick={onMore}>Pokaż kolejne {Math.min(step, total - shown)} · {shown.toLocaleString('pl-PL')} z {total.toLocaleString('pl-PL')}</button>;
}
