import type { BattleEvent, CharacterSave, ExpeditionSave, MobCombatTarget } from '../database/db';

// To są jawnie oznaczone parametry autorskiego balansu Idle, a nie statystyki z Wiki Metin2.
export const IDLE_BALANCE = { offlineCapSeconds: 8 * 60 * 60, playerAttackEvery: 2, enemyAttackEvery: 3, respawnSeconds: 5, skillEvery: 12 } as const;
const enemyFor = (level: number, target?: MobCombatTarget | null) => target ? ({ name: target.name, hp: target.hp, attack: Math.max(1, Math.floor((target.damageMin + target.damageMax) / 2)), defense: target.defense, exp: target.exp, yang: Math.floor((target.goldMin + target.goldMax) / 2) }) : ({ name: 'Konstrukt treningowy', hp: 34 + level * 13, attack: 3 + Math.floor(level * 1.7), defense: Math.floor(level * 0.6), exp: 18 + level * 7, yang: 2 + Math.floor(level * 1.4) });
export function equipmentBonuses(c: CharacterSave) {
  const result = { attack: 0, defense: 0, maxHp: 0 };
  for (const item of Object.values(c.equipment ?? {})) {
    if (!item) continue;
    for (const apply of item.applies ?? []) {
      if (apply.type === 'APPLY_MAX_HP') result.maxHp += apply.value;
      if (apply.type === 'APPLY_ATT_GRADE_BONUS' || apply.type === 'APPLY_ATT_GRADE') result.attack += apply.value;
      if (apply.type === 'APPLY_DEF_GRADE_BONUS' || apply.type === 'APPLY_DEF_GRADE') result.defense += apply.value;
    }
    if (item.slot === 'weapon') result.attack += Math.max(0, Math.floor(((item.values?.[3] ?? 0) + (item.values?.[4] ?? 0)) / 2));
    if (['body', 'head', 'shield', 'boots'].includes(item.slot)) result.defense += Math.max(0, item.values?.[1] ?? 0);
  }
  return result;
}
const expNeeded = (level: number) => 80 + level * 45;
const addLog = (log: BattleEvent[], text: string, kind: BattleEvent['kind'], at: number) => [...log, { at: new Date(at).toISOString(), text, kind }].slice(-30);

export function simulate(character: CharacterSave, elapsedSeconds: number, now = Date.now()): CharacterSave {
  const seconds = Math.max(0, Math.min(Math.floor(elapsedSeconds), IDLE_BALANCE.offlineCapSeconds));
  let c: CharacterSave = { ...character, battleLog: [...character.battleLog], inventory: [...character.inventory] };
  const state = { ...c.combatState };
  if (!Number.isFinite(state.enemyHp) || state.enemyHp <= 0) state.enemyHp = enemyFor(c.level, c.targetMob).hp;
  const offline = seconds > 8;
  for (let s = 0; s < seconds; s++) {
    const t = now - (seconds - s) * 1000;
    if (c.expedition && t >= c.expedition.endsAt) {
      const expedition = c.expedition;
      const completed = Math.max(1, Math.floor(expedition.durationSeconds / 60));
      const rewardExp = completed * (8 + c.level * 2);
      const rewardYang = completed * (3 + c.level);
      c = grantExp(c, rewardExp, t);
      c.yang += rewardYang; c.expedition = null;
      c.battleLog = addLog(c.battleLog, `Zakończono wyprawę „${expedition.name}”: +${rewardExp} EXP, +${rewardYang} Yang.`, 'reward', t);
    }
    if (c.expedition) continue;
    if (c.activeBossFight) continue; // boss hunt replaces normal training combat
    if (!c.autoCombat) continue;
    if (state.respawn > 0) { state.respawn--; if (state.respawn === 0) c.hp = c.maxHp + equipmentBonuses(c).maxHp; continue; }
    const enemy = enemyFor(c.level, c.targetMob); const gear = equipmentBonuses(c); state.enemyHp = Math.min(state.enemyHp, enemy.hp);
    state.playerClock++; state.enemyClock++; state.skillClock++;
    let enemyDefeated = false;
    if (state.playerClock >= IDLE_BALANCE.playerAttackEvery) {
      state.playerClock = 0;
      const skill = state.skillClock >= IDLE_BALANCE.skillEvery;
      if (skill) state.skillClock = 0;
      const effectiveAttack = c.attack + gear.attack;
      const damage = Math.max(1, effectiveAttack - enemy.defense + (skill ? Math.floor(effectiveAttack * 0.8) : 0));
      state.enemyHp -= damage;
      if (state.enemyHp <= 0) {
        enemyDefeated = true; c.kills++; c.yang += enemy.yang;
        c = grantExp(c, enemy.exp, t);
        c.battleLog = addLog(c.battleLog, `Pokonano ${enemy.name}: +${enemy.exp} EXP, +${enemy.yang} Yang.`, 'reward', t);
        state.enemyHp = enemyFor(c.level, c.targetMob).hp; state.enemyClock = 0;
      }
    }
    if (!enemyDefeated && state.enemyClock >= IDLE_BALANCE.enemyAttackEvery) {
      state.enemyClock = 0;
      const damage = Math.max(1, enemy.attack - (c.defense + gear.defense));
      c.hp -= damage;
      if (c.hp <= 0) { c.hp = 0; state.respawn = IDLE_BALANCE.respawnSeconds; c.battleLog = addLog(c.battleLog, 'Postać została pokonana. Odzyskuje siły i wraca do treningu.', 'death', t); }
    }
  }
  c.combatState = state;
  c.lastSimulatedAt = now;
  if (offline && seconds > 0) {
    c.totalOfflineSeconds += seconds;
    c.battleLog = addLog(c.battleLog, `Rozliczono ${formatDuration(seconds)} postępu offline.`, 'info', now);
  }
  return c;
}
function grantExp(c: CharacterSave, amount: number, at: number): CharacterSave {
  let next = { ...c, exp: c.exp + amount };
  while (next.exp >= expNeeded(next.level)) {
    next.exp -= expNeeded(next.level); next.level++;
    next.maxHp += 12; next.hp = next.maxHp + equipmentBonuses(next).maxHp; next.attack += 2; next.defense += 1;
    next.battleLog = addLog(next.battleLog, `Awans na poziom ${next.level}! Statystyki wzrosły.`, 'level', at);
  }
  return next;
}
export function startExpedition(c: CharacterSave, name: string, durationSeconds: number, now = Date.now()): CharacterSave {
  const expedition: ExpeditionSave = { id: crypto.randomUUID(), name, startedAt: now, endsAt: now + durationSeconds * 1000, durationSeconds };
  return { ...c, expedition, lastSimulatedAt: now, battleLog: addLog(c.battleLog, `Rozpoczęto wyprawę „${name}”.`, 'info', now) };
}
export function formatDuration(seconds: number) { const h = Math.floor(seconds / 3600), m = Math.floor((seconds % 3600) / 60), s = seconds % 60; return h ? `${h} godz. ${m} min` : m ? `${m} min ${s} sek` : `${s} sek`; }
export function expNeededFor(level: number) { return expNeeded(level); }
