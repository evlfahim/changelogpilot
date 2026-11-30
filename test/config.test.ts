import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadConfig } from '../src/core/importer.js';
import { draftFromEvidence, renderDraftMarkdown } from '../src/core/draft.js';
import type { ParsedCommit } from '../src/core/gitlog.js';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'cp-cfg-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

const commit = (over: Partial<ParsedCommit>): ParsedCommit => ({
  hash: 'aaa11111111111111111111111111111111111111', author: 'a', email: 'a@x', date: '2026-01-01',
  subject: 'thing', type: 'feat', scope: null, breaking: false, body: '', ...over
});

describe('config file support', () => {
  it('loads typeGroups and templates', () => {
    writeFileSync(join(dir, '.changelogpilot.json'), JSON.stringify({
      fromRef: 'v1.0.0', toRef: 'HEAD', groups: ['Added', 'Fixed'],
      typeGroups: { feat: 'Added', chore: 'Fixed' },
      templates: { Added: '{{text}} [{{refs}}]' }
    }));
    const c = loadConfig(dir);
    expect(c.typeGroups).toEqual({ feat: 'Added', chore: 'Fixed' });
    expect(c.templates?.Added).toBe('{{text}} [{{refs}}]');
  });

  it('applies typeGroups and templates in draft', () => {
    const d = draftFromEvidence({
      version: 'v1.0.0',
      commits: [commit({ type: 'chore', subject: 'tidy' })],
      groups: ['Added', 'Fixed'],
      typeGroups: { chore: 'Fixed' },
      templates: { Fixed: '{{text}} ({{refs}})' }
    });
    const fixed = d.sections.find(s => s.name === 'Fixed');
    expect(fixed?.items[0].text).toBe('tidy');
    const md = renderDraftMarkdown(d);
    expect(md).toContain('tidy (aaa1111)');
  });
});
