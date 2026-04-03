import * as vscode from 'vscode';
import { getConfig } from '../config';
import { extractNamespace, findNamespaceInsertionLine } from '../core/alParser';
import { deriveFullNamespace } from '../core/pathResolver';

/**
 * Builds the text to insert, with surrounding blank lines so the result
 * reads naturally regardless of what precedes/follows the insertion point.
 */
function buildInsertionText(namespace: string, lineAbove: string | undefined): string {
  const needsLeadingBlank = lineAbove !== undefined && lineAbove.trim() !== '';
  const leading = needsLeadingBlank ? '\n' : '';
  return `${leading}namespace ${namespace};\n\n`;
}

/**
 * Command handler: JL: Add namespace to current AL file
 */
export async function addNamespaceToCurrentFile(): Promise<void> {
  const editor = vscode.window.activeTextEditor;
  if (!editor) {
    vscode.window.showWarningMessage('No active editor.');
    return;
  }

  const document = editor.document;
  if (!document.uri.fsPath.endsWith('.al')) {
    vscode.window.showWarningMessage('Active file is not an .al file.');
    return;
  }

  const content = document.getText();
  const existing = extractNamespace(content);
  if (existing) {
    vscode.window.showInformationMessage(`JL AL: File already has namespace "${existing}".`);
    return;
  }

  const workspaceFolder = vscode.workspace.getWorkspaceFolder(document.uri);
  if (!workspaceFolder) {
    vscode.window.showWarningMessage('JL AL: File is not inside an open workspace.');
    return;
  }

  const config = getConfig(workspaceFolder.uri);
  const namespace = deriveFullNamespace(
    document.uri.fsPath, workspaceFolder.uri.fsPath,
    config.baseFolder, config.defaultNamespacePrefix,
  );
  if (!namespace) {
    vscode.window.showWarningMessage(
      'JL AL: Cannot derive namespace — move the file into a sub-folder of the base folder, or configure a defaultNamespacePrefix.',
    );
    return;
  }

  const lines = content.split('\n');
  const insertLine = findNamespaceInsertionLine(lines);
  const lineAbove = insertLine > 0 ? lines[insertLine - 1] : undefined;
  const text = buildInsertionText(namespace, lineAbove);

  await editor.edit((editBuilder) => {
    editBuilder.insert(new vscode.Position(insertLine, 0), text);
  });

  vscode.window.showInformationMessage(`JL AL: Inserted namespace "${namespace}".`);
}
