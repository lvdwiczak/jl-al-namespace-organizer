import * as vscode from 'vscode';
import * as path from 'path';
import { getConfig } from './config';
import { extractNamespace } from './core/alParser';
import { resolveTargetFolder, deriveFullNamespace } from './core/pathResolver';

export const AL_SELECTOR: vscode.DocumentSelector = [
  { language: 'al', scheme: 'file' },
  { scheme: 'file', pattern: '**/*.al' },
];

export class AlFileCodeActionProvider implements vscode.CodeActionProvider {

  static readonly metadata: vscode.CodeActionProviderMetadata = {
    providedCodeActionKinds: [vscode.CodeActionKind.QuickFix],
  };

  async provideCodeActions(
    document: vscode.TextDocument,
  ): Promise<vscode.CodeAction[] | undefined> {
    if (!document.uri.fsPath.endsWith('.al')) {
      return;
    }

    const workspaceFolder = vscode.workspace.getWorkspaceFolder(document.uri);
    if (!workspaceFolder) {
      return;
    }

    const config = getConfig(workspaceFolder.uri);
    const content = document.getText();
    const actions: vscode.CodeAction[] = [];

    const moveAction = await this.buildMoveAction(
      document, workspaceFolder, config, content,
    );
    if (moveAction) {
      actions.push(moveAction);
    }

    const nsAction = this.buildAddNamespaceAction(
      document, workspaceFolder, config, content,
    );
    if (nsAction) {
      actions.push(nsAction);
    }

    return actions.length ? actions : undefined;
  }

  private async buildMoveAction(
    document: vscode.TextDocument,
    workspaceFolder: vscode.WorkspaceFolder,
    config: ReturnType<typeof getConfig>,
    content: string,
  ): Promise<vscode.CodeAction | undefined> {
    const { targetFolder } = resolveTargetFolder(content, config);

    const fileName = path.basename(document.uri.fsPath);
    const currentRelPath = path.relative(workspaceFolder.uri.fsPath, document.uri.fsPath)
      .split(path.sep).join(path.posix.sep);
    const targetRelPath = path.posix.join(targetFolder, fileName);

    if (currentRelPath === targetRelPath) {
      return;
    }

    const targetUri = vscode.Uri.joinPath(workspaceFolder.uri, targetFolder, fileName);
    let conflict = false;
    try {
      await vscode.workspace.fs.stat(targetUri);
      conflict = true;
    } catch {
      // Does not exist
    }

    const title = conflict
      ? `Move file to ${targetFolder} (destination exists)`
      : `Move file to ${targetFolder}`;

    const action = new vscode.CodeAction(title, vscode.CodeActionKind.QuickFix);
    action.command = {
      command: 'jlAlNamespaceOrganizer.organizeCurrentFile',
      title: 'Move file to correct folder',
    };
    action.isPreferred = !conflict;
    return action;
  }

  private buildAddNamespaceAction(
    document: vscode.TextDocument,
    workspaceFolder: vscode.WorkspaceFolder,
    config: ReturnType<typeof getConfig>,
    content: string,
  ): vscode.CodeAction | undefined {
    if (extractNamespace(content)) {
      return;
    }

    const namespace = deriveFullNamespace(
      document.uri.fsPath, workspaceFolder.uri.fsPath,
      config.baseFolder, config.defaultNamespacePrefix,
    );
    if (!namespace) {
      return;
    }

    const title = `Add namespace "${namespace}"`;
    const action = new vscode.CodeAction(title, vscode.CodeActionKind.QuickFix);
    action.command = {
      command: 'jlAlNamespaceOrganizer.addNamespace',
      title: 'Add namespace from folder path',
    };
    return action;
  }
}
