/**
 * Pure path-resolution logic for AL files.
 * No VS Code dependencies — fully unit-testable.
 */

import * as path from 'path';
import { OrganizerConfig } from '../config';
import { extractNamespace, extractALObjectType } from './alParser';

export type OrganizeReason = 'namespace' | 'objectType' | 'misc';

export interface AnalysisResult {
  namespace: string | null;
  objectType: string | null;
  targetFolder: string;
  reason: OrganizeReason;
}

/**
 * Builds the relative target folder from a namespace string.
 * Applies startFromSegment to slice the segments.
 *
 * Example: namespace "ItIntegro.Pharma.Sales.Document", startFromSegment=2, baseFolder="src"
 *  → "src/Pharma/Sales/Document"
 */
export function buildNamespacePath(
  namespace: string,
  baseFolder: string,
  startFromSegment: number,
): string {
  const segments = namespace.split('.');
  const startIndex = Math.min(startFromSegment - 1, segments.length - 1);
  const relevant = segments.slice(startIndex);
  return path.posix.join(baseFolder, ...relevant);
}

/**
 * Builds the relative target folder from an AL object type.
 *
 * Example: objectType "page", baseFolder "src" → "src/page"
 */
export function buildObjectTypePath(
  objectType: string,
  baseFolder: string,
): string {
  return path.posix.join(baseFolder, objectType);
}

/**
 * Full analysis of a single AL file's content.
 * Parses namespace and object type exactly once, then computes the target folder.
 */
export function analyzeFile(
  fileContent: string,
  config: OrganizerConfig,
): AnalysisResult {
  const namespace = extractNamespace(fileContent);
  const objectType = extractALObjectType(fileContent);

  if (namespace) {
    return {
      namespace,
      objectType,
      targetFolder: buildNamespacePath(namespace, config.baseFolder, config.startFromSegment),
      reason: 'namespace',
    };
  }

  if (objectType) {
    return {
      namespace,
      objectType,
      targetFolder: buildObjectTypePath(objectType, config.baseFolder),
      reason: 'objectType',
    };
  }

  return {
    namespace,
    objectType,
    targetFolder: path.posix.join(config.baseFolder, 'misc'),
    reason: 'misc',
  };
}

/**
 * Convenience wrapper — returns only the target folder and reason.
 * Delegates to analyzeFile so the file is parsed only once.
 */
export function resolveTargetFolder(
  fileContent: string,
  config: OrganizerConfig,
): { targetFolder: string; reason: OrganizeReason } {
  const { targetFolder, reason } = analyzeFile(fileContent, config);
  return { targetFolder, reason };
}

/**
 * Derives a namespace from the file's folder path relative to baseFolder.
 * Pure function — accepts plain string paths, no VS Code dependency.
 *
 * Example: filePath="/root/src/Sales/Documents/MyPage.al", workspaceRootPath="/root", baseFolder="src"
 *          → "Sales.Documents"
 *
 * Returns null if the file is not under baseFolder or sits directly in it.
 */
export function deriveNamespaceFromPath(
  filePath: string,
  workspaceRootPath: string,
  baseFolder: string,
): string | null {
  const fileDir = path.dirname(filePath);
  const baseFolderPath = path.join(workspaceRootPath, baseFolder);
  const relative = path.relative(baseFolderPath, fileDir);

  if (!relative || relative.startsWith('..')) {
    return null;
  }

  const segments = relative.split(path.sep).filter(Boolean);
  if (segments.length === 0) {
    return null;
  }

  return segments.join('.');
}

/**
 * Normalizes a namespace fragment: strips whitespace, collapses runs of dots,
 * and removes leading/trailing dots.
 */
function normalizeNamespacePart(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.|\.$/g, '');
}

/**
 * Combines a user-defined namespace prefix with a folder-derived namespace.
 * Normalizes whitespace and duplicate dots in both parts.
 *
 * Examples:
 *   ('Jakub.Ludwiczak', 'Sales.Documents') → 'Jakub.Ludwiczak.Sales.Documents'
 *   ('Jakub.Ludwiczak', null)              → 'Jakub.Ludwiczak'
 *   ('', 'Sales.Documents')                → 'Sales.Documents'
 *   ('', null)                             → null
 */
export function buildGeneratedNamespace(
  prefix: string,
  folderNamespace: string | null,
): string | null {
  const normalizedPrefix = normalizeNamespacePart(prefix);
  const normalizedFolder = normalizeNamespacePart(folderNamespace ?? '');

  if (!normalizedPrefix && !normalizedFolder) {
    return null;
  }
  if (!normalizedPrefix) {
    return normalizedFolder;
  }
  if (!normalizedFolder) {
    return normalizedPrefix;
  }
  return `${normalizedPrefix}.${normalizedFolder}`;
}

/**
 * Derives a full namespace from the file's folder path, prepending the
 * configured default prefix.
 *
 * Returns null only when the file is outside baseFolder (prefix cannot help
 * if the file doesn't belong to the expected tree).
 */
export function deriveFullNamespace(
  filePath: string,
  workspaceRootPath: string,
  baseFolder: string,
  defaultNamespacePrefix: string,
): string | null {
  const fileDir = path.dirname(filePath);
  const baseFolderPath = path.join(workspaceRootPath, baseFolder);
  const relative = path.relative(baseFolderPath, fileDir);

  // File is outside baseFolder — cannot derive namespace even with a prefix
  if (relative.startsWith('..')) {
    return null;
  }

  const folderNamespace = deriveNamespaceFromPath(filePath, workspaceRootPath, baseFolder);
  return buildGeneratedNamespace(defaultNamespacePrefix, folderNamespace);
}
