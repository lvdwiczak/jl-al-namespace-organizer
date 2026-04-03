import * as vscode from 'vscode';
import * as path from 'path';
import { getConfig } from '../config';
import { analyzeFile, AnalysisResult } from './pathResolver';

export interface ScannedFile {
  fileName: string;
  currentRelPath: string;
  targetRelPath: string;
  actualFolder: string;
  inPlace: boolean;
  destinationExists: boolean;
  analysis: AnalysisResult;
}

/**
 * Scans all .al files across every workspace root, analyses each one,
 * and checks whether the destination already exists.
 *
 * Shared by the preview and consistency-check commands so that the
 * scan/analyze/stat logic is written exactly once.
 */
export async function scanWorkspaceFiles(): Promise<ScannedFile[]> {
  const workspaceFolders = vscode.workspace.workspaceFolders;
  if (!workspaceFolders?.length) {
    return [];
  }

  const results: ScannedFile[] = [];

  for (const folder of workspaceFolders) {
    const config = getConfig(folder.uri);
    const pattern = new vscode.RelativePattern(folder, '**/*.al');
    const files = await vscode.workspace.findFiles(pattern);

    files.sort((a, b) => a.fsPath.localeCompare(b.fsPath));

    for (const fileUri of files) {
      const bytes = await vscode.workspace.fs.readFile(fileUri);
      const content = new TextDecoder().decode(bytes);
      const analysis = analyzeFile(content, config);

      const fileName = path.basename(fileUri.fsPath);
      const currentRelPath = path.relative(folder.uri.fsPath, fileUri.fsPath)
        .split(path.sep).join(path.posix.sep);
      const targetRelPath = path.posix.join(analysis.targetFolder, fileName);
      const actualFolder = path.posix.dirname(currentRelPath);
      const inPlace = currentRelPath === targetRelPath;

      let destinationExists = false;
      if (!inPlace) {
        const targetUri = vscode.Uri.joinPath(folder.uri, analysis.targetFolder, fileName);
        try {
          await vscode.workspace.fs.stat(targetUri);
          destinationExists = true;
        } catch {
          // Does not exist
        }
      }

      results.push({
        fileName,
        currentRelPath,
        targetRelPath,
        actualFolder,
        inPlace,
        destinationExists,
        analysis,
      });
    }
  }

  return results;
}
