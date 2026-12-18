import type { CampaignSave } from '../database/db';

export interface CampaignChapter {
  id: string;
  title: string;
  description: string;
  levelRequired: number;
  requiredKills: number;
  rewardExp: number;
  rewardYang: number;
}

export const CAMPAIGN_CHAPTERS: readonly CampaignChapter[] = [
  { id: 'prologue', title: 'Prolog: Pierwsze kroki', description: 'Poznaj rytm walki i udowodnij, że potrafisz przetrwać pierwsze starcia.', levelRequired: 1, requiredKills: 10, rewardExp: 4450, rewardYang: 100 },
  { id: 'wildlands', title: 'Rozdział I: Niebezpieczne ostępy', description: 'Zagrożenie rośnie. Oczyść szlaki z coraz groźniejszych przeciwników.', levelRequired: 5, requiredKills: 40, rewardExp: 27260, rewardYang: 500 },
  { id: 'frontier', title: 'Rozdział II: Granica imperium', description: 'Wojna nie kończy się na murach miasta. Przygotuj się na długą wyprawę.', levelRequired: 15, requiredKills: 100, rewardExp: 385260, rewardYang: 1800 },
  { id: 'darkness', title: 'Rozdział III: Narastający mrok', description: 'Potężniejsi wrogowie zagrażają całej krainie. Nie ustępuj.', levelRequired: 30, requiredKills: 200, rewardExp: 2206810, rewardYang: 6000 },
  { id: 'awakening', title: 'Rozdział IV: Przebudzenie', description: 'Ostatnia próba kampanii. Pokaż, że jesteś gotów na największe wyzwania.', levelRequired: 50, requiredKills: 350, rewardExp: 7026980, rewardYang: 18000 }
] as const;

export function emptyCampaignSave(): CampaignSave {
  return { completedChapterIds: [], activeChapterId: null, progress: 0 };
}

export function currentCampaignChapter(save: CampaignSave | null | undefined, level: number): CampaignChapter | null {
  const state = save ?? emptyCampaignSave();
  if (!Number.isSafeInteger(level) || level < 1 || !Array.isArray(state.completedChapterIds) ||
      !state.completedChapterIds.every(id => typeof id === 'string') ||
      !Number.isSafeInteger(state.progress) || state.progress < 0 ||
      !(state.activeChapterId === null || typeof state.activeChapterId === 'string')) return null;
  return CAMPAIGN_CHAPTERS.find(chapter =>
    !state.completedChapterIds.includes(chapter.id) &&
    (!chapter.levelRequired || level >= chapter.levelRequired)
  ) ?? null;
}

export function recordCampaignKill(
  save: CampaignSave | null | undefined,
  level: number
): { save: CampaignSave; completed: CampaignChapter | null; chapter: CampaignChapter | null } {
  const state = save ?? emptyCampaignSave();
  const chapter = currentCampaignChapter(state, level);
  if (!chapter || state.progress >= chapter.requiredKills) {
    return { save: state, completed: null, chapter };
  }
  const progress = state.progress + 1;
  if (progress < chapter.requiredKills) {
    return { save: { ...state, activeChapterId: chapter.id, progress }, completed: null, chapter };
  }
  const completed = chapter;
  const completedChapterIds = [...new Set([...state.completedChapterIds, chapter.id])];
  const next = CAMPAIGN_CHAPTERS.find(row => !completedChapterIds.includes(row.id) && level >= row.levelRequired);
  return {
    save: { completedChapterIds, activeChapterId: next?.id ?? null, progress: 0 },
    completed,
    chapter
  };
}
