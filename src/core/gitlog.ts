import { execFileSync } from 'node:child_process';

export interface ParsedCommit {
  hash: string;
  author: string;
  email: string;
  date: string;
  subject: string;
  type: string | null;
  scope: string | null;
  breaking: boolean;
  body: string;
}

const UNIT = '\x1f';
const RECORD = '\x1e';

export const GIT_LOG_FORMAT = `%H${UNIT}%an${UNIT}%ae${UNIT}%aI${UNIT}%B${RECORD}`;

export function parseGitLog(raw: string): ParsedCommit[] {
  const commits: ParsedCommit[] = [];
  for (const record of raw.split(RECORD)) {
    const trimmed = record.trim();
    if (!trimmed) continue;
    const parts = trimmed.split(UNIT);
    if (parts.length < 5) continue;
    const [hash, author, email, date, ...bodyParts] = parts;
    const body = bodyParts.join(UNIT).trim();
    const subject = body.split('\n')[0]?.trim() ?? '';
    const rest = body.split('\n').slice(1).join('\n').trim();
    const m = subject.match(/^([a-zA-Z]+)(?:\(([^)]+)\))?(!)?:\s*(.*)$/);
    let type: string | null = null;
    let scope: string | null = null;
    let breaking = false;
    let cleanSubject = subject;
    if (m) {
      type = m[1].toLowerCase();
      scope = m[2]?.trim() || null;
      breaking = m[3] === '!';
      cleanSubject = m[4].trim();
    }
    if (/^BREAKING[ -]CHANGE:/m.test(rest) || /^BREAKING[ -]CHANGE:/m.test(body)) {
      breaking = true;
    }
    commits.push({
      hash,
      author,
      email,
      date,
      subject: cleanSubject,
      type,
      scope,
      breaking,
      body: rest || body,
    });
  }
  return commits;
}

export function gitLog(opts: { fromRef?: string; toRef?: string; cwd?: string } = {}): ParsedCommit[] {
  const args = ['log', `--pretty=format:${GIT_LOG_FORMAT}`];
  if (opts.fromRef && opts.toRef) args.push(`${opts.fromRef}..${opts.toRef}`);
  else if (opts.fromRef) args.push(`${opts.fromRef}..HEAD`);
  else if (opts.toRef) args.push(opts.toRef);
  const raw = execFileSync('git', args, { cwd: opts.cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return parseGitLog(raw);
}
