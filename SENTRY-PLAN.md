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
- [ ] 3. Implement issue/notes importer: read .changelogpilot.json, .changelog-notes.md and optional `gh` issue list; unit-test merging
- [ ] 4. Implement grouping/drafting engine: map commits+issues+notes into Added/Changed/Fixed/Breaking sections with evidence refs; unit-test against fixtures
- [ ] 5. Implement CLI command `changelogpilot draft` that prints the draft to stdout and writes CHANGELOG.md; verify with `changelogpilot draft --help`
- [ ] 6. Implement `changelogpilot preview`: serve a localhost web page showing the draft with editable sections; verify by curl-ing the local server
- [ ] 7. Implement `changelogpilot export` (markdown/GitHub release notes/plain text) and `--diff` against existing CHANGELOG.md; verify output
- [ ] 8. Add config file support (.changelogpilot.json) for refs, groups, and templates; verify with a sample config
- [ ] 9. Add dry-run and evidence-check mode (warn on commits with no issue/note); verify warnings appear
- [ ] 10. Write VS Code extension scaffold (package.json, extension.ts) that calls the CLI core and opens the preview in a webview; verify with `code --extensionDevelopmentPath`
- [ ] 11. Write README with install, run, and plugin-wrapping instructions; verify `npm test` and `npm run build` pass
