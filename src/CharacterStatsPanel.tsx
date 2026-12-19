// Stage 13: Postać → Karta postaci (Statystyki). Wyłącznie prezentacja — dane z src/game/characterSheet.ts.
import { useMemo, type ReactNode } from 'react';
import type { CharacterSave } from './database/db';
import { Fold } from './AppNavigation';
import {
  activeTimedBonuses, attributeBreakdown, buildDerivedStats, estimateHits, previewTarget, skillAttributeMultiplierPercent,
  skillAttributeScaling, STATUS_KEYS, STATUS_LABELS, statusAllocationState, type StatGroup, type StatRow
} from './game/characterSheet';
import { STATUS_LIMIT, type StatusKey } from './game/status';
import { formatDuration } from './engine/idle';
import { SkillIcon } from './SkillIcon';
import { ArtPic, ItemPic } from './GameArt';
import { iconUrlsForItem } from './game/iconPack';

const int = (n: number) => Math.floor(n).toLocaleString('pl-PL');
const num = (n: number) => (Math.round(n * 10) / 10).toLocaleString('pl-PL');
const pct = (value: number, max: number) => `${Math.max(0, Math.min(100, max > 0 ? value / max * 100 : 0))}%`;
const signed = (n: number, unit: string) => `${n > 0 ? '+' : ''}${num(n)}${unit}`;

function Card({ kicker, title, aside, children, className = '' }: { kicker?: string; title: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={`panel cs-card ${className}`}>
    <div className="cs-card-head"><div>{kicker ? <div className="section-kicker">{kicker}</div> : null}<h2>{title}</h2></div>{aside}</div>
    {children}
  </section>;
}

function StatLine({ row }: { row: StatRow }) {
  const showGear = row.gear !== undefined && row.gear !== 0;
  return <div className={`cs-row${row.value === 0 ? ' zero' : ''}`}>
    <span className="cs-row-label">{row.label}{row.hint ? <small>{row.hint}</small> : null}</span>
    {showGear ? <span className="cs-row-gear" title="Wkład założonego ekwipunku">({signed(row.gear!, row.unit)})</span> : null}
    <b className="cs-row-value">{row.unit === '%' ? `${num(row.value)}%` : int(row.value)}</b>
  </div>;
}

function StatGroupView({ group }: { group: StatGroup }) {
  if (!group.collapsible) {
    return <div className="cs-group">
      <h3 className="cs-group-title">{group.title}</h3>
      {group.note ? <p className="muted tiny cs-note">{group.note}</p> : null}
      {group.rows.map(row => <StatLine key={row.id} row={row} />)}
    </div>;
  }
  const active = group.rows.filter(row => row.value !== 0);
  return <Fold title={group.title} kicker={active.length ? `${active.length} AKTYWNE` : 'BRAK BONUSÓW'}>
    {group.note ? <p className="muted tiny cs-note">{group.note}</p> : null}
    {active.length ? active.map(row => <StatLine key={row.id} row={row} />) : <p className="muted tiny">Żaden z bonusów tej grupy nie jest jeszcze aktywny. Pojawią się tu po założeniu przedmiotów z takimi bonusami.</p>}
    {active.length && active.length < group.rows.length ? <p className="muted tiny cs-note">Bez bonusu (0%): {group.rows.filter(row => row.value === 0).map(row => row.label).join(' · ')}.</p> : null}
  </Fold>;
}

export interface CharacterStatsPanelProps {
  character: CharacterSave;
  now: number;
  avatar: ReactNode;
  className: string;
  specName: string;
  maxHp: number;
  maxMp: number;
  expPercent: number;
  activity: string;
  atLevelCap: boolean;
  onAllocate: (key: StatusKey) => void;
  footer?: ReactNode;
}

export function CharacterStatsPanel({ character: c, now, avatar, className, specName, maxHp, maxMp, expPercent, activity, atLevelCap, onAllocate, footer }: CharacterStatsPanelProps) {
  // Odświeżanie co sekundę jest kosztowne tylko przy zmianie postaci; `now` zmienia się co 1 s — liczymy raz na takt.
  const groups = useMemo(() => buildDerivedStats(c, now), [c, now]);
  const attrs = useMemo(() => attributeBreakdown(c, now), [c, now]);
  const hits = useMemo(() => estimateHits(c, now), [c, now]);
  const scaling = useMemo(() => skillAttributeScaling(c, now), [c, now]);
  const timed = useMemo(() => activeTimedBonuses(c, now), [c, now]);
  const target = previewTarget(c);
  const allocation = statusAllocationState(c);
  const skillMultiplier = skillAttributeMultiplierPercent(c);
  const fighting = c.autoCombat || !!c.activeBossFight || !!c.expedition;
  const weaponIcon = c.equipment?.weapon ? iconUrlsForItem(c.equipment.weapon.vnum, c.equipment.weapon.name, 'ITEM_WEAPON')[0] ?? null : null;

  return <div className="cs-stack">
    <section className="panel cs-card cs-hero" aria-label="Karta postaci">
      <div className="cs-hero-top">
        <span className="cs-avatar" aria-hidden="true">{avatar}</span>
        <div className="cs-hero-id">
          <h2>{c.name}</h2>
          <div className="cs-hero-sub"><span className="cs-level">Poz. <b>{c.level}</b></span><span className="cs-spec">{className} · {specName}</span></div>
        </div>
      </div>
      <div className="cs-vitals">
        <div className="cs-vital hp"><span><small>PŻ</small><b>{int(c.hp)} / {int(maxHp)}</b></span><div className="cs-track"><i style={{ width: pct(c.hp, maxHp) }} /></div></div>
        <div className="cs-vital mp"><span><small>PE</small><b>{int(c.mp)} / {int(maxMp)}</b></span><div className="cs-track"><i style={{ width: pct(c.mp, maxMp) }} /></div></div>
      </div>
      <p className={`cs-activity ${fighting ? 'live' : ''}`}><span aria-hidden="true" className="cs-dot" />{activity}</p>
      <div className="cs-exp"><span><small>EXP</small><b>{atLevelCap ? 'MAKS. POZIOM' : `${expPercent.toFixed(2)}%`}</b></span><div className="cs-track exp"><i style={{ width: `${Math.max(0, Math.min(100, expPercent))}%` }} /></div></div>
      <p className="muted tiny cs-note">Regeneracja PE: 1 co 5 s · +5 maks. PE za poziom · +20 maks. PE za punkt INT.</p>
    </section>

    <Card kicker="ROZWÓJ POSTACI" title="Punkty statystyk" aside={<span className={`cs-pill ${allocation.canAllocate ? 'ok' : ''}`}>{allocation.points > 0 ? `${allocation.points} pkt do rozdania` : 'Brak punktów'}</span>}>
      <p className="muted tiny cs-note">{allocation.reason}</p>
      <div className="cs-attr-grid">
        {STATUS_KEYS.map(key => {
          const attr = attrs.find(a => a.key === key)!;
          const capped = c.status[key] >= STATUS_LIMIT;
          const bonus = attr.gear + attr.alchemy;
          return <div className="cs-attr" key={key}>
            <div className="cs-attr-head"><span className="cs-attr-code">{STATUS_LABELS[key].short}</span><span className="cs-attr-name">{STATUS_LABELS[key].name}</span></div>
            <div className="cs-attr-value"><b>{c.status[key]}</b><small>/ {STATUS_LIMIT}</small>{bonus ? <em title="Bonus z ekwipunku i alchemii">+{bonus}</em> : null}</div>
            <small className="cs-attr-detail">{STATUS_LABELS[key].detail}</small>
            <button className="secondary-button cs-attr-add" disabled={!allocation.canAllocate || capped} onClick={() => onAllocate(key)} aria-label={`Dodaj punkt: ${STATUS_LABELS[key].name}`}>{capped ? 'MAX' : '+1'}</button>
          </div>;
        })}
      </div>
      {skillMultiplier > 0 ? <p className="muted tiny cs-note">Główny atrybut klasy zwiększa obrażenia umiejętności o {num(skillMultiplier)}% (1,5% za każdy punkt ponad bazę).</p> : null}
    </Card>

    <Card kicker="PO WSZYSTKICH BONUSACH" title="Statystyki pochodne" className="cs-derived">
      <p className="muted tiny cs-note">Wartości końcowe. W nawiasie — wkład założonego ekwipunku.</p>
      {groups.map(group => <StatGroupView key={group.id} group={group} />)}
    </Card>

    <Card kicker="UMIEJĘTNOŚCI ŚCIEŻKI" title="Wpływ atrybutów">
      <p className="muted tiny cs-note">Zmiana głównego efektu za kolejny punkt atrybutu — przy obecnym ekwipunku, stopniu umiejętności i celu „{target.name}”.</p>
      {scaling.map(entry => <div className="cs-skill" key={entry.skill.id}>
        <SkillIcon skill={entry.skill} />
        <div>
          <strong>{entry.skill.name}</strong>
          <small>{entry.kind === 'none' ? 'bez skalowania od atrybutów' : entry.note ? null : <>
            {entry.kind === 'heal' ? 'Leczenie' : 'Obrażenia'} {int(entry.current)}
            {(Object.entries(entry.perPoint) as [StatusKey, number][]).map(([key, delta]) => <span key={key} className="cs-scale"> · {STATUS_LABELS[key].name} {signed(delta, '')}</span>)}
            {Object.keys(entry.perPoint).length === 0 ? ' · kolejny punkt nie zmienia wyniku' : null}
          </>}</small>
          {entry.note ? <small className="muted">{entry.note}</small> : null}
        </div>
      </div>)}
    </Card>

    <Card kicker={`CEL: ${target.name.toUpperCase()} · OBRONA ${int(target.defense)}`} title="Szacowany cios">
      <p className="muted tiny cs-note">Obrażenia jednego trafienia według wzorów walki (polowanie): wartość ataku, umiejętność, zwykłe ciosy, odporność celu na broń i bonus „silny przeciwko”. Krytyk podwaja cios. Walka z bossem korzysta z osobnego wzoru.</p>
      <div className="cs-hit head"><span>Atak</span><span>Cios</span><span>Krytyk</span></div>
      <div className="cs-hit"><span><span className="skill-frame skill-frame-sm attack" aria-hidden="true">{weaponIcon ? <img src={weaponIcon} alt="" /> : null}</span>Zwykły atak<small>{num(hits.autoAttack.criticalChance * 100)}% kryt.</small></span><b>{int(hits.autoAttack.normal)}</b><b className="crit">{int(hits.autoAttack.critical)}</b></div>
      {hits.skills.map(hit => <div className={`cs-hit${hit.unlocked ? '' : ' locked'}`} key={hit.skill.id}>
        <span><SkillIcon skill={hit.skill} size="sm" />{hit.skill.name}<small>{hit.unlocked ? `${hit.skill.damageType === 'magical' ? 'magiczna' : 'fizyczna'} · ${num(hit.criticalChance * 100)}% kryt.${hit.penetrating !== null ? ` · przeszycie ${int(hit.penetrating)}` : ''}` : 'nieodblokowana — 1 punkt umiejętności'}</small></span>
        <b>{hit.unlocked ? int(hit.normal) : '—'}</b><b className="crit">{hit.unlocked ? int(hit.critical) : '—'}</b>
      </div>)}
    </Card>

    <Card kicker="WZMOCNIENIA" title="Bonusy czasowe" aside={<span className="cs-pill">{timed.length}</span>}>
      {timed.length ? timed.map(bonus => <div className={`cs-timed${bonus.active ? '' : ' inactive'}`} key={bonus.id}>
        <span className="cs-timed-icon" aria-hidden="true">{bonus.art.kind === 'pet' ? <ArtPic kind="pets" name={bonus.art.name} size={36} /> : <ItemPic vnum={bonus.art.vnum} size={32} />}</span>
        <div><strong>{bonus.name}</strong><small>{bonus.description}</small><small className="muted">{bonus.source}</small></div>
        <b className="cs-timed-left">{formatDuration(Math.max(0, Math.ceil((bonus.expiresAt - now) / 1000)))}</b>
      </div>) : <p className="muted tiny">Brak aktywnych bonusów czasowych. Wzmocnienia i chowańce zdobywasz na wyprawach.</p>}
    </Card>
    {footer}
  </div>;
}
