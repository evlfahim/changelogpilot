# ChangelogPilot 0.1.0

## Added

- Git-log parser: `git log --pretty=...` between from/to refs, parsing `type(scope): subject` (Conventional Commits)
- Issue importer: `.issues.json` (array or `{ "issues": [...] }`) and optional `gh issue list` via `--use-gh`
- Notes importer: `.changelog-notes.md` with explicit section hints (`section: X`, `## X` headings) and keyword-based section mapping
- Grouping/drafting engine: commits + issues + notes merged into Breaking / Added / Changed / Fixed sections with evidence links
- Evidence matching: hash refs, issue numbers, and fuzzy subject matching (Jaccard token similarity)
- CLI commands: `draft` (stdout + CHANGELOG.md), `preview` (localhost web UI with live edit), `export` (markdown / GitHub release notes / plain text)
- `export --diff` against an existing CHANGELOG.md (stdout-only or with `--out`)
- Dry-run mode and evidence-check mode (warn on commits with no linked issue or note)
- Config file support via `.changelogpilot.json` (refs, groups, typeGroups, templates, issues/notes files)
- VS Code extension scaffold (`extension/`) that calls the CLI core and opens the preview in a webview
