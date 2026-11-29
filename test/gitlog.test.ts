import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { parseGitLog } from '../src/core/gitlog.js';

const here = dirname(fileURLToPath(import.meta.url));
const fixture = readFileSync(join(here, 'fixtures', 'gitlog.txt'), 'utf8');

describe('parseGitLog', () => {
  const commits = parseGitLog(fixture);

  it('parses all records', () => {
    expect(commits).toHaveLength(4);
  });

  it('parses hash, author, email, date', () => {
    expect(commits[0].hash).toBe('aaa11111111111111111111111111111111111111');
    expect(commits[0].author).toBe('Alice Dev');
    expect(commits[0].email).toBe('alice@example.com');
    expect(commits[0].date).toBe('2026-11-01T10:00:00+00:00');
  });

  it('parses type and scope', () => {
    expect(commits[0].type).toBe('feat');
    expect(commits[0].scope).toBe('auth');
    expect(commits[1].type).toBe('fix');
    expect(commits[1].scope).toBe('ui');
  });

  it('detects breaking via ! and BREAKING CHANGE', () => {
    expect(commits[0].breaking).toBe(true);
    expect(commits[3].breaking).toBe(true);
    expect(commits[1].breaking).toBe(false);
    expect(commits[2].breaking).toBe(false);
  });

  it('strips type/scope from subject', () => {
    expect(commits[0].subject).toBe('add OAuth login');
    expect(commits[3].subject).toBe('drop Node 16 support');
  });

  it('handles commits without type', () => {
    expect(commits[2].type).toBe('chore');
    expect(commits[2].scope).toBeNull();
  });

  it('returns empty array for empty input', () => {
    expect(parseGitLog('')).toEqual([]);
  });
});
