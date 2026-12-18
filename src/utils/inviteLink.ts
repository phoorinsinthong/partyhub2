const ROOM_CODE_RE = /^[A-Z0-9]{4,6}$/;

/**
 * Builds a shareable Invite Link (`<origin><pathname>#/?join=<CODE>`) that
 * works with React Router's HashRouter on GitHub Pages and local dev.
 */
export function buildInviteUrl(
  roomId: string,
  origin: string = window.location.origin,
  pathname: string = window.location.pathname
): string {
  const code = roomId.trim().toUpperCase();
  return `${origin}${pathname}#/?join=${encodeURIComponent(code)}`;
}

/**
 * Parses and normalizes the `join` query param from a URL search string.
 * Returns null if missing or invalid (must be 4–6 uppercase alphanumeric chars).
 */
export function parseInviteCode(search: string): string | null {
  const params = new URLSearchParams(search);
  const raw = params.get('join');
  if (!raw) return null;
  const normalized = raw.trim().toUpperCase();
  return ROOM_CODE_RE.test(normalized) ? normalized : null;
}
