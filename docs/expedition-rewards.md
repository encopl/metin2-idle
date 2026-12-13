# Expedition bonus rewards

The current expedition bonus pool is an explicitly designed Idle-game reward layer. It is not presented as a verified original Metin2 drop table.

## Roll
- Each completed expedition makes one independent 20% bonus-reward roll.
- A successful roll selects one reward from the pool associated with the expedition activity.
- A failed roll does not change the normal EXP/Yang reward.
- The reward is granted in the same character simulation update that clears the expedition, preventing repeat claims on the next tick.

## Verified item identities in the imported TMP4 snapshot
The following VNUM/name pairs exist in `public/data/proto_items.json`:
- 71094 — Rada Pustelnika
- 71001 — Zwój Egzorcyzmu
- 71026 — Magiczny Metal
- 30006 — Ząb Orka
- 30047 — Księga Klątw
- 30015 — Pamiątka Po Demonie
- 30060 — Język Żaby
- 30165 — Konar Zelkova
- 30086 — Pamiątka Po Demonie+

These are identity checks only. The 20% expedition roll and the association with expedition types are custom Idle balancing, not copied from server drop tables. Biology materials are not assigned to a specific quest stage until a verified quest/item mapping is imported.

## Seven-day hunter blessing
A rare custom reward, `Błogosławieństwo Łowcy (7 dni)`, grants:
- +2,000 maximum HP
- +10% damage against monsters
- seven days of real elapsed time from award; a duplicate award extends the active duration by seven days.

This is a custom Idle timed effect, not a claim about a standard TMP4 costume. The visual weapon overlay/costume/hair appearance layer is not yet implemented.

## Dragon Soul alchemy (current Idle rules)
- Ordinary mobs can drop a Dragon Soul fragment (VNUM 30270) at the custom 3% Idle rate. There is no daily cap and no minimum character level.
- Every 10 fragments are converted automatically into one raw Cor Draconis (VNUM 50255), including during expedition rewards. Partial fragments remain in inventory.
- Boss victories guarantee one boss Cor Draconis. Opening it awards one random Dragon Soul type at refined-or-better class: 60% refined, 30% rare, 9% antique, 1% legendary.
- Raw Cor Draconis yields one random raw stone from the six Dragon Soul types. Equipped stones remain active permanently; they do not expire.
- Fragment, Cor and stone inventory entries are not subject to timed expiry. Unrelated inventory items must remain untouched when fragments are converted or Cor is opened.
