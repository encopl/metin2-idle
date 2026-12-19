// Koło Smoczej Alchemii — oryginalna grafika okna z Metin2, a w kolorowych gniazdach założone Smocze Kamienie.
import type { ReactNode } from 'react';
import type { DragonSoulType } from './game/dragonSoulApplies';

/** Gniazdo koła: kolor ramki w oryginalnym oknie → rodzaj kamienia. Środek gniazda w % grafiki 842 × 709. */
export const ALCHEMY_WHEEL_SLOTS: readonly { type: DragonSoulType | null; color: string; x: number; y: number }[] = [
  { type: 'diamond', color: 'biały', x: 37.4, y: 17.5 },
  { type: null, color: 'fioletowy (Ametyst — brak w grze)', x: 62.1, y: 17.5 },
  { type: 'ruby', color: 'czerwony', x: 20.7, y: 41.2 },
  { type: 'onyx', color: 'czarny', x: 78.4, y: 41.2 },
  { type: 'jade', color: 'zielony', x: 26.4, y: 71.8 },
  { type: 'garnet', color: 'pomarańczowy', x: 72.7, y: 71.8 },
  { type: 'sapphire', color: 'niebieski', x: 49.6, y: 85.0 }
];

export function AlchemyWheel({ renderSlot, caption }: { renderSlot: (type: DragonSoulType) => ReactNode; caption?: ReactNode }) {
  return <figure className="alchemy-wheel" aria-label="Koło Smoczej Alchemii">
    <div className="alchemy-wheel-title">Alchemia Smoczych Kamieni</div>
    <div className="alchemy-wheel-board">
      <img className="alchemy-wheel-bg" src="./art/ui/alchemy-wheel.webp" alt="" draggable={false} />
      {ALCHEMY_WHEEL_SLOTS.map(slot => slot.type
        ? <div key={slot.type} className="alchemy-wheel-slot" style={{ left: `${slot.x}%`, top: `${slot.y}%` }}>{renderSlot(slot.type)}</div>
        : <div key={slot.color} className="alchemy-wheel-slot locked" style={{ left: `${slot.x}%`, top: `${slot.y}%` }} title="Gniazdo niedostępne w grze" />)}
    </div>
    {caption ? <figcaption className="muted tiny">{caption}</figcaption> : null}
  </figure>;
}
