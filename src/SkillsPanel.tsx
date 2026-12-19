// Stage 13: Postać → Umiejętności — karty umiejętności w stylu klasycznego okna MMORPG.
// Prezentacja istniejących danych; przyciski wywołują dotychczasowe akcje (punkt, księga, Kamień Duchowy).
import { useEffect, useMemo, useState } from 'react';
import type { CharacterSave } from './database/db';
import { skillProgressFor, skillsForSpecialization, type ClassSkill } from './game/classSkills';
import { skillAttributeScaling, STATUS_LABELS } from './game/characterSheet';
import { BASIC_SKILL_POINT_CAP, masteryFromBookSuccesses, masteryFromSpiritStoneSuccesses, SKILL_BOOK_SUCCESS_CHANCE, SKILL_BOOK_VNUM, SKILL_BOOKS_TO_GRAND_MASTER, SKILL_ITEM_FAILURE_COOLDOWN_HOURS, SKILL_ITEM_SUCCESS_COOLDOWN_HOURS, SPIRIT_STONE_SUCCESS_CHANCE, SPIRIT_STONE_VNUM, SPIRIT_STONES_TO_PERFECT } from './game/skillProgression';
import type { StatusKey } from './game/status';
import { SkillIcon } from './SkillIcon';

type WikiSkill = { id: string; name: string; normalized?: { effect?: string; enhancement?: string; description_raw?: string } };
let wikiSkillCache: Promise<WikiSkill[]> | null = null;
const loadWikiSkills = () => wikiSkillCache ??= fetch('./data/wiki/skills.json').then(r => r.ok ? r.json() : []).then(d => (Array.isArray(d) ? d : d.records ?? []) as WikiSkill[]).catch(() => []);

const clock = (ms: number) => { const total = Math.max(0, Math.ceil(ms / 1000)); const h = Math.floor(total / 3600), m = Math.floor(total % 3600 / 60), s = total % 60; return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`; };
/** Tekst z Wiki bez znaczników MediaWiki ([[a|b]], '''…''', „* ”). */
export function cleanWikiText(text: string | undefined | null): string {
  return (text ?? '').replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, '$2').replace(/'{2,}/g, '').replace(/(^|\s)\*\s+/g, '$1').replace(/\s+/g, ' ').trim();
}
const usable = (text: string) => text.length > 2 && !/^(-|brak|—)$/i.test(text);
const ROLE: Record<ClassSkill['role'], string> = { attack: 'Atak', heal: 'Leczenie', passive: 'Premia pasywna' };

export interface SkillStage { label: string; detail: string; current: number; max: number }
/** Etap rozwoju umiejętności i postęp w jego obrębie (podstawowa → Mistrz → Wielki Mistrz → Perfekcja). */
export function skillStage(progress: ReturnType<typeof skillProgressFor>): SkillStage {
  if (progress.mastery === 'basic') return { label: `Poziom ${progress.basicPoints}`, detail: `${progress.basicPoints} / ${BASIC_SKILL_POINT_CAP} pkt`, current: progress.basicPoints, max: BASIC_SKILL_POINT_CAP };
  if (progress.mastery === 'master') return { label: `Mistrz ${masteryFromBookSuccesses(progress.bookSuccesses).label}`, detail: `księgi ${progress.bookSuccesses} / ${SKILL_BOOKS_TO_GRAND_MASTER}`, current: progress.bookSuccesses, max: SKILL_BOOKS_TO_GRAND_MASTER };
  if (progress.mastery === 'grand-master') return { label: `Wielki Mistrz ${masteryFromSpiritStoneSuccesses(progress.stoneSuccesses).label}`, detail: `Kamienie Duchowe ${progress.stoneSuccesses} / ${SPIRIT_STONES_TO_PERFECT}`, current: progress.stoneSuccesses, max: SPIRIT_STONES_TO_PERFECT };
  return { label: 'Perfekcyjny Mistrz', detail: 'maksymalny poziom', current: 1, max: 1 };
}

export function SkillsPanel({ character: c, now, specName, onPoint, onBook, onStone }: {
  character: CharacterSave; now: number; specName: string;
  onPoint: (id: string) => void; onBook: (id: string) => void; onStone: (id: string) => void;
}) {
  const [wiki, setWiki] = useState<WikiSkill[]>([]);
  useEffect(() => { void loadWikiSkills().then(setWiki); }, []);
  const skills = skillsForSpecialization(c.specializationId);
  const scaling = useMemo(() => skillAttributeScaling(c, now), [c, now]);
  const books = c.inventory.filter(item => item.vnum === SKILL_BOOK_VNUM).reduce((sum, item) => sum + item.quantity, 0);
  const stones = c.inventory.filter(item => item.vnum === SPIRIT_STONE_VNUM).reduce((sum, item) => sum + item.quantity, 0);
  const canPoint = c.level >= 5 && c.skillPoints > 0;

  return <div className="sk-stack">
    <section className="panel cs-card sk-head">
      <span className="sk-head-icon" aria-hidden="true">{skills[0] ? <SkillIcon skill={skills[0]} size="lg" /> : null}</span>
      <div><h2>Umiejętności</h2><p>Rozwijaj umiejętności bojowe ścieżki {specName}.</p></div>
    </section>

    <section className="panel cs-card sk-points">
      <div><div className="section-kicker">ROZWÓJ POSTACI</div><h2>Punkty umiejętności</h2>
        <p className="muted tiny cs-note">{c.level < 5 ? 'Punkty rozdajesz od poziomu 5.' : c.skillPoints > 0 ? 'Wybierz umiejętność poniżej i dodaj punkt (do 17 — potem Mistrz).' : 'Kolejne punkty co poziom. Po 17 punktach rozwój idzie księgami i Kamieniami Duchowymi.'}</p>
        <p className="muted tiny cs-note">Księgi Umiejętności: <b>{books}</b> · Kamienie Duchowe: <b>{stones}</b></p></div>
      <div className="sk-points-box"><b>{c.skillPoints}</b><small>PUNKTY</small></div>
    </section>

    <h2 className="sk-title">Twoje umiejętności</h2>
    {skills.map(skill => {
      const progress = skillProgressFor(c, skill);
      const stage = skillStage(progress);
      const waiting = progress.nextAttemptAt > now && progress.mastery !== 'basic';
      const percent = Math.round(stage.current / Math.max(1, stage.max) * 100);
      const wikiRow = wiki.find(row => row.id === skill.id || row.name === skill.name);
      const scale = scaling.find(row => row.skill.id === skill.id);
      const scaleText = scale && scale.kind !== 'none' && Object.keys(scale.perPoint).length
        ? (Object.entries(scale.perPoint) as [StatusKey, number][]).sort((a, b) => b[1] - a[1]).map(([key, delta]) => `${STATUS_LABELS[key].name} +${delta.toLocaleString('pl-PL')}/pkt`).join(', ')
        : null;
      return <article className={`panel cs-card sk-card${progress.basicPoints > 0 ? '' : ' locked'}`} key={skill.id}>
        <div className="sk-card-top">
          <SkillIcon skill={skill} size="lg" />
          <div className="sk-card-id"><h3>{skill.name}</h3><small>{stage.label} · {stage.detail}</small></div>
          {waiting ? <span className="sk-timer" title="Następna próba za">{clock(progress.nextAttemptAt - now)}</span> : null}
        </div>
        <div className="sk-progress"><span>Postęp rozwoju</span><b>{percent}%</b></div>
        <div className="cs-track exp sk-track"><i style={{ width: `${percent}%` }} /></div>
        <div className="sk-desc">
          <p>{ROLE[skill.role]}{skill.role !== 'passive' && skill.cooldownSeconds !== null ? ` · ${skill.manaCostWiki} PE · odnowienie ${skill.cooldownSeconds} s` : ''}. {usable(cleanWikiText(wikiRow?.normalized?.effect)) ? cleanWikiText(wikiRow?.normalized?.effect) : skill.effect}</p>
          {usable(cleanWikiText(wikiRow?.normalized?.enhancement)) ? <p className="muted">Wiki: {cleanWikiText(wikiRow?.normalized?.enhancement)}</p> : null}
          {skill.role === 'passive' ? <p className="muted">W grze: premia rośnie z punktami umiejętności (nie z atrybutami).</p>
            : scaleText ? <p className="muted">W grze: {skill.role === 'heal' ? 'leczenie' : 'obrażenia'} {scaleText}.</p>
            : progress.basicPoints === 0 ? <p className="muted">Nieodblokowana — pierwszy punkt aktywuje umiejętność.</p> : null}
        </div>
        <div className="sk-actions">
          {progress.mastery === 'basic' ? <button className="primary-button sk-btn" disabled={!canPoint || progress.basicPoints >= BASIC_SKILL_POINT_CAP} onClick={() => onPoint(skill.id)}>+1 punkt</button>
            : progress.mastery === 'master' ? <button className="primary-button sk-btn" disabled={waiting || books < 1} onClick={() => onBook(skill.id)}>Czytaj księgę · {books}</button>
            : progress.mastery === 'grand-master' ? <button className="primary-button sk-btn" disabled={waiting || stones < 1} onClick={() => onStone(skill.id)}>Użyj Kamienia Duchowego · {stones}</button>
            : <span className="sk-max">MAKSIMUM</span>}
          {progress.mastery === 'master' || progress.mastery === 'grand-master' ? <small className="muted">{Math.round((progress.mastery === 'master' ? SKILL_BOOK_SUCCESS_CHANCE : SPIRIT_STONE_SUCCESS_CHANCE) * 100)}% szans · odnowienie {SKILL_ITEM_SUCCESS_COOLDOWN_HOURS} h po sukcesie / {SKILL_ITEM_FAILURE_COOLDOWN_HOURS} h po porażce</small> : null}
        </div>
      </article>;
    })}
  </div>;
}
