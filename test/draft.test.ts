import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseGitLog } from '../src/core/gitlog.js';
import { draftFromEvidence, renderDraftMarkdown, groupForCommit } from '../src/core/draft.js';

const fixture = readFileSync('test/fixtures/gitlog.txt', 'utf8');
const commits = parseGitLog(fixture);

describe('groupForCommit', () => {
  it('maps feat->Added, fix->Fixed, breaking->Breaking', () => {
    expect(groupForCommit(commits[0])).toBe('Breaking'); // feat + BREAKING CHANGE
    expect(groupForCommit(commits[1])).toBe('Fixed');
    expect(groupForCommit(commits[2])).toBe('Changed');
    expect(groupForCommit(commits[3])).toBe('Breaking');
  });
});

describe('draftFromEvidence', () => {
  it('groups commits into sections with evidence refs', () => {
    const d = draftFromEvidence({ version: 'v1.2.0', commits });
    const names = d.sections.map(s => s.name);
    expect(names).toContain('Breaking');
    expect(names).toContain('Fixed');
    expect(names).toContain('Changed');
    const breaking = d.sections.find(s => s.name === 'Breaking')!;
    expect(breaking.items.length).toBe(2);
    expect(breaking.items[0].refs[0]).toBe('aaa1111');
  });

  it('attaches issues mentioned in subjects and adds unreferenced issues', () => {
    const withIssue = [{ ...commits[1], subject: 'fix crash #7' }];
    const d = draftFromEvidence({
      version: 'v1.2.0',
      commits: withIssue,
      issues: [{ number: 7, title: 'Crash on empty state' }, { number: 9, title: 'Unrelated issue' }]
    });
    const fixed = d.sections.find(s => s.name === 'Fixed')!;
    expect(fixed.items[0].refs).toContain('#7');
    const added = d.sections.find(s => s.name === 'Added');
    expect(added?.items.some(i => i.text === 'Unrelated issue')).toBe(true);
  });

  it('merges notes into Changed section', () => {
    const d = draftFromEvidence({
      version: 'v1.2.0',
      commits: [],
      notes: [{ text: 'Manual note about release', refs: ['#5'] }]
    });
    const changed = d.sections.find(s => s.name === 'Changed');
    expect(changed?.items.some(i => i.text.includes('Manual note'))).toBe(true);
  });

  it('renders markdown with version header and refs', () => {
    const d = draftFromEvidence({ version: 'v1.2.0', commits });
    const md = renderDraftMarkdown(d);
    expect(md).toContain('# v1.2.0');
    expect(md).toContain('## Breaking');
    expect(md).toContain('aaa1111');
  });
});

describe('note section mapping', () => {
  it('maps notes by keyword to sections', () => {
    const d = draftFromEvidence({
      version: 'v1',
      commits: [],
      notes: [
        { text: 'Added OAuth login', refs: [] },
        { text: 'Fixed crash on startup', refs: [] },
        { text: 'Breaking: config format changed', refs: [] },
        { text: 'Random note', refs: [] },
      ]
    });
    expect(d.sections.find(s => s.name === 'Added')?.items.some(i => i.text.includes('OAuth'))).toBe(true);
    expect(d.sections.find(s => s.name === 'Fixed')?.items.some(i => i.text.includes('crash'))).toBe(true);
    expect(d.sections.find(s => s.name === 'Breaking')?.items.some(i => i.text.includes('Breaking'))).toBe(true);
    expect(d.sections.find(s => s.name === 'Changed')?.items.some(i => i.text.includes('Random'))).toBe(true);
  });

  it('honors explicit section hints', () => {
    const d = draftFromEvidence({
      version: 'v1',
      commits: [],
      notes: [{ text: 'Some note', refs: [], section: 'Fixed' }]
    });
    expect(d.sections.find(s => s.name === 'Fixed')?.items.some(i => i.text.includes('Some note'))).toBe(true);
  });
});
