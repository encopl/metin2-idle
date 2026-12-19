import { useMemo, useState } from 'react';
import type { CharacterSave, LootSessionSave } from './database/db';
import { sellableQuantity, shopBuyPrice, shopSellPrice, type SellRequest, type ShopProto } from './game/shop';
import type { ItemArtProto } from './game/itemArt';
import { ItemGrid, ItemIcon } from './ItemIcon';

type Props = {
  session: LootSessionSave;
  character: CharacterSave;
  protoItemById: ReadonlyMap<number, ShopProto & ItemArtProto>;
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
  const stats = session.stats;
  const potionYang = (stats?.mpPotions ?? []).reduce((sum, row) => sum + row.count * shopBuyPrice(protoItemById.get(row.vnum)), 0);
  const since = new Date(session.since).toLocaleString('pl-PL', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  return <div className="loot-overlay" role="dialog" aria-modal="true" aria-label="Podsumowanie łupów">
    <section className="panel loot-panel">
      <div className="panel-heading"><div><div className="section-kicker">PODSUMOWANIE SESJI WALKI · OD {since}</div><h2>Zdobyte łupy</h2></div><button className="secondary-button icon-button" onClick={onHide} aria-label="Zamknij">✕</button></div>
      {stats && <SessionBalance stats={stats} potionYang={potionYang} />}
      <p className="muted tiny">Dotknij przedmiotu, aby zobaczyć nazwę i zaznaczyć go do sprzedaży. Niezaznaczone zostają w plecaku. Przyciemnione nie są skupowane (fabularne, czasowe, założone, z bonusami alchemii).</p>
      {sellable.length > 1 && <div className="skill-actions"><button className="secondary-button" onClick={() => setSelected(Object.fromEntries(sellable.map(row => [row.vnum, true])))}>Zaznacz wszystko</button><button className="secondary-button" onClick={() => setSelected({})}>Odznacz</button></div>}
      <ItemGrid label="Zdobyte łupy">{rows.map(row => {
        const canSell = row.price > 0 && row.available > 0;
        const proto = protoItemById.get(row.vnum);
        return <ItemIcon key={row.vnum} name={row.name} proto={proto} vnum={row.vnum} quantity={row.quantity} selected={!!selected[row.vnum]} dimmed={!canSell}
          details={[canSell ? `Sprzedaż: ${fmt(row.price)} Yang/szt. · razem ${fmt(row.price * row.available)} Yang` : row.price > 0 ? 'Już nie ma w plecaku' : 'Nie do sprzedania — zostaje w plecaku', row.available < row.quantity && row.available > 0 ? `Dostępne do sprzedaży: ${fmt(row.available)}` : null]}
          actions={canSell ? <button className={selected[row.vnum] ? 'secondary-button' : 'primary-button'} onClick={() => setSelected(prev => ({ ...prev, [row.vnum]: !prev[row.vnum] }))}>{selected[row.vnum] ? 'Zostaw w plecaku' : 'Zaznacz do sprzedaży'}</button> : undefined} />;
      })}</ItemGrid>
      <p className="loot-summary-line">Zaznaczone: {sellable.filter(row => selected[row.vnum]).length} z {sellable.length} możliwych do sprzedaży.</p>
      <div className="skill-actions loot-actions">
        <button className="primary-button" disabled={busy || total <= 0} onClick={() => { setBusy(true); onSell(sellable.filter(row => selected[row.vnum]).map(row => ({ vnum: row.vnum, quantity: row.available }))); }}>Sprzedaj zaznaczone · +{fmt(total)} Yang</button>
        <button className="secondary-button" disabled={busy} onClick={() => { setBusy(true); onKeepAll(); }}>Zachowaj wszystko</button>
      </div>
    </section>
  </div>;
}

/** Bilans sesji: nagrody z potworów i koszt zużytych mikstur PE i PŻ (ceny zakupu ze sklepu). */
export function SessionBalance({ stats, potionYang }: { stats: NonNullable<LootSessionSave['stats']>; potionYang: number }) {
  const potions = stats.mpPotions.reduce((sum, row) => sum + row.count, 0);
  const net = stats.yang - potionYang;
  return <div className="loot-session-balance" aria-label="Bilans sesji">
    <p className="loot-summary-line">Zabicia: <b>{fmt(stats.kills)}</b> · EXP: <b>{fmt(stats.exp)}</b> · Yang z potworów: <b>{fmt(stats.yang)}</b></p>
    {potions > 0 && <p className="loot-summary-line">Mikstury: <b>{fmt(potions)}</b> szt. · koszt ≈ <b>{fmt(potionYang)}</b> Yang · bilans: <b>{net >= 0 ? '+' : '−'}{fmt(Math.abs(net))}</b> Yang (bez sprzedaży łupów)</p>}
    {potions > 0 && net < 0 && <p className="notice tiny">Uwaga: mikstury kosztowały więcej, niż dało polowanie. Rozważ lepszy ekwipunek, ulepszenia lub łatwiejszy cel — albo wyłącz automatyczne mikstury.</p>}
  </div>;
}
