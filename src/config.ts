import * as vscode from 'vscode';

const SECTION = 'jlAlNamespaceOrganizer';

export interface OrganizerConfig {
  baseFolder: string;
  startFromSegment: number;
  autoOrganizeOnSave: boolean;
  defaultNamespacePrefix: string;
}

function sanitizeBaseFolder(raw: string): string {
  let folder = raw.trim();
  folder = folder.replace(/^[/\\]+|[/\\]+$/g, '');
  return folder || 'src';
}

export function getConfig(scope?: vscode.Uri): OrganizerConfig {
  const cfg = vscode.workspace.getConfiguration(SECTION, scope);
  return {
    baseFolder: sanitizeBaseFolder(cfg.get<string>('baseFolder') ?? 'src'),
    startFromSegment: Math.max(1, cfg.get<number>('startFromSegment') ?? 1),
    autoOrganizeOnSave: cfg.get<boolean>('autoOrganizeOnSave') ?? false,
    defaultNamespacePrefix: (cfg.get<string>('defaultNamespacePrefix') ?? '').trim(),
  };
}
