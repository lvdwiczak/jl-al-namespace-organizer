import * as vscode from 'vscode';
import { getConfig, OrganizerConfig } from '../config';
import { resolveTargetFolder } from '../core/pathResolver';
import { moveFileIfNeeded, MoveResult } from '../core/fileMover';

export async function organizeWorkspace(): Promise<void> {
  const workspaceFolders = vscode.workspace.workspaceFolders;
  if (!workspaceFolders?.length) {
    vscode.window.showWarningMessage('No workspace folder open.');
    return;
  }

  await vscode.window.withProgress(
    {
      location: vscode.ProgressLocation.Notification,
      title: 'JL AL: Organizing files…',
      cancellable: true,
    },
    async (progress, token) => {
      let moved = 0;
      let skipped = 0;
      let conflicts = 0;
      let errors = 0;

      for (const folder of workspaceFolders) {
        if (token.isCancellationRequested) { break; }

        const config = getConfig(folder.uri);
        const pattern = new vscode.RelativePattern(folder, '**/*.al');
        const files = await vscode.workspace.findFiles(pattern);
        const total = files.length;

        for (let i = 0; i < total; i++) {
          if (token.isCancellationRequested) { break; }

          progress.report({
            message: `${i + 1}/${total}`,
            increment: (1 / total) * 100,
          });

          const result = await processOneFile(files[i], folder.uri, config);
          switch (result.status) {
            case 'moved': moved++; break;
            case 'skipped': skipped++; break;
            case 'conflict': conflicts++; break;
            case 'error': errors++; break;
          }
        }
      }

      const parts = [`${moved} file(s) organized`];
      if (skipped) { parts.push(`${skipped} skipped`); }
      if (conflicts) { parts.push(`${conflicts} conflict(s)`); }
      if (errors) { parts.push(`${errors} error(s)`); }
      vscode.window.showInformationMessage(`JL AL: ${parts.join(', ')}.`);
    },
  );
}

async function processOneFile(
  fileUri: vscode.Uri,
  workspaceRoot: vscode.Uri,
  config: OrganizerConfig,
): Promise<MoveResult> {
  try {
    const bytes = await vscode.workspace.fs.readFile(fileUri);
    const content = new TextDecoder().decode(bytes);
    const { targetFolder } = resolveTargetFolder(content, config);
    return await moveFileIfNeeded(fileUri, workspaceRoot, targetFolder);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { status: 'error', file: fileUri.fsPath, message };
  }
}
