import { useEffect, useMemo, useRef, useState } from 'react';
import type { CharacterSave } from './database/db';
import { updateCharacter } from './database/save';
import { prepareHpForFight } from './engine/idle';
import {
  attemptDemonTowerUpgrade, currentDemonTowerStage, demonTowerFightBlocker, demonTowerUpgradeCandidate,
  DEMON_TOWER_BLACKSMITHS, DEMON_TOWER_ENTRY_LEVEL, DEMON_TOWER_POST_BLACKSMITH_LEVEL,
  DEMON_TOWER_REAPER_CHEST_NAME, DEMON_TOWER_REAPER_CHEST_REWARDS, DEMON_TOWER_OPENING_STONE_VNUM, DEMON_TOWER_ZIN_BONG_IN_KEY_VNUM,
  DEMON_TOWER_ZIN_SA_GUI_MAP_VNUM,
  demonTowerCooldownRemaining, demonTowerItemQuantity, demonTowerUpgradeChance,
  demonTowerUpgradeYangCost, emptyDemonTowerSave, leaveDemonTower, simulateDemonTowerFight, startDemonTower,
  type DemonTowerItem, type DemonTowerMob
} from './game/demonTower';
import { ACHIEVEMENTS, achievementProgress } from './game/achievements';
import { itemDisplayName } from './game/itemRules';
import { expRewardText } from './game/expCurve';
import { ItemIcon } from './ItemIcon';
import { activityBlocker } from './game/activity';

type Props = {
  character: CharacterSave;
  protoMobs: DemonTowerMob[];
  protoItems: DemonTowerItem[];
  onSaved: (character: CharacterSave) => void;
  onMessage: (message: string) => void;
};

const number = (value: number) => Math.floor(value).toLocaleString('pl-PL');
const formatTowerCooldown = (milliseconds: number) => {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return `${Math.floor(seconds / 60)} min ${String(seconds % 60).padStart(2, '0')} s`;
};

const towerAchievements = ACHIEVEMENTS.filter(row => row.rule.kind === 'towerRuns' ||
  (row.rule.kind === 'bossVictory' && ['1091', '1092', '1093'].includes(row.rule.bossId)));

export default function DemonTowerPanel({ character, protoMobs, protoItems, onSaved, onMessage }: Props) {
  const [selectedItemId, setSelectedItemId] = useState('');
  const [showReaperLoot, setShowReaperLoot] = useState(false);
  const [clockNow, setClockNow] = useState(Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setClockNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const state = character.demonTower ?? emptyDemonTowerSave();
  const cooldownRemaining = demonTowerCooldownRemaining(state, clockNow);
  const stage = currentDemonTowerStage(state);
  const smith = DEMON_TOWER_BLACKSMITHS.find(row => row.id === state.blacksmith) ?? null;
  const candidates = useMemo(() => character.inventory.flatMap(entry => {
    const candidate = demonTowerUpgradeCandidate(entry, protoItems, state.blacksmith);
    if (!candidate) return [];
    const { nextProto: next, level } = candidate;
    return [{ entry, next, level, chance: demonTowerUpgradeChance(level), cost: demonTowerUpgradeYangCost(level) }];
  }), [character.inventory, protoItems, state.blacksmith]);
  const selected = candidates.find(row => row.entry.id === selectedItemId) ?? candidates[0];
  const targetMob = stage ? protoMobs.find(mob => mob.id === stage.mobIds[state.stageProgress]) : undefined;
  // 0 PŻ nie blokuje walki, jeśli są Czerwone Mikstury — postać wypije je do 100% przed walką (decyzja 19.12.2026).
  const blocker = demonTowerFightBlocker(prepareHpForFight(character, Date.now()));
  const towerProgress = stage ? (state.stageIndex + state.stageProgress / stage.mobIds.length) / 9 * 100 : 100;

  // A fight or upgrade is an async write; ignore repeated taps until it settles.
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);
  async function once(action: () => Promise<void>) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      await action();
    } catch {
      onMessage('Nie udało się zapisać postępu Wieży Demonów.');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function mutate(mutator: (current: CharacterSave) => CharacterSave, message: string) {
    const next = await updateCharacter(mutator);
    if (next) {
      onSaved(next);
      onMessage(message);
    }
  }

  async function beginRun() {
    // Jedna aktywność naraz (decyzja właściciela 20.12.2026): Wieża nie rusza podczas bossa, Metina ani wyprawy.
    const busy = activityBlocker(character, 'tower');
    if (busy) { onMessage(busy); return; }
    const remaining = demonTowerCooldownRemaining(character.demonTower, Date.now());
    if (remaining > 0) {
      onMessage(`Kolejny run Wieży Demonów będzie dostępny za ${formatTowerCooldown(remaining)}.`);
      return;
    }
    await mutate(current => {
      if (activityBlocker(current, 'tower')) return current;
      const next = startDemonTower(current.demonTower, current.level, Date.now());
      return next ? { ...current, demonTower: next, lastSimulatedAt: Date.now() } : current;
    }, 'Rozpoczęto nowy run Wieży Demonów.');
  }

  /** Opuszczenie runu: bez nagrody i bez przerwy; polowanie wraca do walki. */
  async function leaveRun() {
    if (typeof window !== 'undefined' && typeof window.confirm === 'function' && !window.confirm('Opuścić Wieżę Demonów? Postęp tego runu przepadnie (bez nagrody i bez przerwy na kolejny run). Zdobyte łupy zostają.')) return;
    await mutate(current => {
      const next = leaveDemonTower(current.demonTower);
      return next ? { ...current, demonTower: next, lastSimulatedAt: Date.now() } : current;
    }, 'Opuszczono Wieżę Demonów. Polowanie może wrócić do walki.');
  }

  async function clearStage() {
    const blocked = demonTowerFightBlocker(prepareHpForFight(character, Date.now()));
    if (blocked) {
      onMessage(blocked);
      return;
    }
    let resultMessage = stage?.id === 'zin-bong-in-key' && demonTowerItemQuantity(character, DEMON_TOWER_ZIN_SA_GUI_MAP_VNUM) < 1
      ? 'Przejście jest zamknięte. Najpierw zdobądź Mapę Wieży Zin-Sa-Gui z Metinu Morderstwa.'
      : stage?.id === 'grim-reaper' && demonTowerItemQuantity(character, DEMON_TOWER_ZIN_BONG_IN_KEY_VNUM) < 1
        ? 'Przejście jest zamknięte. Najpierw zdobądź Klucz Zin-Bong-In na poprzednim piętrze.'
        : 'Walka nie została rozstrzygnięta. Przeciwnik może mieć niekompletne dane albo walka przekroczyła limit symulacji.';
    const next = await updateCharacter(current => {
      const result = simulateDemonTowerFight(prepareHpForFight(current, Date.now()), protoMobs, Date.now());
      if (!result) return current;
      if (result.defeated) {
        resultMessage = `Postać poległa w walce z: ${result.target.name ?? 'przeciwnik'}. Walka w Wieży zakończona porażką; postęp piętra bez zmian. Odrodzenie za kilka sekund.`;
        return { ...result.character, battleLog: [...result.character.battleLog, { at: new Date().toISOString(), text: resultMessage, kind: 'death' as const }].slice(-30) };
      }
      resultMessage = result.completedRun
        ? 'Ukończono Wieżę Demonów! Szkatułka Umarłego Rozpruwacza trafiła do ekwipunku.'
        : result.stageCompleted
          ? result.completedStage.bossId
            ? `Pokonano: ${result.completedStage.title}. Zapisano zwycięstwo bossowe.`
            : `Ukończono piętro ${result.completedStage.floor}: ${result.completedStage.title}.`
          : `Pokonano: ${result.target.name ?? 'przeciwnik'} · postęp piętra ${result.character.demonTower?.stageProgress ?? 0}/${result.completedStage.mobIds.length}.`;
      return {
        ...result.character,
        battleLog: [...result.character.battleLog, {
          at: new Date().toISOString(),
          text: resultMessage,
          kind: result.completedRun ? 'reward' as const : 'info' as const
        }].slice(-30)
      };
    });
    if (next) {
      onSaved(next);
      onMessage(resultMessage);
    }
  }

  async function upgradeAtSmith() {
    if (!selected) {
      onMessage('Brak przedmiotu obsługiwanego przez tego kowala albo brak prawidłowej ścieżki ulepszania.');
      return;
    }
    const roll = Math.floor(Math.random() * 100) + 1;
    let resultMessage = 'Próba ulepszania została odrzucona. Sprawdź Yang, przedmiot i limit próby.';
    const next = await updateCharacter(current => {
      const result = attemptDemonTowerUpgrade(current, selected.entry.id, protoItems, roll);
      if (!result) return current;
      resultMessage = result.message;
      return result.character;
    });
    if (next) {
      onSaved(next);
      onMessage(resultMessage);
      setSelectedItemId('');
    }
  }

  const missingReaperLoot = useMemo(() => DEMON_TOWER_REAPER_CHEST_REWARDS.filter(row =>
    row.vnum === null || !protoItems.some(item => item.id === row.vnum && item.name === row.name)
  ), [protoItems]);
  const reaperVictories = character.bossVictories?.['1093'] ?? 0;
  const reaperSourceWeight = DEMON_TOWER_REAPER_CHEST_REWARDS.reduce((sum, row) => sum + row.weight, 0);
  const completedRuns = state.completedRuns ?? 0;
  const reaperLoot = useMemo(() => {
    const available = DEMON_TOWER_REAPER_CHEST_REWARDS.flatMap(row => {
      if (row.vnum === null) return [];
      const proto = protoItems.find(item => item.id === row.vnum && item.name === row.name);
      return proto ? [{ name: row.name, vnum: row.vnum, weight: row.weight }] : [];
    });
    const total = available.reduce((sum, row) => sum + row.weight, 0);
    return available.map(row => ({ ...row, chance: total > 0 ? row.weight / total * 100 : 0 }));
  }, [protoItems]);
  const reaperAvailableWeight = reaperLoot.reduce((sum, row) => sum + row.weight, 0);
  const reaperMissingWeight = Math.max(0, reaperSourceWeight - reaperAvailableWeight);

  return <section className="panel tower-panel">
    <div className="section-kicker">DUNGEON · PARTER + 8 PIĘTER · SOLO IDLE</div>
    <div className="panel-heading"><div><h2>Wieża Demonów</h2><p className="muted">Wejście od poziomu {DEMON_TOWER_ENTRY_LEVEL}. Piętra, demony, metiny, trzech bossów i losowy kowal DT.</p></div><span className="status-pill">{completedRuns} ukończonych</span></div>
    <div className="stat-grid">
      <div><small>RUNY UKOŃCZONE</small><strong>{completedRuns}</strong></div>
      <div><small>UMARŁY ROZPRUWACZ</small><strong>{reaperVictories}</strong></div>
      <div><small>PRÓBA U KOWALA</small><strong>{state.upgradeUsed ? 'WYKORZYSTANA' : state.status === 'active' && smith && state.stageIndex === 6 && state.stageProgress === 0 ? 'DOSTĘPNA' : '—'}</strong></div>
    </div>
    {state.status === 'idle' || state.status === 'completed' ? <div className="notice">
      <strong>{state.status === 'completed' ? 'Wieża zdobyta!' : 'Przygotuj się na parter i osiem pięter.'}</strong>
      <p className="muted tiny">Każdy przeciwnik korzysta z właściwego silnika walki Idle: statystyk mob_proto, obrażeń, umiejętności, odporności, PŻ i dropów. Postęp jest zapisywany.</p>
      <button className="primary-button" disabled={busy || character.level < DEMON_TOWER_ENTRY_LEVEL || cooldownRemaining > 0} onClick={() => void once(beginRun)}>
        {cooldownRemaining > 0 ? `Dostępna za ${formatTowerCooldown(cooldownRemaining)}` : state.status === 'completed' ? 'Rozpocznij kolejny run' : 'Wejdź do Wieży Demonów'}
      </button>
      {cooldownRemaining > 0 && <small className="muted">Po ukończeniu pełnego runu obowiązuje 30-minutowa przerwa. Kolejne wejście będzie możliwe za {formatTowerCooldown(cooldownRemaining)}.</small>}
      {character.level < DEMON_TOWER_ENTRY_LEVEL && <small className="muted">Wymagany poziom 40. Twój poziom: {character.level}.</small>}
    </div> : null}
    {state.status === 'active' && stage ? <>
      <div className="section-kicker spaced">POSTĘP WYPRAWY · {stage.floor === 0 ? 'PARTER' : `PIĘTRO ${stage.floor} / 8`}</div>
      <div className="mini-track"><i style={{ width: `${Math.min(100, towerProgress)}%` }} /></div>
      <div className="notice"><strong>Trwa run Wieży Demonów.</strong> Polowanie, bossowie, Metiny i wyprawy czekają do ukończenia lub opuszczenia Wieży.<button className="secondary-button" disabled={busy} onClick={() => void once(leaveRun)}>Opuść Wieżę</button></div>
      <div className="boss-row tower-target">
        <div><strong>{stage.title}</strong><small>{stage.description}</small>
          <small className="muted">Cel {state.stageProgress + 1} / {stage.mobIds.length}: {targetMob?.name ?? `VNUM ${stage.mobIds[state.stageProgress]}`}</small>
          {targetMob && <small className="muted">PŻ przeciwnika: {number(targetMob.hp ?? 0)} · Atak: {number(targetMob.damageMin ?? 0)}–{number(targetMob.damageMax ?? 0)} · Obrona: {number(targetMob.defense ?? 0)}</small>}
          {stage.requiresLevel && <small>Wymagany poziom tego piętra: {stage.requiresLevel}.</small>}
          {stage.id === 'ancient-seals' && <small className="muted">Kamienie Otwarcia: {demonTowerItemQuantity(character, DEMON_TOWER_OPENING_STONE_VNUM)} / 5. Każdy Brutalny Demoniczny Łucznik pozostawia jeden kamień; komplet zostanie zużyty przy otwarciu przejścia.</small>}
          {stage.id === 'zin-bong-in-key' && <small className="muted">Mapa Wieży Zin-Sa-Gui: {demonTowerItemQuantity(character, DEMON_TOWER_ZIN_SA_GUI_MAP_VNUM) > 0 ? 'posiadana — zostanie zużyta po zwycięstwie' : 'brak'}. Nagroda za zwycięstwo: Klucz Zin-Bong-In (VNUM 30304).</small>}
          {stage.id === 'grim-reaper' && <small className="muted">Klucz Zin-Bong-In: {demonTowerItemQuantity(character, DEMON_TOWER_ZIN_BONG_IN_KEY_VNUM) > 0 ? 'posiadany — przejście otwarte' : 'brak — przejście zamknięte'}.</small>}
        </div>
        <button className="primary-button" disabled={busy || Boolean(blocker) || Boolean(stage.requiresLevel && character.level < stage.requiresLevel) || !targetMob || (stage.id === 'zin-bong-in-key' && demonTowerItemQuantity(character, DEMON_TOWER_ZIN_SA_GUI_MAP_VNUM) < 1) || (stage.id === 'grim-reaper' && demonTowerItemQuantity(character, DEMON_TOWER_ZIN_BONG_IN_KEY_VNUM) < 1)} onClick={() => void once(clearStage)}>{stage.bossId && targetMob?.id === Number(stage.bossId) ? 'Rozpocznij walkę z bossem' : targetMob?.type === 'STONE' ? 'Rozpocznij niszczenie Metina' : 'Rozpocznij walkę'}</button>
      </div>
      {blocker && <div className="notice">{blocker}</div>}
      {stage.requiresLevel && character.level < stage.requiresLevel && <div className="notice">To piętro wymaga poziomu {DEMON_TOWER_POST_BLACKSMITH_LEVEL}. Twój postęp jest zachowany.</div>}
      {stage.id === 'zin-bong-in-key' && demonTowerItemQuantity(character, DEMON_TOWER_ZIN_SA_GUI_MAP_VNUM) < 1 && <div className="notice">Nie możesz wejść na to piętro bez Mapy Wieży Zin-Sa-Gui. Zdobądź ją z Metinu Morderstwa na poprzednim piętrze.</div>}
      {stage.id === 'grim-reaper' && demonTowerItemQuantity(character, DEMON_TOWER_ZIN_BONG_IN_KEY_VNUM) < 1 && <div className="notice">Nie możesz jeszcze rozpocząć walki z Umarłym Rozpruwaczem. Wróć po Klucz Zin-Bong-In zdobywany na poprzednim piętrze.</div>}
      {smith && state.stageIndex === 6 && state.stageProgress === 0 && <div className="notice">
        <div className="section-kicker">KOWAL WIEŻY DEMONÓW</div>
        <h3>{smith.icon} {smith.name}</h3>
        <p>{smith.description} Możesz wykonać jedną próbę ulepszenia w całym runie. Kowal nie wymaga ulepszaczy.</p>
        <p className="muted tiny">Szansa jest zwiększona o 10 punktów procentowych względem autorskiej tabeli Idle. Koszt Yang również jest balansem Idle, ponieważ źródłowy refine_proto nie jest dostępny. Nieudana próba niszczy przedmiot i pobiera Yang; materiały ulepszające nie są wymagane.</p>
        {state.upgradeUsed ? <strong>Próba na ten run została już wykorzystana.</strong> : candidates.length ? <>
          <select value={selected?.entry.id ?? ''} onChange={event => setSelectedItemId(event.target.value)}>
            {candidates.map(row => <option key={row.entry.id} value={row.entry.id}>{itemDisplayName(row.entry.name, row.level)} → {itemDisplayName(row.next.name, row.level + 1)}</option>)}
          </select>
          {selected && <p className="tiny">Szansa: <b>{selected.chance}%</b> · Koszt: <b>{number(selected.cost)} Yang</b> · Saldo: {number(character.yang)} Yang.</p>}
          <button className="primary-button" disabled={busy || !selected || character.yang < (selected?.cost ?? 0)} onClick={() => void once(upgradeAtSmith)}>Wykonaj jedyną próbę ulepszenia</button>
        </> : <p className="muted tiny">W plecaku nie ma przedmiotu obsługiwanego przez tego kowala z dostępnym kolejnym poziomem ulepszenia.</p>}
      </div>}
      <div className="notice"><b>Ważne:</b> po pokonaniu Elit. Króla Demonów pojawia się dokładnie jeden losowy kowal: Jubiler, Brońmistrz albo Płatnerz. Po jego opuszczeniu przechodzisz dalej; niewykorzystana próba nie przechodzi na kolejny run.</div>
    </> : null}
    <div className="section-kicker spaced">KAMIENIE MILOWE</div>
    <div className="boss-list">
      <div className="boss-row"><div><strong>Król Demonów</strong><small>VNUM 1091 · piętro 2</small></div><span>{character.bossVictories?.['1091'] ?? 0} zwycięstw</span></div>
      <div className="boss-row"><div><strong>Elit. Król Demonów</strong><small>VNUM 1092 · piętro 5</small></div><span>{character.bossVictories?.['1092'] ?? 0} zwycięstw</span></div>
      <div className="boss-row"><div><strong>Umarły Rozpruwacz</strong><small>VNUM 1093 · piętro 8 · nagroda: {DEMON_TOWER_REAPER_CHEST_NAME}</small></div><span>{reaperVictories} zwycięstw</span></div>
    </div>
    <div className="section-kicker spaced">SZKATUŁKA UMARŁEGO ROZPRUWACZA</div>
    <div className="notice">
      <div className="boss-row">
        <div><strong>{reaperLoot.length} / {DEMON_TOWER_REAPER_CHEST_REWARDS.length} nagród dostępnych</strong><small>Lista obejmuje tylko przedmioty z potwierdzonym VNUM i zgodną nazwą w lokalnym item_proto. Dostępna waga: {reaperAvailableWeight.toFixed(3).replace('.', ',')} z {reaperSourceWeight.toFixed(3).replace('.', ',')} (pominięto {reaperMissingWeight.toFixed(3).replace('.', ',')}). Procenty są normalizowane dla dostępnych pozycji — to balans zastępczy Idle, nie oficjalne szanse.</small></div>
        <button className="secondary-button" aria-expanded={showReaperLoot} onClick={() => setShowReaperLoot(value => !value)}>{showReaperLoot ? 'Ukryj zawartość' : 'Pokaż zawartość'}</button>
      </div>
      <small className="muted">Szanse wyświetlane poniżej są normalizowane z wag źródłowych wyłącznie dla dostępnych pozycji. To zastępczy balans Idle, a nie oficjalne procenty Gameforge. Brakujące prototypy nie są losowane.</small>
      {showReaperLoot && <>
        <div className="item-grid compact" role="list" aria-label="Zawartość szkatułki">{reaperLoot.map(row => <ItemIcon key={row.vnum} size="sm" name={row.name} proto={protoItems.find(item => item.id === row.vnum)} vnum={row.vnum} details={[`Szansa: ${row.chance.toFixed(3).replace('.', ',')}%`, `Waga źródłowa: ${row.weight}`]} />)}</div>
        {missingReaperLoot.length > 0 && <div className="notice">
          <strong>Brakujące prototypy: {missingReaperLoot.length}</strong>
          <small className="muted">Te pozycje występują w źródłowej tabeli szkatułki, ale nie mają jeszcze zgodnego rekordu w lokalnym item_proto. Nie mogą zostać wylosowane.</small>
          <div className="boss-list">{missingReaperLoot.map(row => <div className="boss-row" key={row.vnum ?? row.name}><div><strong>{row.name}</strong><small>{row.vnum === null ? 'VNUM niepotwierdzony' : 'VNUM ' + row.vnum + ' · brak rekordu lokalnego'}</small></div><span>Waga {row.weight}</span></div>)}</div>
        </div>}
      </>}
    </div>
    <div className="section-kicker spaced">OSIĄGNIĘCIA WIEŻY</div>
    <div className="boss-list">
      {towerAchievements.map(row => {
        const goal = row.rule.kind === 'sideQuest' ? 1 : row.rule.value;
        const current = Math.min(goal, achievementProgress(row, character));
        const unlocked = character.achievements?.unlockedIds.includes(row.id) ?? false;
        return <div className="boss-row" key={row.id}>
          <div><strong>{unlocked ? '✓ ' : ''}{row.title}</strong><small>{row.description}</small>
            <small>Nagroda: {expRewardText(character.level, row.rewardExp, number)} · +{number(row.rewardYang)} Yang</small>
            <div className="mini-track"><i style={{ width: `${current / goal * 100}%` }} /></div></div>
          <span>{current}/{goal}</span>
        </div>;
      })}
    </div>
  </section>;
}
