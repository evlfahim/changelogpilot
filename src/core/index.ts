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
