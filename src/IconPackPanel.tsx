import { useState, useSyncExternalStore } from 'react';
import { clearIconPack, iconPackSize, iconPackVersion, importIconPack, subscribeIconPack } from './game/iconPack';

/** Wczytanie oryginalnych ikon z własnego klienta gracza (tylko na tym urządzeniu). */
export function IconPackPanel() {
  useSyncExternalStore(subscribeIconPack, iconPackVersion, iconPackVersion);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const count = iconPackSize();

  const onFiles = async (list: FileList | null) => {
    if (!list?.length) return;
    setBusy(true);
    setStatus('Wczytywanie…');
    try {
      const result = await importIconPack([...list], (done, total) => setStatus(`Przetwarzanie grafik: ${done} / ${total}`));
      setStatus(`Wczytano ${result.images} grafik${result.skipped ? ` (pominięto ${result.skipped} nieczytelnych)` : ''}. Przypisane do przedmiotów: ${result.mapped}${result.itemList ? ' · użyto item_list.txt' : ' · bez item_list.txt (dopasowanie po nazwie pliku, np. 00010.tga → VNUM 10)'}.`);
    } catch (error) {
      setStatus(`Nie udało się wczytać: ${error instanceof Error ? error.message : String(error)}`);
    } finally { setBusy(false); }
  };

  return <div className="icon-pack-panel">
    <div className="section-kicker spaced">GRAFIKI PRZEDMIOTÓW</div>
    <p className="muted tiny">Oryginalne ikony przedmiotów ładują się automatycznie z M2 IconDB (m2icondb.com), a gdy jej brakuje — z oficjalnej Wiki Metin2 (wymaga internetu przy pierwszym wyświetleniu; potem są w pamięci przeglądarki). Opcjonalnie możesz podmienić je ikonami z własnego klienta: folder <b>icon/item</b> spakowany do .zip (na iPhonie: Pliki → przytrzymaj folder → Kompresuj) oraz najlepiej plik <b>item_list.txt</b> z katalogu locale (w tym samym zipie albo osobno). Obsługiwane: .tga, .png, .jpg. Grafiki zapisują się tylko na tym urządzeniu — nie trafiają do eksportu zapisu ani do repozytorium. Przedmioty bez grafiki pokazują ikonę zastępczą.</p>
    <p className="tiny">{count ? `Wczytane grafiki: ${count.toLocaleString('pl-PL')}` : 'Brak własnych grafik — używane są ikony z M2 IconDB.'}</p>
    <label className={`secondary-button file-button${busy ? ' is-disabled' : ''}`}>{count ? 'Dodaj / podmień grafiki' : 'Wczytaj grafiki (.zip, .tga, .png, item_list.txt)'}<input type="file" multiple disabled={busy} accept=".zip,.tga,.png,.jpg,.jpeg,.webp,.txt,application/zip,image/*,text/plain" onChange={event => { void onFiles(event.target.files); event.target.value = ''; }} /></label>
    {count ? <button className="secondary-button" disabled={busy} onClick={() => { if (window.confirm('Usunąć wczytane grafiki z tego urządzenia?')) void clearIconPack().then(() => setStatus('Usunięto grafiki.')); }}>Usuń wczytane grafiki</button> : null}
    {status && <p className="tiny" role="status">{status}</p>}
  </div>;
}
