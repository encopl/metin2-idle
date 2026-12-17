import { Component, type ErrorInfo, type ReactNode } from 'react';
import { describeStartupError } from './ErrorBoundary.logic';

interface State { error: string | null }

// Zapobiega "czarnemu ekranowi": zamiast pustej strony pokazuje komunikat i bezpieczne akcje naprawcze.
// Żadna akcja nie usuwa zapisu postaci (IndexedDB); czyszczone są wyłącznie cache Service Workera.
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };
  static getDerivedStateFromError(error: unknown): State { return { error: describeStartupError(error) }; }
  componentDidCatch(error: unknown, info: ErrorInfo) { console.error('Błąd aplikacji', error, info.componentStack); }

  private refreshCaches = async () => {
    try {
      const regs = await navigator.serviceWorker?.getRegistrations?.();
      await Promise.all((regs ?? []).map(r => r.unregister()));
      const keys = await globalThis.caches?.keys?.();
      await Promise.all((keys ?? []).map(k => globalThis.caches.delete(k)));
    } catch (e) { console.error(e); }
    location.reload();
  };

  render() {
    if (this.state.error === null) return this.props.children;
    return (
      <div style={{ maxWidth: 520, margin: '0 auto', padding: '40px 18px', color: '#eee9df', fontFamily: 'system-ui,sans-serif' }} role="alert">
        <h1 style={{ fontSize: 22 }}>Aplikacja napotkała błąd</h1>
        <p style={{ color: '#aaa7a4', lineHeight: 1.6 }}>Twój zapis postaci nie został usunięty. Spróbuj odświeżyć stronę lub wyczyścić pamięć podręczną aplikacji.</p>
        <pre style={{ whiteSpace: 'pre-wrap', background: '#111218', padding: 12, borderRadius: 8, fontSize: 12 }}>{this.state.error}</pre>
        <button className="primary-button" onClick={() => location.reload()}>Odśwież</button>
        <button className="secondary-button" onClick={this.refreshCaches}>Wyczyść cache aplikacji i odśwież</button>
      </div>
    );
  }
}
