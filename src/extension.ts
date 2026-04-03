import * as vscode from 'vscode';
import { getConfig } from './config';
import { organizeWorkspace } from './commands/organizeWorkspace';
import { organizeCurrentFile, organizeSingleFile } from './commands/organizeFile';
import { previewOrganization } from './commands/previewOrganization';
import { addNamespaceToCurrentFile } from './commands/addNamespace';
import { checkConsistency } from './commands/checkConsistency';
import { AlFileCodeActionProvider, AL_SELECTOR } from './codeActionProvider';
import { disposeOutputChannel } from './outputChannel';

/**
 * Normalized paths of files currently being processed by the save handler.
 * Prevents re-entrant processing when a move triggers another save event.
 */
const activeFiles = new Set<string>();

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.commands.registerCommand(
      'jlAlNamespaceOrganizer.organizeWorkspace',
      organizeWorkspace,
    ),
    vscode.commands.registerCommand(
      'jlAlNamespaceOrganizer.organizeCurrentFile',
      organizeCurrentFile,
    ),
    vscode.commands.registerCommand(
      'jlAlNamespaceOrganizer.previewOrganization',
      previewOrganization,
    ),
    vscode.commands.registerCommand(
      'jlAlNamespaceOrganizer.addNamespace',
      addNamespaceToCurrentFile,
    ),
    vscode.commands.registerCommand(
      'jlAlNamespaceOrganizer.checkConsistency',
      checkConsistency,
    ),
  );

  // Code Action provider — lightbulb / Quick Fix
  context.subscriptions.push(
    vscode.languages.registerCodeActionsProvider(
      AL_SELECTOR,
      new AlFileCodeActionProvider(),
      AlFileCodeActionProvider.metadata,
    ),
  );

  // Auto-organize on save
  context.subscriptions.push(
    vscode.workspace.onDidSaveTextDocument(async (document) => {
      if (!document.uri.fsPath.endsWith('.al')) {
        return;
      }

      const config = getConfig(document.uri);
      if (!config.autoOrganizeOnSave) {
        return;
      }

      const sourcePath = document.uri.fsPath;

      if (activeFiles.has(sourcePath)) {
        return;
      }

      activeFiles.add(sourcePath);
      try {
        const outcome = await organizeSingleFile(document.uri);
        if (!outcome) {
          return;
        }

        activeFiles.add(outcome.destinationPath);

        try {
          if (outcome.result.status === 'conflict') {
            vscode.window.showWarningMessage(
              `JL AL: Cannot auto-organize — destination already exists: ${outcome.result.destination}`,
            );
          }
        } finally {
          activeFiles.delete(outcome.destinationPath);
        }
      } catch {
        // Silent
      } finally {
        activeFiles.delete(sourcePath);
      }
    }),
  );
}

export function deactivate(): void {
  activeFiles.clear();
  disposeOutputChannel();
}
