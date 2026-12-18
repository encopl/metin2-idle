import { useMemo, useState } from 'react';
import type { CharacterSave, LootSessionSave } from './database/db';
import { sellableQuantity, shopSellPrice, type SellRequest, type ShopProto } from './game/shop';

type Props = {
  session: LootSessionSave;
  character: CharacterSave;
  protoItemById: ReadonlyMap<number, ShopProto>;
  onSell: (requests: SellRequest[]) => void;
  onKeepAll: () => void;
  onHide: () => void;
};

const fmt = (value: number) => Math.floor(value).toLocaleString('pl-PL');

/** Podsumowanie łupów sesji walki z wyborem: sprzedaj lub zostaw (decyzja właściciela 18.12.2026). */
export function LootSummaryPanel({ session, character, protoItemById, onSell, onKeepAll, onHide }: Props) {
  const rows = useMemo(() => session.items.map(item => {
    const price = shopSellPrice(protoItemById.get(item.vnum));
    const available = Math.min(item.quantity, sellableQuantity(character, item.vnum));
    return { ...item, price, available };
  }), [session, character, protoItemById]);
  const [selected, setSelected] = useState<Record<number, boolean>>({});
  const [busy, setBusy] = useState(false);
  const sellable = rows.filter(row => row.price > 0 && row.available > 0);
  const total = sellable.filter(row => selected[row.vnum]).reduce((sum, row) => sum + row.price * row.available, 0);
  const since = new Date(session.since).toLocaleString('pl-PL', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  return <div className="loot-overlay" role="dialog" aria-modal="true" aria-label="Podsumowanie łupów">
    <section className="panel loot-panel">
      <div className="panel-heading"><div><div className="section-kicker">PODSUMOWANIE SESJI WALKI · OD {since}</div><h2>Zdobyte łupy</h2></div><button className="secondary-button" onClick={onHide} aria-label="Zamknij">✕</button></div>
      <p className="muted tiny">Zaznacz, co sprzedać. Niezaznaczone przedmioty zostają w plecaku. Przedmioty fabularne, czasowe, założone i z bonusami alchemii nie są skupowane.</p>
      {sellable.length > 1 && <div className="skill-actions"><button className="secondary-button" onClick={() => setSelected(Object.fromEntries(sellable.map(row => [row.vnum, true])))}>Zaznacz wszystko</button><button className="secondary-button" onClick={() => setSelected({})}>Odznacz</button></div>}
      <div className="boss-list">{rows.map(row => <label className="boss-row loot-row" key={row.vnum}>
        <div><strong>{row.name} ×{fmt(row.quantity)}</strong><small>{row.price > 0 ? (row.available > 0 ? `Sprzedaż: ${fmt(row.price)} Yang/szt. · razem ${fmt(row.price * row.available)} Yang${row.available < row.quantity ? ` (dostępne ${fmt(row.available)})` : ''}` : 'Już nie ma w plecaku') : 'Nie do sprzedania — zostaje'}</small></div>
        <input type="checkbox" disabled={row.price <= 0 || row.available <= 0} checked={!!selected[row.vnum]} onChange={event => setSelected(prev => ({ ...prev, [row.vnum]: event.target.checked }))} />
      </label>)}</div>
      <div className="skill-actions loot-actions">
        <button className="primary-button" disabled={busy || total <= 0} onClick={() => { setBusy(true); onSell(sellable.filter(row => selected[row.vnum]).map(row => ({ vnum: row.vnum, quantity: row.available }))); }}>Sprzedaj zaznaczone · +{fmt(total)} Yang</button>
        <button className="secondary-button" disabled={busy} onClick={() => { setBusy(true); onKeepAll(); }}>Zachowaj wszystko</button>
      </div>
    </section>
  </div>;
}
