/** Nazwy-zaślepki z mob_proto (np. „????”, „NoNAme”) nie są prawdziwymi celami do polecania graczowi. */
export function isMobNameUsable(name: string | null | undefined): boolean {
  if (typeof name !== 'string' || !name.trim()) return false;
  const normalized = name.trim();
  if (/^no.?name$/i.test(normalized)) return false;
  if (/^\?+(?:\s+\?+)*$/.test(normalized)) return false;
  if (/^[.·]\s*\d+(?:\s+\d+)+$/.test(normalized)) return false;
  return true;
}
