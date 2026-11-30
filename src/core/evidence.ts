import type { ParsedCommit } from './gitlog.js';
import type { IssueRef, NotesEntry } from './importer.js';

export interface EvidenceWarning {
  hash: string;
  subject: string;
  reason: string;
}

/**
 * Warn on commits that have no linked issue or author note.
 * A commit is "evidenced" if its subject mentions an issue (#N) that exists,
 * or a note references the commit hash (full or 7-char prefix).
 */
export function checkEvidence(commits: ParsedCommit[], issues: IssueRef[], notes: NotesEntry[]): EvidenceWarning[] {
  const issueNums = new Set(issues.map(i => i.number));
  const noteRefs = new Set<string>();
  for (const n of notes) for (const r of n.refs) noteRefs.add(r);

  const warnings: EvidenceWarning[] = [];
  for (const c of commits) {
    const mentioned = c.subject.match(/#(\d+)/g) ?? [];
    const hasIssue = mentioned.some(m => issueNums.has(Number(m.slice(1))));
    const short = c.hash.slice(0, 7);
    const hasNote = [...noteRefs].some(r => r === short || r === c.hash || c.hash.startsWith(r));
    if (!hasIssue && !hasNote) {
      warnings.push({ hash: short, subject: c.subject, reason: 'no linked issue or note' });
    }
  }
  return warnings;
}

export function renderEvidenceWarnings(warnings: EvidenceWarning[]): string {
  if (!warnings.length) return 'Evidence check: all commits have linked issues or notes.\n';
  const lines = [`Evidence check: ${warnings.length} commit(s) without issue/note evidence:`];
  for (const w of warnings) lines.push(`  - ${w.hash}  ${w.subject}  (${w.reason})`);
  return lines.join('\n') + '\n';
}
