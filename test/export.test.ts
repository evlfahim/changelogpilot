import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseGitLog } from '../src/core/gitlog.js';
import { draftFromEvidence } from '../src/core/draft.js';
import { renderExport, diffAgainstExisting, renderDiff } from '../src/core/export.js';

const fixture = readFileSync('test/fixtures/gitlog.txt', 'utf8');
const commits = parseGitLog(fixture);
const draft = draftFromEvidence({ version: 'v1.2.0', commits });

describe('renderExport', () => {
  it('renders markdown', () => {
    const md = renderExport(draft, 'markdown');
    expect(md).toContain('# v1.2.0');
    expect(md).toContain('## Breaking');
  });
  it('renders github release notes', () => {
    const gh = renderExport(draft, 'github');
    expect(gh).toContain('## v1.2.0');
    expect(gh).toContain('### Breaking');
  });
  it('renders plain text', () => {
    const txt = renderExport(draft, 'text');
    expect(txt).toContain('v1.2.0');
    expect(txt).toContain('BREAKING');
  });
});

describe('diffAgainstExisting', () => {
  it('reports no diff when identical', () => {
    const md = renderExport(draft, 'markdown');
    const d = diffAgainstExisting(draft, md);
    expect(d.same).toBe(true);
  });
  it('reports added/removed lines', () => {
    const d = diffAgainstExisting(draft, '# old\n- stale line\n');
    expect(d.same).toBe(false);
    expect(d.removed).toContain('- stale line');
    expect(d.added.length).toBeGreaterThan(0);
  });
  it('renderDiff shows +/- lines', () => {
    const d = diffAgainstExisting(draft, '# old\n');
    const out = renderDiff(d);
    expect(out).toContain('+');
  });
});
