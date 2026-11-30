# ChangelogPilot

> A local-first release-notes drafter that turns git log, issues and author notes into a previewable, editable changelog — drafting from evidence instead of hand-writing it.

Task: ChangelogPilot: local-first release-notes drafter that turns git log, issues and notes into a previewable changelog; better than manual changelogs by drafting from evidence. #productivity #vscode #web _(idea from Jarvis)_

## Why it is better than what exists
- gren/github-release-notes: no local preview or human-in-the-loop editing; output is a one-shot file
- git-changelog-plugin: CI/pipeline-centric, no interactive preview or notes-file input
- semantic-release-gitmoji: commits-only, ignores issues and free-text notes
- manual changelogs: stale, inconsistent, and written from memory instead of evidence

## Features
- Scan git log between two refs (or since last tag) and group commits by type/scope
- Import linked issues/PRs (local .issues.json or GitHub CLI) and attach them to commits
- Accept author-written notes (.changelog-notes.md) and merge them with commit evidence
- Draft changelog grouped by Added/Changed/Fixed/Breaking with evidence links to commits and issues
- Local web preview (localhost) with live edit of the draft before publishing
- Export to CHANGELOG.md, GitHub release notes, or plain text
- Dry-run mode and diff against existing CHANGELOG.md
- Configurable via .changelogpilot.json (refs, groups, templates)

## Stack
TypeScript/Node CLI (commander) + local web preview (Vite/React or plain HTML served by the CLI), zero paid services, tests with vitest

## Becoming a plugin
VS Code extension: thin wrapper that shells out to the CLI core (core logic in a separate package) and renders the preview in a webview panel

## Steps
- [x] 1. Scaffold npm project with TypeScript, vitest, and a src/core (pure logic) vs src/cli split; run `npm test` to confirm green
- [x] 2. Implement git-log parser: `git log --pretty=...` between from/to refs, parse type/scope/subject; unit-test with fixture logs
- [x] 3. Implement issue/notes importer: read .changelogpilot.json, .changelog-notes.md and optional `gh` issue list; unit-test merging
- [x] 4. Implement grouping/drafting engine: map commits+issues+notes into Added/Changed/Fixed/Breaking sections with evidence refs; unit-test against fixtures
- [x] 5. Implement CLI command `changelogpilot draft` that prints the draft to stdout and writes CHANGELOG.md; verify with `changelogpilot draft --help`
- [x] 6. Implement `changelogpilot preview`: serve a localhost web page showing the draft with editable sections; verify by curl-ing the local server
- [x] 7. Implement `changelogpilot export` (markdown/GitHub release notes/plain text) and `--diff` against existing CHANGELOG.md; verify output
- [x] 8. Add config file support (.changelogpilot.json) for refs, groups, and templates; verify with a sample config
- [x] 9. Add dry-run and evidence-check mode (warn on commits with no issue/note); verify warnings appear
- [x] 10. Write VS Code extension scaffold (package.json, extension.ts) that calls the CLI core and opens the preview in a webview; verify with `code --extensionDevelopmentPath`
- [x] 11. Write README with install, run, and plugin-wrapping instructions; verify `npm test` and `npm run build` pass
- [x] 12. Fix export --out to handle absolute paths (use path.resolve instead of path.join)
- [x] 13. Map notes to sections via type/keyword or explicit section hints instead of always Changed
- [x] 14. Improve evidence matching to link notes/issues to commits via issue numbers and fuzzy subject matching
- [ ] 15. Make export --diff with --out print the diff alongside writing the file (or document the behavior)
