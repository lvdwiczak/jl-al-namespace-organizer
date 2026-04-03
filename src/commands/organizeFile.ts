import * as vscode from 'vscode';
import * as path from 'path';
import { getConfig } from '../config';
import { resolveTargetFolder } from '../core/pathResolver';
import { moveFileIfNeeded, MoveResult } from '../core/fileMover';

export interface OrganizeFileResult {
  result: MoveResult;
  destinationPath: string;
}

/**
 * Organizes a single AL file — shared by the command and the on-save handler.
 * Returns the full MoveResult plus the computed destination path,
 * or null if the file is not inside an open workspace.
 *
 * When called from the on-save handler the file has just been written to disk,
 * so reading from disk is accurate.  The command handler saves the document
 * first (see organizeCurrentFile) to guarantee the same.
 */
export async function organizeSingleFile(
  fileUri: vscode.Uri,
): Promise<OrganizeFileResult | null> {
  const workspaceFolder = vscode.workspace.getWorkspaceFolder(fileUri);
  if (!workspaceFolder) {
    return null;
  }

  const config = getConfig(workspaceFolder.uri);
  const bytes = await vscode.workspace.fs.readFile(fileUri);
  const content = new TextDecoder().decode(bytes);
  const { targetFolder } = resolveTargetFolder(content, config);

  const fileName = path.basename(fileUri.fsPath);
  const destinationPath = vscode.Uri.joinPath(
    workspaceFolder.uri,
    targetFolder,
    fileName,
  ).fsPath;

  const result = await moveFileIfNeeded(fileUri, workspaceFolder.uri, targetFolder);
  return { result, destinationPath };
}

/**
 * Command handler for "JL: Organize current AL file".
 */
export async function organizeCurrentFile(): Promise<void> {
  const editor = vscode.window.activeTextEditor;
  if (!editor) {
    vscode.window.showWarningMessage('No active editor.');
    return;
  }

  const fileUri = editor.document.uri;
  if (!fileUri.fsPath.endsWith('.al')) {
    vscode.window.showWarningMessage('Active file is not an .al file.');
    return;
  }

  const workspaceFolder = vscode.workspace.getWorkspaceFolder(fileUri);
  if (!workspaceFolder) {
    vscode.window.showWarningMessage('JL AL: File is not inside an open workspace.');
    return;
  }

  // Flush unsaved edits to disk so the analysis reads the current buffer content,
  // not a stale on-disk version.
  if (editor.document.isDirty) {
    await editor.document.save();
  }

  try {
    const outcome = await organizeSingleFile(fileUri);
    if (!outcome) {
      vscode.window.showWarningMessage('JL AL: File is not inside an open workspace.');
      return;
    }

    switch (outcome.result.status) {
      case 'moved': {
        // Re-open the file at its new location so the editor follows the move.
        const newUri = vscode.Uri.file(outcome.result.to);
        const doc = await vscode.workspace.openTextDocument(newUri);
        await vscode.window.showTextDocument(doc, editor.viewColumn);
        vscode.window.showInformationMessage(
          `JL AL: File organized → ${path.relative(workspaceFolder.uri.fsPath, outcome.result.to)}`,
        );
        break;
      }
      case 'skipped':
        vscode.window.showInformationMessage('JL AL: File already in correct location.');
        break;
      case 'conflict':
        vscode.window.showWarningMessage(
          `JL AL: Destination already exists — ${outcome.result.destination}`,
        );
        break;
      case 'error':
        vscode.window.showErrorMessage(`JL AL: ${outcome.result.message}`);
        break;
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    vscode.window.showErrorMessage(`JL AL: Failed to organize file — ${message}`);
  }
}
