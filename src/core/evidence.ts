import type { ParsedCommit } from './gitlog.js';
import type { IssueRef, NotesEntry } from './importer.js';

export interface EvidenceWarning {
  hash: string;
  subject: string;
  reason: string;
}

const STOPWORDS = new Set(['the','a','an','and','or','of','to','in','on','for','with','is','are','was','were','be','by','at','from','it','its','this','that','as','into','over','after','before','fix','fixes','fixed','add','adds','added','update','updates','updated','change','changes','changed','remove','removes','removed']);

function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter(t => t.length >= 3 && !STOPWORDS.has(t));
}

function jaccard(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0;
  const sa = new Set(a), sb = new Set(b);
  let inter = 0;
  for (const t of sa) if (sb.has(t)) inter++;
  const union = new Set([...sa, ...sb]).size;
  return union ? inter / union : 0;
}

/** Issue numbers mentioned in a note's text or refs. */
function noteIssueNumbers(n: NotesEntry): Set<number> {
  const nums = new Set<number>();
  for (const m of n.text.matchAll(/#(\d+)/g)) nums.add(Number(m[1]));
  for (const r of n.refs) {
    const m = r.match(/^#(\d+)$/);
    if (m) nums.add(Number(m[1]));
  }
  return nums;
}

/**
 * Decide whether a commit is evidenced by any issue or note.
 * Matching rules (any one suffices):
 *  - commit subject mentions an issue number that exists
 *  - a note references the commit hash (full or prefix)
 *  - a note mentions an issue number the commit also mentions
 *  - a note's text fuzzy-matches the commit subject (Jaccard >= 0.3)
 *  - the commit subject fuzzy-matches an issue title (Jaccard >= 0.3)
 *  - a note mentions an issue number whose title fuzzy-matches the commit subject
 */
export function commitEvidence(commit: ParsedCommit, issues: IssueRef[], notes: NotesEntry[]): { evidenced: boolean; via: string[] } {
  const via: string[] = [];
  const issueByNum = new Map(issues.map(i => [i.number, i]));
  const mentioned = (commit.subject.match(/#(\d+)/g) ?? []).map(m => Number(m.slice(1)));
  const mentionedSet = new Set(mentioned);

  for (const n of mentioned) {
    if (issueByNum.has(n)) via.push(`issue #${n}`);
  }

  const short = commit.hash.slice(0, 7);
  const subjTokens = tokenize(commit.subject);

  for (const n of notes) {
    const refs = n.refs;
    if (refs.some(r => r === short || r === commit.hash || commit.hash.startsWith(r))) {
      via.push('note (hash)');
      continue;
    }
    const noteNums = noteIssueNumbers(n);
    for (const num of noteNums) {
      if (mentionedSet.has(num)) { via.push(`note (issue #${num})`); break; }
    }
    if (jaccard(subjTokens, tokenize(n.text)) >= 0.3) via.push('note (subject match)');
    for (const num of noteNums) {
      const issue = issueByNum.get(num);
      if (issue && jaccard(subjTokens, tokenize(issue.title)) >= 0.3) {
        via.push(`note+issue #${num} (title match)`);
        break;
      }
    }
  }

  for (const issue of issues) {
    if (jaccard(subjTokens, tokenize(issue.title)) >= 0.3) via.push(`issue #${issue.number} (title match)`);
  }

  return { evidenced: via.length > 0, via: [...new Set(via)] };
}

export function checkEvidence(commits: ParsedCommit[], issues: IssueRef[], notes: NotesEntry[]): EvidenceWarning[] {
  const warnings: EvidenceWarning[] = [];
  for (const c of commits) {
    const { evidenced } = commitEvidence(c, issues, notes);
    if (!evidenced) {
      warnings.push({ hash: c.hash.slice(0, 7), subject: c.subject, reason: 'no linked issue or note' });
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
