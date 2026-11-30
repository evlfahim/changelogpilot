import { describe, it, expect } from 'vitest';
import { checkEvidence, renderEvidenceWarnings } from '../src/core/evidence.js';
import type { ParsedCommit } from '../src/core/gitlog.js';

function commit(hash: string, subject: string): ParsedCommit {
  return { hash, author: 'a', email: 'a@x', date: '2026-01-01', subject, type: 'feat', scope: null, breaking: false, body: '' };
}

describe('checkEvidence', () => {
  it('warns on commits with no issue or note', () => {
    const commits = [commit('abc1234567890', 'add thing'), commit('def4567890123', 'fix bug #12')];
    const issues = [{ number: 12, title: 'bug' }];
    const warnings = checkEvidence(commits, issues, []);
    expect(warnings).toHaveLength(1);
    expect(warnings[0].hash).toBe('abc1234');
  });

  it('accepts commits referenced by notes', () => {
    const commits = [commit('abc1234567890', 'add thing')];
    const notes = [{ text: 'note', refs: ['abc1234'] }];
    expect(checkEvidence(commits, [], notes)).toHaveLength(0);
  });

  it('renders warnings', () => {
    const out = renderEvidenceWarnings([{ hash: 'abc1234', subject: 'x', reason: 'no linked issue or note' }]);
    expect(out).toContain('abc1234');
    expect(out).toContain('no linked issue or note');
  });
});
