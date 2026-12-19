import { useMemo } from 'react';
import { ItemPic } from './GameArt';
import type { CharacterSave } from './database/db';
import { buildGuidance, type GuidanceMob, type GuidanceTab } from './game/playerGuidance';

type Props = {
  character: CharacterSave;
  mobsById: ReadonlyMap<number, GuidanceMob>;
  onHuntTarget: (mobId: number) => void;
  onOpenTab: (tab: GuidanceTab) => void;
};

/** Oryginalne ikony przedmiotów Metin2 dla rodzajów zadań. */
const KIND_ICON = { decision: 30001, story: 30001, side: 30001, campaign: 27988, hunt: 10, biologist: 30006, achievement: 70009 } as const;
const TAB_LABEL: Record<GuidanceTab, string> = { postac: 'Postać', wyprawy: 'Bossowie', wieza: 'Wieża', ekwipunek: 'Ekwipunek', alchemia: 'Alchemia', bestiariusz: 'Polowanie', questy: 'Questy', biolog: 'Biolog' };

/** Karta „Co dalej?” — zwięzłe prowadzenie gracza bez popupów i bez zmiany mechanik. */
export function PlayerGuidancePanel({ character, mobsById, onHuntTarget, onOpenTab }: Props) {
  const guidance = useMemo(() => buildGuidance(character, { mobsById }), [character, mobsById]);
  const { objectives, nextUnlock, longTermGoal } = guidance;
  return <section className="panel guidance-panel" aria-label="Co dalej">
    <details open>
      <summary><span className="section-kicker">PROWADZENIE GRACZA</span><strong>Co dalej?</strong></summary>
      <ul className="guidance-list">
        {objectives.map(item => {
          const percent = item.progress && item.progress.required > 0 ? Math.min(100, item.progress.current / item.progress.required * 100) : null;
          return <li key={item.id} className={`guidance-item ${item.levelRequired ? 'locked' : ''}`}>
            <span className="guidance-icon" aria-hidden="true"><ItemPic vnum={KIND_ICON[item.kind]} size={30} /></span>
            <div className="guidance-body">
              <strong>{item.title}</strong>
              <p>{item.detail}</p>
              {percent !== null ? <><div className="mini-track"><i style={{ width: `${percent}%` }} /></div><small>{item.progress!.current} / {item.progress!.required}{item.reward ? ` · nagroda: ${item.reward}` : ''}</small></> : item.reward ? <small>Nagroda: {item.reward}</small> : null}
              {item.hint ? <small className="guidance-hint">{item.hint}</small> : null}
              {item.targetIsBoss ? <small className="guidance-hint">{item.targetMobName} to boss: postęp zdobywasz w pojedynku (Walka → Bossowie (Polowania na bossów), odnowienie 30 min).</small> : null}
              {item.warning ? <small className="guidance-warning">{item.warning}</small> : null}
              <div className="guidance-actions">
                {item.targetMobId !== undefined && !item.targetIsBoss && !item.targetActive ? <button className="secondary-button" onClick={() => onHuntTarget(item.targetMobId!)}>Poluj: {item.targetMobName}</button> : null}
                {item.targetActive && !item.targetIsBoss ? <small className="guidance-ok">✓ Aktualny cel polowania</small> : null}
                {item.targetIsBoss ? <button className="secondary-button" onClick={() => onOpenTab('wyprawy')}>Otwórz bossów</button> : <button className="secondary-button" onClick={() => onOpenTab(item.tab)}>{TAB_LABEL[item.tab]}</button>}
              </div>
            </div>
          </li>;
        })}
      </ul>
      {nextUnlock ? <p className="guidance-foot">Poziom {nextUnlock.level}: {nextUnlock.name} — {nextUnlock.description}</p> : null}
      <p className="guidance-foot">{longTermGoal}</p>
    </details>
  </section>;
}
