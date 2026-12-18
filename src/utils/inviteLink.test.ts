import { describe, it, expect } from 'vitest';
import { buildInviteUrl, parseInviteCode } from './inviteLink';

describe('inviteLink', () => {
  it('builds a HashRouter-compatible invite URL with uppercase code', () => {
    expect(buildInviteUrl('abcd', 'https://example.github.io', '/partyhub2/')).toBe(
      'https://example.github.io/partyhub2/#/?join=ABCD'
    );
  });

  it('parses and normalizes valid 4-6 char invite codes', () => {
    expect(parseInviteCode('?join=ab12')).toBe('AB12');
    expect(parseInviteCode('?foo=1&join=%20xyz9%20')).toBe('XYZ9');
  });

  it('rejects missing or invalid invite codes', () => {
    expect(parseInviteCode('')).toBeNull();
    expect(parseInviteCode('?join=AB')).toBeNull();
    expect(parseInviteCode('?join=TOOLONG1')).toBeNull();
    expect(parseInviteCode('?join=AB$D')).toBeNull();
  });
});
