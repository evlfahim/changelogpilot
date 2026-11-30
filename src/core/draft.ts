import type { ParsedCommit } from './gitlog.js';
import type { IssueRef, NotesEntry, MergedItem } from './importer.js';
import { commitEvidence } from './evidence.js';

export const DEFAULT_GROUPS = ['Breaking', 'Added', 'Changed', 'Fixed'] as const;

const TYPE_TO_GROUP: Record<string, string> = {
  feat: 'Added',
  feature: 'Added',
  add: 'Added',
  fix: 'Fixed',
  bugfix: 'Fixed',
  fixup: 'Fixed',
  perf: 'Changed',
  refactor: 'Changed',
  refactoring: 'Changed',
  style: 'Changed',
  chore: 'Changed',
  docs: 'Changed',
  test: 'Changed',
  tests: 'Changed',
  build: 'Changed',
  ci: 'Changed',
  revert: 'Changed',
};

export interface DraftSection {
  name: string;
  items: { text: string; refs: string[]; source: string }[];
}

export interface Draft {
  version: string;
  sections: DraftSection[];
  ungrouped: { text: string; refs: string[]; source: string }[];
  templates?: Record<string, string>;
}

const NOTE_KEYWORD_TO_GROUP: [RegExp, string][] = [
  [/\b(breaking|major|incompatible)\b/i, 'Breaking'],
  [/\b(add|added|new|feature|introduce|support)\b/i, 'Added'],
  [/\b(fix|fixed|bug|hotfix|patch|resolve|repair)\b/i, 'Fixed'],
  [/\b(change|changed|update|improve|refactor|migrate|deprecate|remove|drop|upgrade|optimize)\b/i, 'Changed'],
];

export function groupForNote(n: NotesEntry, groups?: string[], typeGroups?: Record<string, string>): string {
  // explicit section hint wins
  if (n.section) {
    const target = groups?.find(g => g.toLowerCase() === n.section!.toLowerCase());
    if (target) return target;
    // normalize to known group name if it matches case-insensitively
    const known = ['Breaking', 'Added', 'Changed', 'Fixed'].find(g => g.toLowerCase() === n.section!.toLowerCase());
    if (known) return known;
    return n.section;
  }
  for (const [re, g] of NOTE_KEYWORD_TO_GROUP) {
    if (re.test(n.text)) return g;
  }
  return 'Changed';
}

export function groupForCommit(c: ParsedCommit, typeGroups?: Record<string, string>): string {
  if (c.breaking) return 'Breaking';
  if (c.type) {
    if (typeGroups && typeGroups[c.type]) return typeGroups[c.type];
    if (TYPE_TO_GROUP[c.type]) return TYPE_TO_GROUP[c.type];
  }
  return 'Changed';
}

export function draftFromEvidence(opts: {
  version: string;
  commits: ParsedCommit[];
  issues?: IssueRef[];
  notes?: NotesEntry[];
  groups?: string[];
  typeGroups?: Record<string, string>;
  templates?: Record<string, string>;
}): Draft {
  const groups = opts.groups && opts.groups.length ? opts.groups : [...DEFAULT_GROUPS];
  const typeGroups = opts.typeGroups;
  const sections: DraftSection[] = groups.map(g => ({ name: g, items: [] }));
  const byName = new Map(sections.map(s => [s.name, s]));
  const ungrouped: Draft['ungrouped'] = [];

  const issueByNum = new Map((opts.issues ?? []).map(i => [i.number, i]));

  for (const c of opts.commits) {
    const refs = [c.hash.slice(0, 7)];
    const mentioned = c.subject.match(/#(\d+)/g) ?? [];
    for (const m of mentioned) {
      const n = Number(m.slice(1));
      if (issueByNum.has(n)) refs.push(`#${n}`);
    }
    // fuzzy link: issue whose title matches the commit subject
    for (const issue of opts.issues ?? []) {
      const num = issue.number;
      if (refs.includes(`#${num}`)) continue;
      const { via } = commitEvidence(c, [issue], []);
      if (via.some(v => v.startsWith(`issue #${num}`))) refs.push(`#${num}`);
    }
    const scope = c.scope ? `(${c.scope}) ` : '';
    const text = `${scope}${c.subject}`;
    const g = groupForCommit(c, typeGroups);
    const target = byName.get(g) ?? byName.get('Changed') ?? sections[0];
    if (target) {
      target.items.push({ text, refs, source: 'commit' });
    } else {
      ungrouped.push({ text, refs, source: 'commit' });
    }
  }

  // issues not already referenced by a commit
  const referenced = new Set<number>();
  for (const s of sections) for (const it of s.items) for (const r of it.refs) {
    const m = r.match(/^#(\d+)$/);
    if (m) referenced.add(Number(m[1]));
  }
  for (const i of opts.issues ?? []) {
    if (referenced.has(i.number)) continue;
    const target = byName.get('Added') ?? sections[0];
    if (target) target.items.push({ text: i.title, refs: [`#${i.number}`], source: 'issue' });
  }

  // notes
  for (const n of opts.notes ?? []) {
    const g = groupForNote(n, groups, typeGroups);
    const target = byName.get(g) ?? byName.get('Changed') ?? sections[0];
    const refs = [...n.refs];
    // fuzzy link: commits whose subject matches the note text
    for (const c of opts.commits) {
      const short = c.hash.slice(0, 7);
      if (refs.includes(short)) continue;
      const { via } = commitEvidence(c, [], [n]);
      if (via.some(v => v.startsWith('note'))) refs.push(short);
    }
    if (target) target.items.push({ text: n.text.replace(/\n/g, ' '), refs, source: 'note' });
  }

  const draft: Draft = { version: opts.version, sections: sections.filter(s => s.items.length > 0), ungrouped };
  if (opts.templates) draft.templates = opts.templates;
  return draft;
}

function applyTemplate(tpl: string, it: { text: string; refs: string[] }): string {
  return tpl
    .replace(/\{\{text\}\}/g, it.text)
    .replace(/\{\{refs\}\}/g, it.refs.join(', '))
    .replace(/\{\{ref\}\}/g, it.refs[0] ?? '');
}

export function renderDraftMarkdown(draft: Draft): string {
  const lines: string[] = [`# ${draft.version}`, ''];
  for (const s of draft.sections) {
    lines.push(`## ${s.name}`, '');
    const tpl = draft.templates?.[s.name];
    for (const it of s.items) {
      if (tpl) {
        lines.push(`- ${applyTemplate(tpl, it)}`);
      } else {
        const refs = it.refs.length ? ` (${it.refs.join(', ')})` : '';
        lines.push(`- ${it.text}${refs}`);
      }
    }
    lines.push('');
  }
  if (draft.ungrouped.length) {
    lines.push('## Ungrouped', '');
    for (const it of draft.ungrouped) lines.push(`- ${it.text} (${it.refs.join(', ')})`);
    lines.push('');
  }
  return lines.join('\n');
}
