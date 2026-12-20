// Stage 18 (decyzja właściciela 20.12.2026): jedna aktywność walki naraz.
// Postać albo walczy z bossem, albo rozbija Kamień Metin, albo jest na wyprawie, albo expi na potworach.
// Rozpoczęcie walki z bossem/Metinem lub wyprawy wyłącza polowanie (autoCombat = false); polowania nie można
// włączyć ani zmienić, dopóki trwa walka z bossem/Metinem albo wyprawa. Nie zmienia statystyk, EXP, Yang ani dropu.
import type { CharacterSave } from '../database/db';

export type ActivityKind = 'boss' | 'metin' | 'expedition' | 'hunt' | 'idle';
export type ActivityRequest = 'boss' | 'expedition' | 'hunt';

/** Bieżąca aktywność. `isMetin` rozpoznaje Kamień Metin po VNUM (typ STONE w mob_proto). */
export function characterActivity(c: Pick<CharacterSave, 'activeBossFight' | 'expedition' | 'autoCombat'>, isMetin: (id: number) => boolean = () => false): ActivityKind {
  if (c.activeBossFight) return isMetin(Number(c.activeBossFight.bossId)) ? 'metin' : 'boss';
  if (c.expedition) return 'expedition';
  return c.autoCombat ? 'hunt' : 'idle';
}

const BUSY_MESSAGE: Record<'boss' | 'metin' | 'expedition', string> = {
  boss: 'Trwa walka z bossem. Zakończ ją lub wycofaj się, zanim rozpoczniesz inną walkę.',
  metin: 'Trwa rozbijanie Kamienia Metin. Zakończ je lub wycofaj się, zanim rozpoczniesz inną walkę.',
  expedition: 'Postać jest na wyprawie. Poczekaj na jej zakończenie.'
};

/**
 * Komunikat blokady albo `null`, gdy aktywność można rozpocząć. Polowanie nie blokuje bossa ani wyprawy —
 * zostaje wtedy wyłączone (patrz `stopHuntingFor`).
 */
export function activityBlocker(c: Pick<CharacterSave, 'activeBossFight' | 'expedition' | 'autoCombat'>, _request: ActivityRequest, isMetin?: (id: number) => boolean): string | null {
  const current = characterActivity(c, isMetin);
  if (current === 'boss' || current === 'metin' || current === 'expedition') return BUSY_MESSAGE[current];
  return null;
}

/** Wyłącza polowanie przy starcie walki z bossem/Metinem lub wyprawy (wybrana grupa zostaje do ponownego startu). */
export function stopHuntingFor<T extends Pick<CharacterSave, 'autoCombat'>>(c: T): T {
  return c.autoCombat ? { ...c, autoCombat: false } : c;
}
