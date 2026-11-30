export const CORE_VERSION = '0.1.0';

export interface DraftResult {
  version: string;
  sections: Record<string, string[]>;
}

export function draftChangelog(input: { version: string; commits: string[] }): DraftResult {
  return {
    version: input.version,
    sections: { Added: input.commits.slice() }
  };
}
export { parseGitLog, gitLog, GIT_LOG_FORMAT } from './gitlog.js';
export type { ParsedCommit } from './gitlog.js';
export { loadConfig, loadIssuesFile, loadIssuesGh, loadIssues, parseNotes, loadNotes, mergeEvidence } from './importer.js';
export type { IssueRef, NotesEntry, ImporterConfig, MergedItem } from './importer.js';
export { createPreviewServer, startPreview } from './preview.js';
export type { PreviewServerOptions } from './preview.js';
export { DEFAULT_GROUPS, groupForCommit, draftFromEvidence, renderDraftMarkdown } from './draft.js';
export { renderExport, diffAgainstExisting, renderDiff } from './export.js';
export { checkEvidence, renderEvidenceWarnings, commitEvidence } from './evidence.js';
export type { EvidenceWarning } from './evidence.js';
export type { ExportFormat, DiffResult } from './export.js';
export type { Draft, DraftSection } from './draft.js';
