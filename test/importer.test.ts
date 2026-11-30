import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadConfig, loadIssuesFile, parseNotes, loadNotes, mergeEvidence } from '../src/core/importer.js';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'cp-imp-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

describe('loadConfig', () => {
  it('returns empty config when file missing', () => {
    expect(loadConfig(dir)).toEqual({});
  });
  it('reads refs, groups, templates', () => {
    writeFileSync(join(dir, '.changelogpilot.json'), JSON.stringify({ fromRef: 'v1.0.0', toRef: 'HEAD', groups: ['Added'], templates: { Added: '{{text}}' } }));
    const c = loadConfig(dir);
    expect(c.fromRef).toBe('v1.0.0');
    expect(c.toRef).toBe('HEAD');
    expect(c.groups).toEqual(['Added']);
    expect(c.templates?.Added).toBe('{{text}}');
  });
});

describe('loadIssuesFile', () => {
  it('returns [] when missing', () => {
    expect(loadIssuesFile(dir)).toEqual([]);
  });
  it('parses array and object forms', () => {
    writeFileSync(join(dir, '.issues.json'), JSON.stringify([{ number: 1, title: 'Bug' }]));
    expect(loadIssuesFile(dir)).toEqual([{ number: 1, title: 'Bug', url: undefined, state: undefined }]);
    writeFileSync(join(dir, '.issues.json'), JSON.stringify({ issues: [{ number: 2, title: 'Feat', url: 'https://x' }] }));
    expect(loadIssuesFile(dir)[0].title).toBe('Feat');
  });
});

describe('parseNotes', () => {
  it('parses headings and extracts refs', () => {
    const notes = parseNotes('## Added\nOAuth login #42\n\n## Fixed\nCrash on startup abc1234');
    expect(notes).toHaveLength(2);
    expect(notes[0].text).toContain('OAuth login');
    expect(notes[0].refs).toContain('#42');
    expect(notes[1].refs).toContain('abc1234');
  });
});

describe('loadNotes', () => {
  it('returns [] when missing', () => {
    expect(loadNotes(dir)).toEqual([]);
  });
});

describe('mergeEvidence', () => {
  it('merges commits, issues and notes with refs', () => {
    const items = mergeEvidence(
      [{ hash: 'aaa11111111111111111111111111111111111111', subject: 'add OAuth login #42' }],
      [{ number: 42, title: 'OAuth issue' }],
      [{ text: 'Big release note #42', refs: ['#42'] }]
    );
    expect(items).toHaveLength(3);
    expect(items[0].refs).toContain('aaa1111');
    expect(items[0].refs).toContain('#42');
    expect(items[1].source).toBe('issue');
    expect(items[2].source).toBe('note');
  });
});

describe('parseNotes section hints', () => {
  it('treats known headings as section hints', () => {
    const notes = parseNotes('## Fixed\nCrash on startup #1');
    expect(notes).toHaveLength(1);
    expect(notes[0].section).toBe('Fixed');
    expect(notes[0].text).toContain('Crash');
  });
  it('parses explicit "section: X" hint lines', () => {
    const notes = parseNotes('section: Added\nNew OAuth flow');
    expect(notes[0].section).toBe('Added');
    expect(notes[0].text).toContain('OAuth');
  });
});
