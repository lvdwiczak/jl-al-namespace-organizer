import * as vscode from 'vscode';
import { OrganizeReason } from '../core/pathResolver';
import { scanWorkspaceFiles, ScannedFile } from '../core/workspaceScanner';
import { getOutputChannel } from '../outputChannel';

type PreviewTag = 'MOVE' | 'SKIP' | 'CONFLICT' | 'OBJECT_TYPE' | 'NO_MATCH';

function resolveTag(entry: ScannedFile): PreviewTag {
  if (entry.inPlace) { return 'SKIP'; }
  if (entry.destinationExists) { return 'CONFLICT'; }

  const reason: OrganizeReason = entry.analysis.reason;
  switch (reason) {
    case 'namespace': return 'MOVE';
    case 'objectType': return 'OBJECT_TYPE';
    case 'misc': return 'NO_MATCH';
  }
}

export async function previewOrganization(): Promise<void> {
  const files = await scanWorkspaceFiles();

  const channel = getOutputChannel();
  channel.clear();

  if (!files.length) {
    channel.appendLine('No .al files found in workspace.');
    channel.show(true);
    return;
  }

  const counts = { MOVE: 0, SKIP: 0, CONFLICT: 0, OBJECT_TYPE: 0, NO_MATCH: 0 };

  channel.appendLine('=== JL AL Namespace Organization Preview ===');
  channel.appendLine('');

  for (const entry of files) {
    const tag = resolveTag(entry);
    counts[tag]++;

    if (tag === 'SKIP') {
      channel.appendLine(`[SKIP] ${entry.currentRelPath}`);
    } else {
      channel.appendLine(`[${tag}] ${entry.currentRelPath} -> ${entry.targetRelPath}`);
    }
  }

  channel.appendLine('');
  channel.appendLine(
    `Total: ${files.length} | `
    + `Move: ${counts.MOVE} | `
    + `Skip: ${counts.SKIP} | `
    + `Conflict: ${counts.CONFLICT} | `
    + `Object type fallback: ${counts.OBJECT_TYPE} | `
    + `No match: ${counts.NO_MATCH}`,
  );

  channel.show(true);
}
