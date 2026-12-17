export function describeStartupError(error: unknown): string {
  if (error instanceof Error) return `${error.name}: ${error.message}`.slice(0, 400);
  try { return String(error).slice(0, 400); } catch { return 'Nieznany błąd'; }
}

