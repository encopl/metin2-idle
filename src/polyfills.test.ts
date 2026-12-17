import { describe, expect, it } from 'vitest';
import { fallbackRandomUUID, installRandomUUIDFallback } from './polyfills';
import { describeStartupError } from './ErrorBoundary.logic';

describe('zgodność ze starszym Safari', () => {
  it('generuje poprawny identyfikator UUID v4 z getRandomValues i bez niego', () => {
    const re = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    expect(fallbackRandomUUID()).toMatch(re);
    expect(fallbackRandomUUID({ getRandomValues: a => { (a as Uint8Array).fill(255); return a; } })).toMatch(re);
    expect(new Set(Array.from({ length: 50 }, () => fallbackRandomUUID())).size).toBe(50);
  });
  it('instaluje randomUUID tylko gdy go brakuje', () => {
    const scope: { crypto?: { randomUUID?: () => string } } = { crypto: {} };
    expect(installRandomUUIDFallback(scope)).toBe(true);
    expect(typeof scope.crypto!.randomUUID!()).toBe('string');
    const own = () => 'x';
    const ready = { crypto: { randomUUID: own } };
    expect(installRandomUUIDFallback(ready)).toBe(false);
    expect(ready.crypto.randomUUID).toBe(own);
  });
  it('opisuje błąd startowy bez rzucania wyjątku', () => {
    expect(describeStartupError(new TypeError('boom'))).toBe('TypeError: boom');
    expect(describeStartupError({ toString() { throw new Error('x'); } })).toBe('Nieznany błąd');
    expect(describeStartupError('tekst')).toBe('tekst');
  });
});
