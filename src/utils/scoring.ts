/**
 * Shared Winners utilities for score-based games (Quiz, Math Race, Drawing, Taboo, Insider).
 * Everyone tied at the highest positive score shares the win.
 */
export function getSharedWinners(scores: Record<string, unknown> | undefined | null): string[] {
  if (!scores) return [];
  const entries = Object.entries(scores).map(([name, val]) => [name, Number(val) || 0] as const);
  const maxScore = entries.reduce((max, [, s]) => (s > max ? s : max), 0);
  if (maxScore <= 0) return [];
  return entries.filter(([, s]) => s === maxScore).map(([name]) => name);
}

export function isSharedWinner(
  scores: Record<string, unknown> | undefined | null,
  nickname: string | null | undefined
): boolean {
  if (!nickname) return false;
  return getSharedWinners(scores).includes(nickname);
}
