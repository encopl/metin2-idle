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
export function StatusBar({ icon, name, subtitle, level, hp, maxHp, mp, maxMp, expPercent, yang, autoCombat, activity, onOpen }: {
  icon: ReactNode; name: string; subtitle: string; level: number; hp: number; maxHp: number; mp: number; maxMp: number;
  expPercent: number; yang: string; autoCombat: boolean; activity: string; onOpen: () => void;
}) {
  return <section className="status-bar" aria-label="Status postaci">
    <button className="status-bar-main" onClick={onOpen} aria-label="Otwórz kartę postaci">
      <span className="avatar">{icon}</span>
      <span className="status-bar-id"><strong>{name}</strong><small>{subtitle}</small></span>
      <span className="level">POZ. <b>{level}</b></span>
    </button>
    <div className="status-bars">
      <div className="sbar hp" title="Punkty życia"><i style={{ width: pct(hp, maxHp) }} /><span>PŻ {Math.floor(hp).toLocaleString('pl-PL')}</span></div>
      <div className="sbar mp" title="Energia"><i style={{ width: pct(mp, maxMp) }} /><span>PE {Math.floor(mp).toLocaleString('pl-PL')}</span></div>
      <div className="sbar exp" title="Doświadczenie"><i style={{ width: `${Math.max(0, Math.min(100, expPercent))}%` }} /><span>EXP {expPercent.toFixed(1)}%</span></div>
    </div>
    <div className="status-bar-foot"><span className="yang-line"><img className="yang-icon" src="./icons/items/w1.png" alt="" />{yang} Yang</span><span className={autoCombat ? 'ok' : 'warn'}>{activity}</span></div>
  </section>;
}
