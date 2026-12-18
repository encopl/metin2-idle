// @ts-ignore -- node:fs bez @types/node; testy uruchamia Vitest w Node.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APP_NAME, APP_VERSION } from './branding';

const read = (file: string) => readFileSync(file, 'utf8') as string;

describe('rebranding Stones Chronicles', () => {
  it('manifest PWA nosi nową nazwę i zachowuje adres startowy', () => {
    const manifest = JSON.parse(read('public/manifest.webmanifest'));
    expect(manifest.name).toBe(APP_NAME);
    expect(manifest.short_name).toBe(APP_NAME);
    expect(manifest.start_url).toBe('./');
    expect(manifest.scope).toBe('./');
    expect(JSON.stringify(manifest)).not.toMatch(/Metin2/i);
  });

  it('index.html ma nowy tytuł i nazwę aplikacji na iOS', () => {
    const html = read('index.html');
    expect(html).toContain(`<title>${APP_NAME}</title>`);
    expect(html).toContain(`name="apple-mobile-web-app-title" content="${APP_NAME}"`);
    expect(html).not.toMatch(/Metin2 Idle/);
  });

  it('nagłówek i stopka aplikacji nie pokazują starej nazwy', () => {
    const app = read('src/App.tsx');
    expect(app).toContain('STONES <span>CHRONICLES</span>');
    expect(app).not.toMatch(/METIN2 <span>IDLE<\/span>|METIN2 IDLE/);
  });

  it('wersja w stopce odpowiada package.json', () => {
    expect(JSON.parse(read('package.json')).version).toBe(APP_VERSION);
  });

  it('techniczne identyfikatory zapisów pozostają bez zmian (zgodność starych postaci)', () => {
    expect(read('src/database/db.ts')).toContain("super('metin2-idle-local')");
    expect(read('src/database/save.ts')).toContain("format: 'metin2-idle-save'");
    expect(read('public/service-worker.js')).toMatch(/const CACHE = 'metin2-idle-shell-v\d+'/);
  });
});
