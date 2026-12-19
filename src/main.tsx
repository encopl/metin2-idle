import './polyfills-install';
import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ErrorBoundary } from './ErrorBoundary';
import { loadIconPack, loadLocalIcons, loadWikiIcons } from './game/iconPack';
import './style.css';

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    try { navigator.serviceWorker.register('./service-worker.js').catch(console.error); } catch (e) { console.error(e); }
  });
}
void loadIconPack();
void loadWikiIcons();
void loadLocalIcons();
createRoot(document.getElementById('root')!).render(<React.StrictMode><ErrorBoundary><App /></ErrorBoundary></React.StrictMode>);
(window as unknown as { __m2idleBooted?: boolean }).__m2idleBooted = true;
