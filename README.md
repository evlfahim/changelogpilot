# ChangelogPilot

Local-first release-notes drafter. Turns git log, linked issues and author notes into a previewable, editable changelog — drafting from evidence instead of hand-writing it.

## Why

- **gren/github-release-notes**: no local preview or human-in-the-loop editing; output is a one-shot file
- **git-changelog-plugin**: CI/pipeline-centric, no interactive preview or notes-file input
- **semantic-release-gitmoji**: commits-only, ignores issues and free-text notes
- **Manual changelogs**: stale, inconsistent, written from memory instead of evidence

## Install

```sh
npm install
npm run build
npm link   # optional: puts `changelogpilot` on your PATH
```

Requires Node.js >= 18 and git. Optional: the `gh` CLI for GitHub issue import.

## Run

```sh
changelogpilot draft                 # draft from latest tag..HEAD, write CHANGELOG.md
changelogpilot draft --dry-run       # print draft + evidence warnings, write nothing
changelogpilot draft --check-evidence
changelogpilot preview               # serve localhost preview with editable sections
changelogpilot export --format github --out RELEASE.md
changelogpilot export --diff         # diff against existing CHANGELOG.md (stdout only)
changelogpilot export --diff --out RELEASE.md   # print diff, then write the export to RELEASE.md
```

All commands accept `--from <ref>` / `--to <ref>` / `--release <version>` and `--use-gh`.

### Evidence inputs

- **Git log**: parsed from `git log` between the given refs (default: latest tag..HEAD). Commits are parsed as `type(scope): subject` (Conventional Commits).
- **Issues**: `.issues.json` (array or `{ "issues": [...] }` with `number`/`title`/`url`/`state`), or `gh issue list` with `--use-gh`.
- **Notes**: `.changelog-notes.md` — free-text author notes; lines mentioning commit hashes or issue numbers are attached as evidence.

### Output

`export --diff` prints a `+`/`-` diff against the existing file (the `--out` target, or `CHANGELOG.md` when no `--out` is given). When `--out` is also passed, the diff is printed to stdout and the export is written to the file (the export itself is not printed to stdout in that mode). Without `--out`, `--diff` prints only the diff and writes nothing.

Drafts are grouped into sections (default: Added / Changed / Fixed / Breaking) with evidence links to commits and issues. Export formats: `markdown`, `github` (release notes), `text`.

## Configuration

`.changelogpilot.json` in the repo root:

```json
{
  "fromRef": "v1.0.0",
  "toRef": "HEAD",
  "groups": ["Added", "Changed", "Fixed", "Breaking"],
  "typeGroups": { "feat": "Added", "fix": "Fixed", "perf": "Changed" },
  "templates": { "Added": "- {{text}} ({{refs}})" },
  "issuesFile": ".issues.json",
  "notesFile": ".changelog-notes.md"
}
```

- `groups`: section names, in order
- `typeGroups`: override the section for a commit type
- `templates`: per-section item template; placeholders `{{text}}`, `{{refs}}`, `{{ref}}`

## VS Code extension

The `extension/` folder is a thin wrapper around the CLI core. It runs the same drafting pipeline and opens the preview in a webview panel.

```sh
cd extension
npm install
npm run compile
code --extensionDevelopmentPath=extension .
```

Then run the command **ChangelogPilot: Preview draft changelog** from the Command Palette.

## Development

```sh
npm test        # vitest
npm run build   # tsc
```

Layout: `src/core/` (pure logic: gitlog, importer, draft, export, evidence, preview) vs `src/cli/` (commander CLI). Tests live in `test/`.
