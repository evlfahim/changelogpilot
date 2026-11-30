import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

export interface IssueRef {
  number: number;
  title: string;
  url?: string;
  state?: string;
}

export interface NotesEntry {
  text: string;
  refs: string[]; // commit hashes / issue numbers mentioned
  section?: string; // explicit section hint (e.g. from heading or "section: Fixed")
}

export interface ImporterConfig {
  fromRef?: string;
  toRef?: string;
  groups?: string[];
  typeGroups?: Record<string, string>;
  templates?: Record<string, string>;
  issuesFile?: string;
  notesFile?: string;
}

export function loadConfig(cwd: string): ImporterConfig {
  const path = join(cwd, '.changelogpilot.json');
  if (!existsSync(path)) return {};
  const raw = JSON.parse(readFileSync(path, 'utf8'));
  return {
    fromRef: raw.fromRef ?? raw.from ?? undefined,
    toRef: raw.toRef ?? raw.to ?? undefined,
    groups: Array.isArray(raw.groups) ? raw.groups : undefined,
    typeGroups: raw.typeGroups && typeof raw.typeGroups === 'object' ? raw.typeGroups : undefined,
    templates: raw.templates && typeof raw.templates === 'object' ? raw.templates : undefined,
    issuesFile: raw.issuesFile ?? '.issues.json',
    notesFile: raw.notesFile ?? '.changelog-notes.md'
  };
}

export function loadIssuesFile(cwd: string, file = '.issues.json'): IssueRef[] {
  const path = join(cwd, file);
  if (!existsSync(path)) return [];
  const raw = JSON.parse(readFileSync(path, 'utf8'));
  const arr = Array.isArray(raw) ? raw : raw.issues ?? [];
  return arr.map((i: any) => ({
    number: Number(i.number ?? i.issue ?? i.id),
    title: String(i.title ?? i.name ?? ''),
    url: i.url,
    state: i.state
  })).filter((i: IssueRef) => Number.isFinite(i.number));
}

export function loadIssuesGh(cwd: string): IssueRef[] {
  try {
    const out = execFileSync('gh', ['issue', 'list', '--state', 'all', '--limit', '100', '--json', 'number,title,url,state'], {
      cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']
    });
    const arr = JSON.parse(out);
    return (Array.isArray(arr) ? arr : []).map((i: any) => ({
      number: Number(i.number), title: String(i.title ?? ''), url: i.url, state: i.state
    })).filter((i: IssueRef) => Number.isFinite(i.number));
  } catch {
    return [];
  }
}

export function loadIssues(cwd: string, opts: { issuesFile?: string; useGh?: boolean } = {}): IssueRef[] {
  const fileIssues = loadIssuesFile(cwd, opts.issuesFile ?? '.issues.json');
  if (fileIssues.length > 0) return fileIssues;
  if (opts.useGh) return loadIssuesGh(cwd);
  return [];
}

const KNOWN_SECTIONS = ['breaking', 'added', 'changed', 'fixed', 'removed', 'security', 'performance', 'deprecated'];

export function parseNotes(raw: string): NotesEntry[] {
  const entries: NotesEntry[] = [];
  let current: NotesEntry | null = null;
  for (const line of raw.split(/\r?\n/)) {
    const heading = line.match(/^#{1,6}\s+(.*)$/);
    if (heading) {
      if (current) entries.push(current);
      const h = heading[1].trim();
      if (KNOWN_SECTIONS.includes(h.toLowerCase())) {
        // heading is an explicit section hint, not note text
        current = { text: '', refs: [], section: h };
      } else {
        current = { text: h, refs: [] };
      }
      continue;
    }
    if (!current) current = { text: '', refs: [] };
    const trimmed = line.trim();
    if (!trimmed) continue;
    // explicit hint: "section: Fixed" or "[section: Fixed]"
    const hint = trimmed.match(/^(?:\[)?(?:section|group):\s*([^\]\n]+)\]?$/i);
    if (hint && !current.text) {
      current.section = hint[1].trim();
      continue;
    }
    current.text = current.text ? `${current.text}\n${trimmed}` : trimmed;
  }
  if (current && (current.text || current.section)) entries.push(current);
  // extract refs (#123, abc1234) from text
  for (const e of entries) {
    const refs = new Set<string>();
    for (const m of e.text.matchAll(/#(\d+)/g)) refs.add(`#${m[1]}`);
    for (const m of e.text.matchAll(/\b([0-9a-f]{7,40})\b/g)) refs.add(m[1]);
    e.refs = [...refs];
  }
  return entries;
}

export function loadNotes(cwd: string, file = '.changelog-notes.md'): NotesEntry[] {
  const path = join(cwd, file);
  if (!existsSync(path)) return [];
  return parseNotes(readFileSync(path, 'utf8'));
}

export interface MergedItem {
  text: string;
  source: 'commit' | 'issue' | 'note';
  refs: string[];
}

export function mergeEvidence(commits: { hash: string; subject: string }[], issues: IssueRef[], notes: NotesEntry[]): MergedItem[] {
  const items: MergedItem[] = [];
  const issueByNum = new Map(issues.map(i => [i.number, i]));
  for (const c of commits) {
    const refs: string[] = [c.hash.slice(0, 7)];
    // attach issues mentioned in subject/body via #N
    const mentioned = c.subject.match(/#(\d+)/g) ?? [];
    for (const m of mentioned) {
      const n = Number(m.slice(1));
      if (issueByNum.has(n)) refs.push(`#${n}`);
    }
    items.push({ text: c.subject, source: 'commit', refs });
  }
  for (const i of issues) {
    items.push({ text: i.title, source: 'issue', refs: [`#${i.number}`] });
  }
  for (const n of notes) {
    items.push({ text: n.text, source: 'note', refs: n.refs });
  }
  return items;
}
