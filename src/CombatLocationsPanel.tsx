// Stage 14: zakładka Walka — lista lokacji, szczegóły lokacji, wybór potworów i wyzwań (bossowie, Metiny).
// Wyłącznie UI: cel polowania i walki z bossami uruchamiają istniejące funkcje aplikacji (chooseHuntTarget,
// beginBossFight) — bez drugiej wersji logiki walki ani dropu.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { BossRecord, CharacterSave } from './database/db';
import { bossCooldownLeft, canFightBoss, formatCooldown } from './engine/bosses';
import { rankHuntTargets } from './engine/idle';
import { huntMapForMob } from './game/huntMaps';
import {
  buildCombatLocations, dropPreview, filterLocations, groupComposition, HUNT_GROUP_SIZE, groupLocations, levelRangeLabel, loadCurrentLocationId,
  loadLocationFilters, LOCATION_TABS, MAX_SELECTED_HUNT_TARGETS, missionsByLocation, resolveCurrentLocation,
  REWARD_STATUS_LABEL, rewardStatusFor, saveCurrentLocationId, saveLocationFilters, toggleHuntSelection,
  type CombatLocation, type LocationFilters, type LocationMission, type LocationMob, type LocationTab, type WikiMapRecord
} from './game/combatLocations';
import type { ItemArtProto } from './game/itemArt';
import { ArtPic, MapArt } from './GameArt';
import { ItemGrid, ItemIcon } from './ItemIcon';

type PanelMob = LocationMob & Parameters<typeof rankHuntTargets>[1][number];

type Props<M extends PanelMob> = {
  character: CharacterSave;
  mobs: readonly M[];
  bosses: readonly BossRecord[];
  /** `undefined` — katalog map Wiki jeszcze się ładuje. */
  wikiMaps: readonly WikiMapRecord[] | undefined;
  missions: readonly LocationMission[];
  protoItemById: ReadonlyMap<number, ItemArtProto>;
  now: number;
  /** Walcz na żywo: wybrane rodzaje (1–3) → grupa 3 przeciwników. */
  onHunt: (mobs: M[]) => Promise<void>;
  onBossFight: (boss: BossRecord) => void;
};

const fmt = (value: number) => Math.floor(value).toLocaleString('pl-PL');
const short = (value: number | null | undefined) => {
  if (value === null || value === undefined) return '—';
  if (value >= 1_000_000) return `${(value / 1_000_000).toLocaleString('pl-PL', { maximumFractionDigits: 1 })}M`;
  if (value >= 10_000) return `${(value / 1000).toLocaleString('pl-PL', { maximumFractionDigits: 1 })}k`;
  return fmt(value);
};

function GearIcon() {
  return <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M19.4 13a7.6 7.6 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.4 7.4 0 0 0-1.7-1L15 3.5h-4l-.4 2.5a7.4 7.4 0 0 0-1.7 1l-2.4-1-2 3.4L6.6 11a7.6 7.6 0 0 0 0 2l-2.1 1.6 2 3.4 2.4-1c.5.4 1.1.8 1.7 1l.4 2.5h4l.4-2.5c.6-.2 1.2-.6 1.7-1l2.4 1 2-3.4zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z" transform="translate(-1 0)" /></svg>;
}

/** Okno dialogowe dopasowane do wysokości ekranu: treść przewija się w środku, akcje są zawsze na dole. */
function Sheet({ title, onClose, footer, children }: { title: string; onClose: () => void; footer?: ReactNode; children: ReactNode }) {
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

/** Pasek grupy pod kartą aktualnej walki: aktywny przeciwnik i pozostali członkowie z PŻ. */
export function HuntGroupStrip({ character }: { character: CharacterSave }) {
  const group = character.huntGroup;
  const focus = character.targetMob;
  if (!group || !focus || !group.targets.some(target => target.id === focus.id) || character.activeBossFight) return null;
  const rows = [
    { key: 'focus', target: focus, hp: Math.max(0, character.combatState.enemyHp), active: true },
    ...group.members.map((member, index) => ({ key: `m${index}`, target: group.targets.find(target => target.id === member.targetId), hp: member.hp, active: false }))
  ].filter(row => row.target);
  return <div className="group-strip" aria-label="Grupa przeciwników">
    <div className="group-strip-head"><span className="section-kicker">GRUPA · {group.respawn > 0 ? 0 : rows.length} / {HUNT_GROUP_SIZE}</span>{group.respawn > 0 ? <small>Kolejna grupa za {group.respawn} s</small> : null}</div>
    {group.respawn > 0 ? null : rows.map(row => <div className={`group-member ${row.active ? 'active' : ''}`} key={row.key}>
      <ArtPic kind="mobs" name={row.target!.name} size={32} />
      <span className="group-member-main"><strong>{row.target!.name}{row.active ? <em> · atakujesz</em> : null}</strong>
        <span className="group-hp"><i style={{ width: `${Math.max(0, Math.min(100, row.hp / Math.max(1, row.target!.hp) * 100))}%` }} /></span></span>
      <small>{fmt(Math.max(0, row.hp))}</small>
    </div>)}
  </div>;
}

export function CombatLocationsPanel<M extends PanelMob>({ character, mobs, bosses, wikiMaps, missions, protoItemById, now, onHunt, onBossFight }: Props<M>) {
  const [tab, setTab] = useState<LocationTab>('obecna');
  const [storedId, setStoredId] = useState<string | null>(() => loadCurrentLocationId());
  const [filters, setFilters] = useState<LocationFilters>(() => loadLocationFilters());
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [openedId, setOpenedId] = useState<string | null>(null);
  const [sheet, setSheet] = useState<'monsters' | 'challenges' | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const hubRef = useRef<HTMLElement>(null);
  const firstRender = useRef(true);
  useEffect(() => {
    // Po otwarciu szczegółów / podróży pokaż górę panelu (na iPhonie lista bywa przewinięta daleko w dół).
    if (firstRender.current) { firstRender.current = false; return; }
    const top = hubRef.current?.getBoundingClientRect().top;
    if (top !== undefined && top < 0 && typeof window.scrollBy === 'function') window.scrollBy({ top: top - 130 });
  }, [openedId, tab, storedId]);

  const mobById = useMemo(() => new Map(mobs.map(mob => [mob.id, mob])), [mobs]);
  const bossById = useMemo(() => new Map(bosses.map(boss => [Number(boss.id), boss])), [bosses]);
  const locations = useMemo(() => wikiMaps ? buildCombatLocations(wikiMaps, mobs, bosses) : [], [wikiMaps, mobs, bosses]);
  const missionMap = useMemo(() => missionsByLocation(locations, missions), [locations, missions]);
  const current = useMemo(() => resolveCurrentLocation(locations, storedId, character.targetMob?.id, character.level), [locations, storedId, character.targetMob?.id, character.level]);
  const visible = useMemo(() => filterLocations(locations, filters, character.level, missionMap, mobById), [locations, filters, character.level, missionMap, mobById]);
  const opened = openedId ? locations.find(row => row.id === openedId) ?? null : null;
  const detail = tab === 'obecna' ? current : opened;

  const readyChallenges = (location: CombatLocation | null) => location
    ? [...location.bossIds, ...location.metinIds].filter(id => { const boss = bossById.get(id); return !!boss && canFightBoss(character, boss, now); }).length
    : 0;
  const currentReady = readyChallenges(current);

  const travel = (location: CombatLocation) => {
    saveCurrentLocationId(location.id);
    setStoredId(location.id);
    setOpenedId(null);
    setTab('obecna');
  };
  const updateFilters = (next: LocationFilters) => { setFilters(next); saveLocationFilters(next); };
  const openMonsters = () => {
    // Zaznacz bieżącą grupę (lub pojedynczy cel), jeśli jest w tej lokacji.
    const current = character.huntGroup?.targets.map(target => target.id) ?? (character.targetMob ? [character.targetMob.id] : []);
    setSelected(current.filter(id => detail?.monsterIds.includes(id)).slice(0, MAX_SELECTED_HUNT_TARGETS));
    setSheet('monsters');
  };

  const locked = (location: CombatLocation) => location.entryLevel !== null && character.level < location.entryLevel;
  const levelTone = (location: CombatLocation) => {
    if (locked(location) || (location.minLevel !== null && location.minLevel > character.level + 10)) return 'bad';
    if (location.maxLevel !== null && character.level - location.maxLevel >= 20) return 'dim';
    return 'ok';
  };

  const missionLine = (location: CombatLocation) => {
    const here = missionMap.get(location.id);
    return here ? <small className="loc-mission">{here.map(mission => `${mission.title} · ${mission.mobName}`).join(' · ')}</small> : null;
  };

  const tabs = <div className="loc-tabs" role="tablist" aria-label="Lokacje">
    {LOCATION_TABS.map(row => <button key={row.id} role="tab" aria-selected={tab === row.id} className={tab === row.id ? 'active' : ''} onClick={() => { setTab(row.id); setOpenedId(null); }}>
      {row.label}{row.id === 'obecna' && currentReady > 0 ? <i className="loc-count" aria-label={`${currentReady} dostępnych wyzwań`}>{currentReady}</i> : null}
    </button>)}
    <button className={`loc-gear ${filtersOpen ? 'active' : ''}`} aria-label="Ustawienia filtrowania" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(open => !open)}><GearIcon /></button>
  </div>;

  const filterBox = filtersOpen ? <div className="loc-filters" aria-label="Filtry lokacji">
    <label><input type="checkbox" checked={filters.matchLevel} onChange={event => updateFilters({ ...filters, matchLevel: event.target.checked })} />Tylko lokacje dla mojego poziomu</label>
    <label><input type="checkbox" checked={filters.missionsOnly} onChange={event => updateFilters({ ...filters, missionsOnly: event.target.checked })} />Tylko lokacje z aktywną misją</label>
    <label><input type="checkbox" checked={filters.hideComingSoon} onChange={event => updateFilters({ ...filters, hideComingSoon: event.target.checked })} />Ukryj lokacje „Wkrótce”</label>
  </div> : null;

  const detailCard = (location: CombatLocation) => {
    const isCurrent = current?.id === location.id;
    const huntMap = huntMapForMob(location.monsterIds[0] ?? location.bossIds[0] ?? location.metinIds[0]);
    const ready = readyChallenges(location);
    return <article className={`loc-detail ${isCurrent ? 'current' : ''}`} aria-label={`Lokacja ${location.name}`}>
      <MapArt name={location.name} className="loc-banner" />
      <div className="loc-detail-head">
        <h3>{location.name}</h3>
        <span className={`loc-level ${levelTone(location)}`}>{levelRangeLabel(location)}</span>
      </div>
      <small className="muted">{location.empire ?? 'Mapa wspólna'} · Potwory: {location.monsterIds.length} · Bossowie: {location.bossIds.length} · Metiny: {location.metinIds.length}</small>
      {missionLine(location)}
      {huntMap ? <small className="muted">{huntMap.groups.map(group => `${group.name} (${group.element}: ${group.bonuses})`).join(' · ')}. Na tej mapie potwory dają nagrody do poziomu {huntMap.rewardMaxLevel}. NPC: {huntMap.npcs.join(' · ')}.</small> : null}
      {isCurrent ? <>
        <span className="loc-here">Jesteś tutaj</span>
        <div className="loc-actions">
          <button className="frame-button" disabled={!location.monsterIds.length || locked(location)} onClick={openMonsters}>Potwory</button>
          <button className="frame-button" disabled={!location.bossIds.length && !location.metinIds.length} onClick={() => setSheet('challenges')}>Wyzwania{ready > 0 ? <i className="loc-count">{ready}</i> : null}</button>
        </div>
      </> : <div className="loc-actions single">
        <button className="frame-button" disabled={location.comingSoon || locked(location)} onClick={() => travel(location)}>Podróżuj</button>
      </div>}
      {locked(location) ? <small className="loc-warn">Wejście od poziomu {location.entryLevel}.</small> : null}
      {location.comingSoon ? <small className="muted">Wkrótce — potwory tej mapy z Wiki nie mają jeszcze odpowiedników w mob_proto gry.</small> : null}
      {!isCurrent && !location.comingSoon ? <small className="muted tiny">Podróż jest natychmiastowa — gra nie ma mechaniki czasu podróży ani szybkiej podróży.</small> : null}
      {location.sourceUrl ? <a className="tiny" href={location.sourceUrl} target="_blank" rel="noreferrer">Mapa na Wiki ↗</a> : null}
    </article>;
  };

  const list = (kind: 'wioska' | 'wszystkie') => {
    const groups = groupLocations(visible, kind);
    if (!groups.length) return <div className="empty-state"><strong>Brak lokacji dla wybranych filtrów.</strong></div>;
    return <div className="loc-list">{groups.map(group => <section className="loc-group" key={group.title}>
      <h3 className="loc-group-title">{group.title}</h3>
      {group.locations.map(location => <button key={location.id} className={`loc-row ${current?.id === location.id ? 'current' : ''} ${location.comingSoon ? 'soon' : ''}`} onClick={() => setOpenedId(location.id)} aria-label={`${location.name}, ${levelRangeLabel(location)}`}>
        <MapArt name={location.name} className="loc-thumb" />
        <span className="loc-row-main"><strong>{location.name}</strong>{missionLine(location)}</span>
        <span className="loc-row-side">
          {missionMap.has(location.id) ? <span className="loc-tag">Misja</span> : null}
          {location.comingSoon ? <em className="loc-soon">Wkrótce</em> : null}
          <span className={`loc-level ${levelTone(location)}`}>{levelRangeLabel(location)}</span>
        </span>
      </button>)}
    </section>)}</div>;
  };

  // Panel wyboru potworów
  const detailMobs = (detail?.monsterIds ?? []).map(id => mobById.get(id)).filter((mob): mob is M => !!mob);
  const estimates = useMemo(() => sheet === 'monsters' ? new Map(rankHuntTargets(character, detailMobs, now).map(row => [row.mob.id, row])) : new Map(),
    [sheet, detail?.id, character.level, character.equipment]);
  const selectedMobs = selected.map(id => mobById.get(id)).filter((mob): mob is M => !!mob);
  const drops = dropPreview(selectedMobs);
  const composition = groupComposition(selectedMobs.map(mob => mob.name ?? `Potwór ${mob.id}`));
  const groupIds = new Set(character.huntGroup?.targets.map(target => target.id) ?? []);
  const startHunt = async () => {
    if (!selectedMobs.length || busy) return;
    setBusy(true);
    try { await onHunt(selectedMobs); if (detail) { saveCurrentLocationId(detail.id); setStoredId(detail.id); } setSheet(null); }
    finally { setBusy(false); }
  };

  const monsterSheet = sheet === 'monsters' && detail ? <Sheet title="Wybierz potwory" onClose={() => setSheet(null)} footer={<>
    <button className="frame-button" onClick={() => setSheet(null)}>Anuluj</button>
    <button className="frame-button primary" disabled={!selectedMobs.length || busy} onClick={() => void startHunt()}>Walcz na żywo</button>
  </>}>
    <p className="muted">Wybierz jednego lub więcej przeciwników do walki w lokacji {detail.name}. W walce jest zawsze grupa {HUNT_GROUP_SIZE} przeciwników — wszyscy atakują, umiejętności obszarowe trafiają całą grupę.</p>
    <p className="sheet-count">Wybrano {selected.length} / {MAX_SELECTED_HUNT_TARGETS}</p>
    {composition.length ? <p className="group-preview">W walce: {composition.map(row => `${row.count}× ${row.name}`).join(' · ')}<small>Trzech przeciwników zadaje łącznie ok. 3× więcej obrażeń; szacunki przy kartach dotyczą walki z jednym.</small></p> : null}
    {character.activeBossFight ? <div className="notice">Trwa walka z bossem — nowy cel zacznie działać po jej zakończeniu.</div> : null}
    <div className="mob-pick-list" role="listbox" aria-label="Potwory" aria-multiselectable={MAX_SELECTED_HUNT_TARGETS > 1}>
      {detailMobs.map(mob => {
        const status = rewardStatusFor(character.level, mob);
        const estimate = estimates.get(mob.id);
        const isSelected = selected.includes(mob.id);
        return <button key={mob.id} role="option" aria-selected={isSelected} className={`mob-pick ${isSelected ? 'selected' : ''} ${status === 'none' ? 'dim' : ''}`} onClick={() => setSelected(prev => toggleHuntSelection(prev, mob.id))}>
          <ArtPic kind="mobs" name={mob.name} size={52} className="mob-pick-art" />
          <span className="mob-pick-main">
            <strong>{mob.name}{character.targetMob?.id === mob.id || groupIds.has(mob.id) ? <em className="mob-pick-current">W walce</em> : null}</strong>
            <span className="mob-pick-stats"><b>Poz. {mob.level ?? '—'}</b> · HP {short(mob.hp)} · DMG {mob.damageMin}–{mob.damageMax} · EXP {short(mob.exp)}</span>
            <span className={`reward-badge ${status}`}>{REWARD_STATUS_LABEL[status]}</span>
            {estimate ? <small className="muted">Pojedynczo: ≈ {fmt(estimate.expPerMinute)} EXP/min · {estimate.sustainable ? 'szacunkowo bezpieczny' : 'ryzyko śmierci'}</small> : null}
          </span>
        </button>;
      })}
    </div>
    <section className="sheet-loot">
      <h3>Łup z zaznaczonych</h3>
      {selectedMobs.length ? drops.length ? <ItemGrid label="Możliwy łup">{drops.map(drop => <ItemIcon key={drop.vnum} size="sm" vnum={drop.vnum} name={drop.name} proto={protoItemById.get(drop.vnum)} />)}</ItemGrid> : <p className="muted tiny">Ten potwór nie ma tabeli dropu przedmiotów (zostają Yang, EXP i dropy specjalne).</p> : <p className="muted tiny">Zaznacz przeciwnika, aby zobaczyć jego tabelę dropu.</p>}
      <p className="muted tiny">Podgląd tabeli dropu z danych gry. Pomijanie wybranych przedmiotów nie istnieje w obecnej mechanice — wszystkie wylosowane przedmioty trafiają do plecaka.</p>
    </section>
  </Sheet> : null;

  const challengeRow = (id: number, action: string) => {
    const boss = bossById.get(id);
    if (!boss) return null;
    const left = bossCooldownLeft(character, boss.id, now);
    const ready = canFightBoss(character, boss, now);
    return <div className="challenge-row" key={id}>
      <ArtPic kind="mobs" name={boss.name} size={48} className="row-art" />
      <div><strong>{boss.name}</strong><small>Poz. {boss.level ?? '—'} · HP {short(boss.hp)} · EXP {fmt(boss.exp ?? 0)}{left > 0 ? ` · odnowienie ${formatCooldown(left)}` : ''}</small></div>
      <button className="frame-button" disabled={!ready} onClick={() => { onBossFight(boss); setSheet(null); }}>{action}</button>
    </div>;
  };
  const challengeSheet = sheet === 'challenges' && detail ? <Sheet title="Wybierz wyzwanie" onClose={() => setSheet(null)}>
    <p className="muted">Wyzwania dostępne w lokacji {detail.name}. Zasady walki, odnowienia i nagrody bez zmian (jak w sekcji Bossowie).</p>
    {character.activeBossFight || character.expedition ? <div className="notice">{character.activeBossFight ? 'Trwa walka z bossem' : 'Postać jest na wyprawie'} — nowe wyzwanie będzie dostępne później.</div> : null}
    {detail.bossIds.length ? <section className="challenge-group"><h3><ArtPic kind="mobs" name={bossById.get(detail.bossIds[0])?.name} size={36} />Bossowie</h3>{detail.bossIds.map(id => challengeRow(id, 'Trop'))}</section> : null}
    {detail.metinIds.length ? <section className="challenge-group"><h3><ArtPic kind="mobs" name={bossById.get(detail.metinIds[0])?.name} size={36} />Kamienie Metin</h3>{detail.metinIds.map(id => challengeRow(id, 'Rozbij'))}</section> : null}
  </Sheet> : null;

  return <section className="panel combat-hub" aria-label="Lokacje walki" ref={hubRef}>
    {tabs}
    {filterBox}
    {!wikiMaps ? <p className="muted">Wczytywanie map…</p> : tab === 'obecna'
      ? current ? detailCard(current) : <div className="empty-state"><strong>Brak lokacji walki.</strong></div>
      : opened ? <>{detailCard(opened)}<button className="secondary-button loc-back" onClick={() => setOpenedId(null)}>Wróć do listy</button></> : list(tab)}
    {monsterSheet}
    {challengeSheet}
  </section>;
}
