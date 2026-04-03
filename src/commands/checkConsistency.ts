import * as vscode from 'vscode';
import { OrganizeReason } from '../core/pathResolver';
import { scanWorkspaceFiles, ScannedFile } from '../core/workspaceScanner';
import { getOutputChannel } from '../outputChannel';

type CheckTag = 'OK' | 'MISMATCH' | 'CONFLICT_RISK' | 'NO_NAMESPACE' | 'NO_MATCH';

function resolveCheckTag(entry: ScannedFile): CheckTag {
  if (entry.inPlace) { return 'OK'; }
  if (entry.destinationExists) { return 'CONFLICT_RISK'; }

  const reason: OrganizeReason = entry.analysis.reason;
  switch (reason) {
    case 'namespace': return 'MISMATCH';
    case 'objectType': return 'NO_NAMESPACE';
    case 'misc': return 'NO_MATCH';
  }
}

const TAG_WIDTHS: Record<CheckTag, number> = {
  OK: 16,
  MISMATCH: 10,
  CONFLICT_RISK: 5,
  NO_NAMESPACE: 6,
  NO_MATCH: 10,
};

export async function checkConsistency(): Promise<void> {
  const files = await scanWorkspaceFiles();

  const channel = getOutputChannel();
  channel.clear();

  if (!files.length) {
    channel.appendLine('No .al files found in workspace.');
    channel.show(true);
    return;
  }

  const counts: Record<CheckTag, number> = {
    OK: 0, MISMATCH: 0, CONFLICT_RISK: 0, NO_NAMESPACE: 0, NO_MATCH: 0,
  };

  channel.appendLine('=== JL AL Namespace Consistency Check ===');
  channel.appendLine('');

  for (const entry of files) {
    const tag = resolveCheckTag(entry);
    counts[tag]++;

    if (tag === 'OK') {
      channel.appendLine(`[OK]              ${entry.currentRelPath}`);
      continue;
    }

    const pad = ' '.repeat(18);
    channel.appendLine(`[${tag}]${' '.repeat(TAG_WIDTHS[tag])}${entry.fileName}`);

    if (entry.analysis.namespace) {
      channel.appendLine(`${pad}namespace:   ${entry.analysis.namespace}`);
    } else if (entry.analysis.objectType) {
      channel.appendLine(`${pad}object type: ${entry.analysis.objectType}`);
    }

    channel.appendLine(`${pad}expected:    ${entry.analysis.targetFolder}`);
    channel.appendLine(`${pad}actual:      ${entry.actualFolder}`);

    if (entry.destinationExists) {
      channel.appendLine(`${pad}conflict:    ${entry.targetRelPath} already exists`);
    }
  }

  channel.appendLine('');
  channel.appendLine('---');
  channel.appendLine(
    `Total: ${files.length} | `
    + `OK: ${counts.OK} | `
    + `Mismatch: ${counts.MISMATCH} | `
    + `No namespace: ${counts.NO_NAMESPACE} | `
    + `Conflict risk: ${counts.CONFLICT_RISK} | `
    + `No match: ${counts.NO_MATCH}`,
  );

  channel.show(true);
}
