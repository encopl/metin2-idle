// Zgodność ze starszym Safari/iOS: crypto.randomUUID istnieje dopiero od Safari 15.4 i tylko w bezpiecznym kontekście.
// Generator korzysta z crypto.getRandomValues, a gdy go brak, z Math.random (identyfikatory lokalne, nie kryptograficzne).
type CryptoLike = { randomUUID?: () => string; getRandomValues?: <T extends ArrayBufferView | null>(array: T) => T };

export function fallbackRandomUUID(cryptoLike?: CryptoLike): string {
  const bytes = new Uint8Array(16);
  if (cryptoLike?.getRandomValues) cryptoLike.getRandomValues(bytes);
  else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0'));
  return `${hex.slice(0, 4).join('')}-${hex.slice(4, 6).join('')}-${hex.slice(6, 8).join('')}-${hex.slice(8, 10).join('')}-${hex.slice(10).join('')}`;
}

export function installRandomUUIDFallback(scope: { crypto?: CryptoLike } = globalThis as unknown as { crypto?: CryptoLike }): boolean {
  const existing = scope.crypto;
  if (existing && typeof existing.randomUUID === 'function') return false;
  const target: CryptoLike = existing ?? {};
  target.randomUUID = () => fallbackRandomUUID(target);
  if (!existing) {
    try { Object.defineProperty(scope, 'crypto', { value: target, configurable: true }); } catch { return false; }
  }
  return true;
}
