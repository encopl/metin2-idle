import { describe, expect, it } from 'vitest';
// @ts-ignore -- node:fs bez @types/node; testy uruchamia Vitest w Node.
import { readFileSync } from 'node:fs';
import { badgeCounts, bossFitsLevel, buildDashboardAlerts, LIST_STEP, QUEST_TABS, questTabBadges, defaultViewFor, MAIN_TABS, SUB_VIEWS, tabForView, VIEW_FOR_GUIDANCE_TAB, VIEW_FOR_NPC_DESTINATION, type DashboardAlertInput, type View } from './uiNavigation';

const idle: DashboardAlertInput = {
  statusPoints: 0, spendableSkillPoints: 0, claimableAchievements: 0, lootSessionUnits: 0,
  pendingStoryDecision: false, storyQuestToAccept: false, sideQuestToAccept: false, biologistReady: false,
  chestsToOpen: 0, corsToOpen: 0, hpPotionThreshold: 50, hpPotionStock: 10, autoCombat: true, busy: false
};

describe('Stage 12: główna nawigacja', () => {
  it('ma dokładnie 6 zakładek w kolejności z handoffu i bez Item Shopu', () => {
    expect(MAIN_TABS.map(tab => tab.label)).toEqual(['Pulpit', 'Postać', 'Ekwipunek', 'Walka', 'NPC', 'Więcej']);
    const labels = Object.values(SUB_VIEWS).flat().map(view => view.label.toLowerCase());
    expect(labels.some(label => label.includes('item shop') || label.includes('itemshop'))).toBe(false);
  });

  it('każdy widok należy do dokładnie jednej zakładki (brak dublowania systemów)', () => {
    const all = Object.values(SUB_VIEWS).flat().map(view => view.id);
    expect(new Set(all).size).toBe(all.length);
    for (const tab of MAIN_TABS) for (const view of SUB_VIEWS[tab.id]) expect(tabForView(view.id)).toBe(tab.id);
    for (const tab of MAIN_TABS) expect(tabForView(defaultViewFor(tab.id))).toBe(tab.id);
  });

  it('wszystkie dotychczasowe systemy mają swoje miejsce', () => {
    const required: View[] = ['karta', 'umiejetnosci', 'kompani', 'osiagniecia', 'plecak', 'kamienie', 'alchemia', 'wyglad', 'polowanie', 'bossowie', 'wieza', 'wyprawy', 'handlarz', 'kowal', 'ewolucje', 'alchemik', 'biolog', 'mieszkancy', 'questy', 'bestiariusz', 'swiat', 'przedmioty', 'ustawienia'];
    const all = new Set(Object.values(SUB_VIEWS).flat().map(view => view.id));
    for (const view of required) expect(all.has(view), view).toBe(true);
  });

  it('stare zakładki z „Co dalej?” i rozmów z NPC prowadzą do istniejących widoków', () => {
    expect(VIEW_FOR_GUIDANCE_TAB.wyprawy).toBe('bossowie');
    expect(VIEW_FOR_GUIDANCE_TAB.biolog).toBe('biolog');
    expect(tabForView(VIEW_FOR_GUIDANCE_TAB.biolog)).toBe('npc');
    expect(VIEW_FOR_NPC_DESTINATION.ekwipunek).toBe('kowal');
    const all = new Set(Object.values(SUB_VIEWS).flat().map(view => view.id));
    for (const view of [...Object.values(VIEW_FOR_GUIDANCE_TAB), ...Object.values(VIEW_FOR_NPC_DESTINATION)]) expect(all.has(view)).toBe(true);
  });
});

describe('Stage 12: powiadomienia Pulpitu', () => {
  it('spokojny stan nie generuje powiadomień', () => {
    expect(buildDashboardAlerts(idle)).toEqual([]);
  });

  it('punkty statusu prowadzą do Postaci z poprawną odmianą', () => {
    const [alert] = buildDashboardAlerts({ ...idle, statusPoints: 3 });
    expect(alert.text).toBe('3 punkty statusu do rozdania');
    expect(alert.view).toBe('karta');
    expect(buildDashboardAlerts({ ...idle, statusPoints: 1 })[0].text).toBe('1 punkt statusu do rozdania');
    expect(buildDashboardAlerts({ ...idle, statusPoints: 5 })[0].text).toBe('5 punktów statusu do rozdania');
    expect(buildDashboardAlerts({ ...idle, statusPoints: 12 })[0].text).toBe('12 punktów statusu do rozdania');
    expect(buildDashboardAlerts({ ...idle, statusPoints: 22 })[0].text).toBe('22 punkty statusu do rozdania');
  });

  it('każde powiadomienie ma akcję i liczy się w badge właściwej zakładki', () => {
    const alerts = buildDashboardAlerts({ ...idle, statusPoints: 2, claimableAchievements: 1, lootSessionUnits: 4, biologistReady: true, hpPotionStock: 0, autoCombat: false, pendingStoryDecision: true, corsToOpen: 1 });
    for (const alert of alerts) expect(alert.actionLabel.length).toBeGreaterThan(0);
    expect(alerts.find(alert => alert.id === 'loot')?.special).toBe('loot-summary');
    const badges = badgeCounts(alerts);
    expect(badges.postac).toBe(2);
    expect(badges.ekwipunek).toBe(2);
    expect(badges.npc).toBe(2);
    expect(badges.walka).toBe(1);
    expect(badges.wiecej).toBe(1);
  });

  it('wstrzymana walka podczas wyprawy lub bossa nie jest problemem', () => {
    expect(buildDashboardAlerts({ ...idle, autoCombat: false, busy: true })).toEqual([]);
  });

  it('brak mikstur zgłaszany tylko przy włączonym progu', () => {
    expect(buildDashboardAlerts({ ...idle, hpPotionStock: 0, hpPotionThreshold: 0 })).toEqual([]);
    expect(buildDashboardAlerts({ ...idle, hpPotionStock: 0 })[0].view).toBe('handlarz');
  });
});

describe('Stage 12: App.tsx korzysta z nowej nawigacji', () => {
  const app = readFileSync('src/App.tsx', 'utf8') as string;
  it('nie ma starego paska 10 zakładek', () => {
    expect(app).not.toContain("{id:'ustawienia',label:'Opcje'");
    expect(app).toContain('<BottomNav');
    expect(app).toContain('<StatusBar');
  });
  it('każdy widok ma swój render', () => {
    for (const view of Object.values(SUB_VIEWS).flat()) expect(app, view.id).toContain(`view==='${view.id}'`);
  });
  it('akcje przedmiotów są współdzielone przez Plecak i NPC (jedna implementacja)', () => {
    expect(app.match(/function refineAction\(/g)?.length).toBe(1);
    expect(app).toContain('{refineAction(item)}{evolveActions(item)}{extractAction(item)}');
  });
});

describe('Stage 15: zakładki Questów, zakres bossów, długie listy', () => {
  it('Questy mają 5 zakładek wewnętrznych, pierwsza to Saga', () => {
    expect(QUEST_TABS.map(tab => tab.id)).toEqual(['saga', 'poboczne', 'zlecenia', 'kampania', 'archiwum']);
  });
  it('powiadomienia sagi i zadań pobocznych trafiają na właściwe zakładki', () => {
    const alerts = buildDashboardAlerts({ ...idle, pendingStoryDecision: true, storyQuestToAccept: true, sideQuestToAccept: true });
    expect(questTabBadges(alerts)).toEqual({ saga: 2, poboczne: 1 });
    expect(questTabBadges([])).toEqual({});
  });
  it('bossowie „dla mojego poziomu”: od 20 niżej do 10 wyżej, brak poziomu = widoczny', () => {
    expect(bossFitsLevel(30, 50)).toBe(true);
    expect(bossFitsLevel(29, 50)).toBe(false);
    expect(bossFitsLevel(60, 50)).toBe(true);
    expect(bossFitsLevel(61, 50)).toBe(false);
    expect(bossFitsLevel(null, 50)).toBe(true);
  });
  it('krok długich list jest dodatni', () => { expect(LIST_STEP).toBeGreaterThan(0); });
  it('Item Shop nie istnieje w nawigacji', () => {
    expect(MAIN_TABS.some(tab => /item\s*shop/i.test(tab.label))).toBe(false);
  });
});
