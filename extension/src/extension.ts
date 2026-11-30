import * as vscode from 'vscode';

// The extension shells out to the CLI core (pure logic in the root package).
// eslint-disable-next-line @typescript-eslint/no-var-requires
const core = require('../../dist/core/index.js') as any;

let server: import('node:http').Server | undefined;

export function activate(context: vscode.ExtensionContext) {
  const disposable = vscode.commands.registerCommand('changelogpilot.preview', async () => {
    const folder = vscode.workspace.workspaceFolders?.[0];
    if (!folder) {
      vscode.window.showErrorMessage('ChangelogPilot: open a folder first.');
      return;
    }
    const cwd = folder.uri.fsPath;
    try {
      const config = core.loadConfig(cwd);
      const commits = core.gitLog({ cwd, fromRef: config.fromRef, toRef: config.toRef });
      const issues = core.loadIssues(cwd, { issuesFile: config.issuesFile });
      const notes = core.loadNotes(cwd, config.notesFile);
      const version = 'Unreleased';
      const draft = core.draftFromEvidence({
        version,
        commits,
        issues,
        notes,
        groups: config.groups,
        typeGroups: config.typeGroups,
        templates: config.templates,
      });
      const started = await core.startPreview({ draft, outPath: `${cwd}/CHANGELOG.md` });
      server = started.server;
      const panel = vscode.window.createWebviewPanel(
        'changelogpilotPreview',
        `ChangelogPilot — ${version}`,
        vscode.ViewColumn.One,
        { enableScripts: true }
      );
      panel.webview.html = `<!doctype html>
<html><head>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; frame-src ${started.url};">
<style>html,body{margin:0;height:100%;}iframe{border:0;width:100%;height:100%;}</style>
</head><body><iframe src="${started.url}"></iframe></body></html>`;
      panel.onDidDispose(() => {
        server?.close();
        server = undefined;
      });
      vscode.window.showInformationMessage(`ChangelogPilot preview: ${started.url}`);
    } catch (err: any) {
      vscode.window.showErrorMessage(`ChangelogPilot: ${err?.message ?? err}`);
    }
  });
  context.subscriptions.push(disposable);
}

export function deactivate() {
  server?.close();
  server = undefined;
}
