import type { Draft } from './draft.js';
import { renderDraftMarkdown } from './draft.js';

export type ExportFormat = 'markdown' | 'github' | 'text';

export function renderExport(draft: Draft, format: ExportFormat = 'markdown'): string {
  if (format === 'markdown') return renderDraftMarkdown(draft);
  if (format === 'github') return renderGithub(draft);
  return renderText(draft);
}

function renderGithub(draft: Draft): string {
  // GitHub release notes: markdown with a release header and no trailing ungrouped noise
  const lines: string[] = [`## ${draft.version}`, ''];
  for (const s of draft.sections) {
    lines.push(`### ${s.name}`, '');
    for (const it of s.items) {
      const refs = it.refs.length ? ` (${it.refs.join(', ')})` : '';
      lines.push(`- ${it.text}${refs}`);
    }
    lines.push('');
  }
  if (draft.ungrouped.length) {
    lines.push('### Ungrouped', '');
    for (const it of draft.ungrouped) lines.push(`- ${it.text} (${it.refs.join(', ')})`);
    lines.push('');
  }
  return lines.join('\n');
}

function renderText(draft: Draft): string {
  const lines: string[] = [draft.version, '='.repeat(Math.max(draft.version.length, 4)), ''];
  for (const s of draft.sections) {
    lines.push(s.name.toUpperCase());
    lines.push('-'.repeat(s.name.length));
    for (const it of s.items) {
      const refs = it.refs.length ? ` [${it.refs.join(', ')}]` : '';
      lines.push(`* ${it.text}${refs}`);
    }
    lines.push('');
  }
  if (draft.ungrouped.length) {
    lines.push('UNGROUPED');
    for (const it of draft.ungrouped) lines.push(`* ${it.text} [${it.refs.join(', ')}]`);
    lines.push('');
  }
  return lines.join('\n');
}

export interface DiffResult {
  added: string[];
  removed: string[];
  unchanged: string[];
  same: boolean;
}

function normalize(lines: string[]): string[] {
  return lines.map(l => l.trim()).filter(l => l.length > 0);
}

export function diffAgainstExisting(draft: Draft, existing: string): DiffResult {
  const newLines = normalize(renderDraftMarkdown(draft).split(/\r?\n/));
  const oldLines = normalize(existing.split(/\r?\n/));
  const oldSet = new Set(oldLines);
  const newSet = new Set(newLines);
  const added = newLines.filter(l => !oldSet.has(l));
  const removed = oldLines.filter(l => !newSet.has(l));
  const unchanged = newLines.filter(l => oldSet.has(l));
  return { added, removed, unchanged, same: added.length === 0 && removed.length === 0 };
}

export function renderDiff(diff: DiffResult): string {
  if (diff.same) return 'No differences — draft matches existing CHANGELOG.md.\n';
  const lines: string[] = [];
  for (const l of diff.added) lines.push(`+ ${l}`);
  for (const l of diff.removed) lines.push(`- ${l}`);
  return lines.join('\n') + '\n';
}
