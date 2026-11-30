#!/usr/bin/env node
import { Command } from 'commander';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  CORE_VERSION,
  checkEvidence,
  renderEvidenceWarnings,
  startPreview,
  gitLog,
  loadConfig,
  loadIssues,
  loadNotes,
  draftFromEvidence,
  renderDraftMarkdown,
  renderExport,
  diffAgainstExisting,
  renderDiff,
} from '../core/index.js';
import type { ExportFormat } from '../core/index.js';

function latestTag(cwd: string): string | null {
  try {
    const out = execFileSync('git', ['describe', '--tags', '--abbrev=0'], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return out || null;
  } catch {
    return null;
  }
}

function resolveVersion(cwd: string, explicit?: string): string {
  if (explicit) return explicit;
  const tag = latestTag(cwd);
  return tag ? `${tag}..HEAD` : 'Unreleased';
}


function buildDraft(cwd: string, opts: { from?: string; to?: string; release?: string; useGh?: boolean }) {
  const config = loadConfig(cwd);
  const fromRef = opts.from ?? config.fromRef ?? latestTag(cwd) ?? undefined;
  const toRef = opts.to ?? config.toRef ?? 'HEAD';
  const version = resolveVersion(cwd, opts.release);
  const commits = gitLog({ fromRef, toRef, cwd });
  const issues = loadIssues(cwd, { issuesFile: config.issuesFile, useGh: opts.useGh });
  const notes = loadNotes(cwd, config.notesFile);
  const draft = draftFromEvidence({ version, commits, issues, notes, groups: config.groups, typeGroups: config.typeGroups, templates: config.templates });
  const warnings = checkEvidence(commits, issues, notes);
  return { draft, config, commits, issues, notes, warnings };
}

const program = new Command();
program
  .name('changelogpilot')
  .description('Local-first release-notes drafter')
  .version(CORE_VERSION);

program
  .command('draft')
  .description('Draft a changelog from git log, issues and notes')
  .option('--from <ref>', 'start ref (default: latest tag)')
  .option('--to <ref>', 'end ref (default: HEAD)')
  .option('--release <version>', 'version label for the draft (default: latest tag..HEAD or Unreleased)')
  .option('--out <file>', 'write the draft to this file', 'CHANGELOG.md')
  .option('--no-write', 'do not write the file; print only')
  .option('--use-gh', 'fall back to `gh issue list` when no issues file exists')
  .option('--dry-run', 'print the draft and warnings without writing the file')
  .option('--check-evidence', 'warn on commits with no linked issue or note')
  .action((opts) => {
    const cwd = process.cwd();
    const { draft, warnings } = buildDraft(cwd, opts);
    const markdown = renderDraftMarkdown(draft);
    process.stdout.write(markdown + (markdown.endsWith('\n') ? '' : '\n'));

    if (opts.checkEvidence || opts.dryRun) {
      process.stderr.write(renderEvidenceWarnings(warnings));
    }

    if (opts.write !== false && opts.out && !opts.dryRun) {
      const outPath = resolve(cwd, opts.out);
      const existing = existsSync(outPath) ? readFileSync(outPath, 'utf8') : null;
      const header = `# ${draft.version}`;
      let content = markdown;
      if (existing && !existing.includes(header)) {
        content = `${markdown}\n---\n\n${existing}`;
      }
      writeFileSync(outPath, content);
      console.error(`Wrote ${outPath}`);
    }
  });


program
  .command('preview')
  .description('Serve a local web preview of the draft with editable sections')
  .option('--from <ref>', 'start ref (default: latest tag)')
  .option('--to <ref>', 'end ref (default: HEAD)')
  .option('--release <version>', 'version label for the draft')
  .option('--port <port>', 'port to listen on (default: 0 = random)', '0')
  .option('--host <host>', 'host to bind (default: 127.0.0.1)', '127.0.0.1')
  .option('--out <file>', 'write saved draft to this file on save', 'CHANGELOG.md')
  .option('--use-gh', 'fall back to `gh issue list` when no issues file exists')
  .action(async (opts) => {
    const cwd = process.cwd();
    const { draft } = buildDraft(cwd, opts);
    const outPath = resolve(cwd, opts.out);
    const { server, url } = await startPreview({
      draft,
      port: Number(opts.port) || 0,
      host: opts.host,
      onSave: (d) => {
        const md = renderDraftMarkdown(d);
        writeFileSync(outPath, md);
      },
    });
    console.error(`Preview running at ${url}`);
    console.error(`Edit sections in the browser, click Save to write ${outPath}`);
    console.error('Press Ctrl+C to stop.');
    process.on('SIGINT', () => { server.close(() => process.exit(0)); });
  });


program
  .command('export')
  .description('Export the draft as markdown, GitHub release notes, or plain text')
  .option('--from <ref>', 'start ref (default: latest tag)')
  .option('--to <ref>', 'end ref (default: HEAD)')
  .option('--release <version>', 'version label for the draft')
  .option('--format <format>', 'markdown | github | text', 'markdown')
  .option('--out <file>', 'write export to this file instead of stdout')
  .option('--diff', 'show diff against existing CHANGELOG.md (or --out file)')
  .option('--use-gh', 'fall back to `gh issue list` when no issues file exists')
  .option('--check-evidence', 'warn on commits with no linked issue or note')
  .action((opts) => {
    const cwd = process.cwd();
    const { draft, warnings } = buildDraft(cwd, opts);
    if (opts.checkEvidence) process.stderr.write(renderEvidenceWarnings(warnings));
    const format = (opts.format as ExportFormat) ?? 'markdown';
    if (!['markdown', 'github', 'text'].includes(format)) {
      console.error(`Unknown format: ${format}`);
      process.exit(1);
    }
    const out = renderExport(draft, format);
    if (opts.diff && !opts.out) {
      const target = resolve(cwd, 'CHANGELOG.md');
      const existing = existsSync(target) ? readFileSync(target, 'utf8') : '';
      process.stdout.write(renderDiff(diffAgainstExisting(draft, existing)));
      return;
    }
    if (opts.diff && opts.out) {
      const target = resolve(cwd, opts.out);
      const existing = existsSync(target) ? readFileSync(target, 'utf8') : '';
      process.stdout.write(renderDiff(diffAgainstExisting(draft, existing)));
    }
    if (opts.out) {
      writeFileSync(resolve(cwd, opts.out), out);
      console.error(`Wrote ${opts.out}`);
    } else {
      process.stdout.write(out + (out.endsWith('\n') ? '' : '\n'));
    }
  });

program.parse();
