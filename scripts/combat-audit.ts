/**
 * Raport audytowy walki 8 specjalizacji (narzędzie dokumentacyjne, nie część buildu).
 * Uruchomienie: `npx tsx scripts/combat-audit.ts [--quick]`. Opis postaci referencyjnej: combat-audit-lib.ts.
 */
import type { CharacterSave } from '../src/database/db';
import { classes } from '../src/game/classes';
import { bossRun, pickTargets, referenceCharacter, runHunt, targetFrom } from './combat-audit-lib';

const quick = process.argv.includes('--quick');
const LEVELS = quick ? [10, 50, 90] : [10, 30, 50, 75, 90, 120];
const HUNT_SECONDS = quick ? 900 : 3600;
const out = (line: string) => console.log(line);
const scale = 3600 / HUNT_SECONDS;
const per = (value: number) => Math.round(value * scale);
// „PE pełne”: start z pełną pulą PE (pierwsza godzina po odpoczynku).
// „PE puste”: start z 0 PE — stan ustalony długiej sesji, gdy umiejętności zależą tylko od regeneracji.
out('| Spec | Poz. | Cel (poz.) | Zab./h PE pełne | Zab./h PE puste | Zab./h bez skilli | Skille: zysk pełne / puste | Rzuty/h pełne / puste | Leczenia/h | Śmierci/h | Cel +5: zab./h, śm./h | Odp. mag. (%): zab./h | Boss (poz.): wynik, czas |');
out('|---|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const klass of classes) {
  for (const spec of klass.specs) {
    for (const level of LEVELS) {
      const classId = klass.id as CharacterSave['classId'];
      const c = referenceCharacter(classId, spec.id, level);
      const noSkill = referenceCharacter(classId, spec.id, level, false);
      const { best, stronger, resistant, boss } = pickTargets(c);
      if (!best) { out(`| ${spec.id} | ${level} | brak celu | | | | | | | | | | |`); continue; }
      const t = targetFrom(best);
      const full = runHunt(c, t, HUNT_SECONDS, 1000 + level).stats;
      const empty = runHunt({ ...c, mp: 0 }, t, HUNT_SECONDS, 1000 + level).stats;
      const none = runHunt(noSkill, t, HUNT_SECONDS, 1000 + level).stats;
      const s = stronger ? runHunt(c, targetFrom(stronger), HUNT_SECONDS, 2000 + level).stats : null;
      const r = resistant ? runHunt(c, targetFrom(resistant), HUNT_SECONDS, 3000 + level).stats : null;
      const bo = boss ? bossRun(c, boss, 4000 + level) : null;
      const gain = (x: number) => none.kills > 0 ? `${Math.round((x / none.kills - 1) * 100)}%` : '—';
      out(`| ${spec.id} | ${level} | ${best.name} (${best.level}) | ${per(full.kills)} | ${per(empty.kills)} | ${per(none.kills)} | ${gain(full.kills)} / ${gain(empty.kills)} | ${per(full.casts)} / ${per(empty.casts)} | ${per(empty.heals)} | ${per(full.deaths)} | ${s ? `${per(s.kills)}, ${per(s.deaths)}` : '—'} | ${r ? `${resistant!.resistances?.magic ?? 0}%: ${per(r.kills)}` : '—'} | ${bo ? `${boss!.name} (${boss!.level}): ${bo.won ? 'wygrana' : bo.seconds >= 3600 ? 'brak rozstrzygnięcia' : 'porażka'}, ${bo.seconds} s` : '—'} |`);
      if (full.nanOrNegative || empty.nanOrNegative) out(`  ⚠️ ${spec.id} ${level}: NaN lub ujemne PE/PŻ`);
    }
  }
}
