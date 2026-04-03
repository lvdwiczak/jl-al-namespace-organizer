/**
 * Pure parsing logic for AL files.
 * No VS Code dependencies — fully unit-testable.
 */

const AL_OBJECT_TYPES = [
  'table',
  'tableextension',
  'page',
  'pageextension',
  'report',
  'reportextension',
  'codeunit',
  'enum',
  'enumextension',
  'interface',
  'query',
  'xmlport',
  'permissionset',
  'permissionsetextension',
  'profile',
  'controladdin',
  'dotnet',
  'entitlement',
] as const;

export type AlObjectType = (typeof AL_OBJECT_TYPES)[number];

const OBJECT_DECL_RE = new RegExp(
  `^\\s*(${AL_OBJECT_TYPES.join('|')})\\s+`,
  'im',
);

const NAMESPACE_RE = /^\s*namespace\s+([\w.]+)\s*;/m;

/**
 * Strips single-line (//) and multi-line block comments from AL source.
 */
function stripComments(text: string): string {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');
}

/**
 * Returns the file preamble — everything before the first AL object declaration.
 * If no object declaration is found, returns the full (stripped) content.
 */
function getPreamble(content: string): string {
  const stripped = stripComments(content);
  const match = stripped.match(OBJECT_DECL_RE);
  if (match == null || match.index === undefined) {
    return stripped;
  }
  return stripped.substring(0, match.index);
}

/**
 * Extracts the namespace from an AL file.
 * Only searches the preamble (before the first object declaration)
 * and ignores comments.
 */
export function extractNamespace(fileContent: string): string | null {
  const preamble = getPreamble(fileContent);
  const match = preamble.match(NAMESPACE_RE);
  return match?.[1] ?? null;
}

/**
 * Extracts the AL object type from the file content.
 * Searches the full (comment-stripped) content for the first object declaration.
 */
export function extractALObjectType(fileContent: string): string | null {
  const stripped = stripComments(fileContent);
  const match = stripped.match(OBJECT_DECL_RE);
  return (match?.[1]?.toLowerCase() as AlObjectType) ?? null;
}

/**
 * Finds the line number where a namespace declaration should be inserted.
 *
 * Scans from the top, skipping blank lines, single-line comments (//),
 * and block comments (multi-line and single-line form). Returns the index
 * of the first line that is none of those — typically the AL object declaration.
 */
export function findNamespaceInsertionLine(lines: string[]): number {
  let i = 0;
  let inBlockComment = false;

  while (i < lines.length) {
    const trimmed = lines[i].trimStart();

    if (inBlockComment) {
      if (trimmed.includes('*/')) {
        inBlockComment = false;
      }
      i++;
      continue;
    }

    if (trimmed === '') {
      i++;
      continue;
    }

    if (trimmed.startsWith('//')) {
      i++;
      continue;
    }

    if (trimmed.startsWith('/*')) {
      if (!trimmed.includes('*/')) {
        inBlockComment = true;
      }
      i++;
      continue;
    }

    break;
  }

  return i;
}
