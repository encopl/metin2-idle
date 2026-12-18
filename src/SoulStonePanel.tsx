import type { CharacterSave, EquipmentSlot } from './database/db';
import { isSoulStoneVnum, itemSocketKind, socketCapacity, soulStoneSocketKind, type SocketTarget, type SoulStoneProto } from './game/soulStones';

type Props = {
  character: CharacterSave;
  protoById: ReadonlyMap<number, SoulStoneProto>;
  onSocket: (stoneEntryId: string, target: SocketTarget) => void;
};

const APPLY_LABEL: Record<string, string> = {
  APPLY_PENETRATE_PCT: 'przeszycie %', APPLY_CRITICAL_PCT: 'cios krytyczny %', APPLY_CAST_SPEED: 'szybkość zaklęć % (brak efektu w walce idle)',
  APPLY_ATTBONUS_MONSTER: 'obrażenia przeciw potworom %', APPLY_BLOCK: 'blok %', APPLY_DODGE: 'unik %', APPLY_MAX_SP: 'maks. PE',
  APPLY_DEF_GRADE_BONUS: 'obrona', APPLY_MOV_SPEED: 'szybkość ruchu % (brak efektu w walce idle)'
};
const applyText = (proto: SoulStoneProto | undefined) => (proto?.applies ?? [])
  .filter(apply => apply.type !== 'APPLY_NONE' && typeof apply.value === 'number' && apply.value !== 0)
  .map(apply => `+${apply.value} ${APPLY_LABEL[apply.type] ?? apply.type.replace('APPLY_', '').toLowerCase() + ' (brak efektu w PvE)'}`)
  .join(', ') || 'brak bonusu';

/** Osadzanie Kamieni Duszy w broni i zbroi (decyzja D5). */
export function SoulStonePanel({ character, protoById, onSocket }: Props) {
  const stones = character.inventory.filter(item => isSoulStoneVnum(item.vnum) && !item.sockets?.length && soulStoneSocketKind(protoById.get(item.vnum!)));
  const equippedTargets = (['weapon', 'body'] as EquipmentSlot[]).flatMap(slot => {
    const item = character.equipment?.[slot];
    if (!item) return [];
    const proto = protoById.get(item.vnum);
    const capacity = socketCapacity(proto);
    return capacity ? [{ key: `eq-${slot}`, label: `${item.name} (założone)`, kind: itemSocketKind(proto)!, used: item.sockets?.length ?? 0, capacity, sockets: item.sockets ?? [], target: { kind: 'equipment', slot } as SocketTarget }] : [];
  });
  const inventoryTargets = character.inventory.flatMap(item => {
    if (!item.vnum || item.expiresAt !== undefined) return [];
    const proto = protoById.get(item.vnum);
    const capacity = socketCapacity(proto);
    return capacity ? [{ key: item.id, label: item.name, kind: itemSocketKind(proto)!, used: item.sockets?.length ?? 0, capacity, sockets: item.sockets ?? [], target: { kind: 'inventory', entryId: item.id } as SocketTarget }] : [];
  });
  const targets = [...equippedTargets, ...inventoryTargets];
  const socketed = targets.filter(target => target.used > 0);
  if (!stones.length && !socketed.length) return null;
  return <div className="soul-stone-panel">
    <div className="section-kicker spaced">KAMIENIE DUSZY · OSADZANIE</div>
    <p className="muted tiny">Kamienie z kamieni Metin osadzisz w broni (kamienie broni) i zbroi (Uchylenia, Uniku, Magii, Obrony, Przysp.). Liczba gniazd wynika z item_proto (maks. 3). Osadzenie zawsze się udaje, zużywa 1 kamień, a kamienia nie można wyjąć. Bonus działa, gdy przedmiot jest założony. Przedmiotu z kamieniami nie można sprzedać.</p>
    {socketed.length ? <div className="boss-list">{socketed.map(target => <div className="boss-row" key={`s-${target.key}`}><div><strong>{target.label}</strong><small>Gniazda {target.used}/{target.capacity}: {target.sockets.map(stone => stone.name).join(', ')}</small></div></div>)}</div> : null}
    {stones.length ? <div className="boss-list">{stones.map(stone => {
      const proto = protoById.get(stone.vnum!);
      const kind = soulStoneSocketKind(proto);
      const fitting = targets.filter(target => target.kind === kind && target.used < target.capacity);
      return <div className="boss-row" key={stone.id}><div><strong>{stone.name} ×{stone.quantity}</strong><small>{kind === 'weapon' ? 'Do broni' : 'Do zbroi'} · {applyText(proto)}</small>
        {fitting.length ? fitting.map(target => <button className="secondary-button" key={target.key} onClick={() => onSocket(stone.id, target.target)}>Osadź w: {target.label} ({target.used}/{target.capacity})</button>)
          : <small className="muted">Brak {kind === 'weapon' ? 'broni' : 'zbroi'} z wolnym gniazdem w plecaku ani w wyposażeniu.</small>}
      </div></div>;
    })}</div> : null}
  </div>;
}
