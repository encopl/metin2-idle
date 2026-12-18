// Audyt UX Safari/iOS (18.12.2026): reguły CSS, które chronią przed regresją na iPhonie.
// @ts-ignore -- node:fs bez @types/node; testy uruchamia Vitest w Node.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/style.css', 'utf8') as string;

describe('CSS pod iPhone/Safari', () => {
  it('body nie wymusza minimalnej szerokości (brak przewijania poziomego przy 320 px)', () => {
    expect(css).not.toMatch(/body\{[^}]*min-width:320px/);
    expect(css).toMatch(/\.app-shell\{overflow-x:clip\}/);
  });
  it('pola formularza mają co najmniej 16 px (Safari nie powiększa strony przy fokusie)', () => {
    expect(css).toMatch(/input:not\(\[type=checkbox\]\):not\(\[type=radio\]\):not\(\[type=file\]\),select,textarea\{font-size:16px!important\}/);
  });
  it('najmniejsze etykiety i zakładki mają co najmniej 10 px', () => {
    expect(css).toMatch(/\.tabs button\{font-size:10px;min-height:52px/);
    expect(css).toMatch(/footer\{font-size:10px\}/);
  });
  it('wysokość ekranu uwzględnia pasek Safari (dvh)', () => {
    expect(css).toContain('min-height:100dvh');
  });
});

describe('regresja: łamanie tekstu w kartach', () => {
  it('karty z elementami flex nie używają overflow-wrap:anywhere (ściskało nazwy łupów do jednej litery)', () => {
    expect(css).not.toMatch(/\.boss-row,\.story-card,\.guidance-item,\.notice\{overflow-wrap:anywhere/);
    expect(css).toContain('.boss-row,.story-card,.guidance-item,.notice{overflow-wrap:break-word}');
  });
});
