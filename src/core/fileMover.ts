import * as vscode from 'vscode';
import * as path from 'path';

export type MoveResult =
  | { status: 'moved'; from: string; to: string }
  | { status: 'skipped'; reason: 'already-in-place'; file: string }
  | { status: 'conflict'; reason: 'destination-exists'; file: string; destination: string }
  | { status: 'error'; file: string; message: string };

/**
 * Moves a file to the target folder if it is not already there.
 *
 * - Creates the target directory tree if it does not exist.
 * - Never overwrites: returns a conflict result if the destination file exists.
 * - Returns a skip result if the file is already in the correct folder.
 */
export async function moveFileIfNeeded(
  fileUri: vscode.Uri,
  workspaceRoot: vscode.Uri,
  relativeTargetFolder: string,
): Promise<MoveResult> {
  const fileName = path.basename(fileUri.fsPath);
  const targetFolderUri = vscode.Uri.joinPath(workspaceRoot, relativeTargetFolder);
  const targetFileUri = vscode.Uri.joinPath(targetFolderUri, fileName);

  const sourcePath = fileUri.fsPath;
  const targetPath = targetFileUri.fsPath;

  // Already in the correct location
  if (sourcePath === targetPath) {
    return { status: 'skipped', reason: 'already-in-place', file: sourcePath };
  }

  // Check for collision at destination
  try {
    await vscode.workspace.fs.stat(targetFileUri);
    return {
      status: 'conflict',
      reason: 'destination-exists',
      file: sourcePath,
      destination: targetPath,
    };
  } catch {
    // Destination does not exist — safe to proceed
  }

  // Perform the move
  try {
    await vscode.workspace.fs.createDirectory(targetFolderUri);
    await vscode.workspace.fs.rename(fileUri, targetFileUri, { overwrite: false });
    return { status: 'moved', from: sourcePath, to: targetPath };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { status: 'error', file: sourcePath, message };
  }
}
