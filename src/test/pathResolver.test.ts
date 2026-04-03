import * as assert from 'assert';
import * as path from 'path';
import {
  buildNamespacePath,
  buildObjectTypePath,
  resolveTargetFolder,
  analyzeFile,
  deriveNamespaceFromPath,
  buildGeneratedNamespace,
  deriveFullNamespace,
} from '../core/pathResolver';

const DEFAULT_CONFIG = { baseFolder: 'src', startFromSegment: 1, autoOrganizeOnSave: false, defaultNamespacePrefix: '' };

describe('buildNamespacePath', () => {
  it('uses all segments with startFromSegment=1', () => {
    assert.strictEqual(buildNamespacePath('A.B.C', 'src', 1), 'src/A/B/C');
  });

  it('skips first segment with startFromSegment=2', () => {
    assert.strictEqual(buildNamespacePath('A.B.C', 'src', 2), 'src/B/C');
  });

  it('skips first two segments with startFromSegment=3', () => {
    assert.strictEqual(buildNamespacePath('A.B.C.D', 'src', 3), 'src/C/D');
  });

  it('clamps startFromSegment to last segment when too large', () => {
    assert.strictEqual(buildNamespacePath('A.B', 'src', 10), 'src/B');
  });

  it('handles single-segment namespace', () => {
    assert.strictEqual(buildNamespacePath('Single', 'src', 1), 'src/Single');
  });

  it('handles single-segment with startFromSegment=1 (keeps it)', () => {
    assert.strictEqual(buildNamespacePath('Only', 'src', 1), 'src/Only');
  });

  it('handles empty baseFolder', () => {
    assert.strictEqual(buildNamespacePath('A.B', '', 1), 'A/B');
  });

  it('handles different baseFolder', () => {
    assert.strictEqual(buildNamespacePath('A.B', 'app', 1), 'app/A/B');
  });
});

describe('buildObjectTypePath', () => {
  it('builds path for page', () => {
    assert.strictEqual(buildObjectTypePath('page', 'src'), 'src/page');
  });

  it('builds path for codeunit', () => {
    assert.strictEqual(buildObjectTypePath('codeunit', 'src'), 'src/codeunit');
  });

  it('builds path for tableextension', () => {
    assert.strictEqual(buildObjectTypePath('tableextension', 'src'), 'src/tableextension');
  });

  it('handles empty baseFolder', () => {
    assert.strictEqual(buildObjectTypePath('page', ''), 'page');
  });
});

describe('resolveTargetFolder', () => {
  it('uses namespace when present', () => {
    const r = resolveTargetFolder('namespace X.Y;\npage 50100 "P" {}', DEFAULT_CONFIG);
    assert.strictEqual(r.targetFolder, 'src/X/Y');
    assert.strictEqual(r.reason, 'namespace');
  });

  it('falls back to object type when no namespace', () => {
    const r = resolveTargetFolder('page 50100 "P" {}', DEFAULT_CONFIG);
    assert.strictEqual(r.targetFolder, 'src/page');
    assert.strictEqual(r.reason, 'objectType');
  });

  it('falls back to misc when neither found', () => {
    const r = resolveTargetFolder('// just a comment', DEFAULT_CONFIG);
    assert.strictEqual(r.targetFolder, 'src/misc');
    assert.strictEqual(r.reason, 'misc');
  });

  it('namespace takes priority over object type', () => {
    const r = resolveTargetFolder('namespace X.Y;\ncodeunit 1 "C" {}', DEFAULT_CONFIG);
    assert.strictEqual(r.reason, 'namespace');
    assert.strictEqual(r.targetFolder, 'src/X/Y');
  });

  it('applies startFromSegment', () => {
    const cfg = { ...DEFAULT_CONFIG, startFromSegment: 2 };
    const r = resolveTargetFolder('namespace A.B.C;\npage 1 "P" {}', cfg);
    assert.strictEqual(r.targetFolder, 'src/B/C');
  });

  it('handles empty file', () => {
    const r = resolveTargetFolder('', DEFAULT_CONFIG);
    assert.strictEqual(r.targetFolder, 'src/misc');
    assert.strictEqual(r.reason, 'misc');
  });
});

describe('analyzeFile', () => {
  it('returns all fields for namespaced file', () => {
    const r = analyzeFile('namespace X.Y;\npage 50100 "P" {}', DEFAULT_CONFIG);
    assert.strictEqual(r.namespace, 'X.Y');
    assert.strictEqual(r.objectType, 'page');
    assert.strictEqual(r.targetFolder, 'src/X/Y');
    assert.strictEqual(r.reason, 'namespace');
  });

  it('returns null namespace for non-namespaced file', () => {
    const r = analyzeFile('page 50100 "P" {}', DEFAULT_CONFIG);
    assert.strictEqual(r.namespace, null);
    assert.strictEqual(r.objectType, 'page');
    assert.strictEqual(r.targetFolder, 'src/page');
    assert.strictEqual(r.reason, 'objectType');
  });

  it('returns both null for unrecognized file', () => {
    const r = analyzeFile('// empty', DEFAULT_CONFIG);
    assert.strictEqual(r.namespace, null);
    assert.strictEqual(r.objectType, null);
    assert.strictEqual(r.targetFolder, 'src/misc');
    assert.strictEqual(r.reason, 'misc');
  });
});

describe('deriveNamespaceFromPath', () => {
  const root = path.resolve(path.sep, 'root');

  it('derives namespace from sub-folders', () => {
    const filePath = path.join(root, 'src', 'Sales', 'Documents', 'MyPage.al');
    assert.strictEqual(deriveNamespaceFromPath(filePath, root, 'src'), 'Sales.Documents');
  });

  it('returns null for file directly in baseFolder', () => {
    const filePath = path.join(root, 'src', 'MyPage.al');
    assert.strictEqual(deriveNamespaceFromPath(filePath, root, 'src'), null);
  });

  it('returns null for file outside baseFolder', () => {
    const filePath = path.join(path.sep, 'other', 'MyPage.al');
    assert.strictEqual(deriveNamespaceFromPath(filePath, root, 'src'), null);
  });

  it('derives single-segment namespace', () => {
    const filePath = path.join(root, 'src', 'Sales', 'MyPage.al');
    assert.strictEqual(deriveNamespaceFromPath(filePath, root, 'src'), 'Sales');
  });

  it('derives deep nesting', () => {
    const filePath = path.join(root, 'src', 'A', 'B', 'C', 'D', 'file.al');
    assert.strictEqual(deriveNamespaceFromPath(filePath, root, 'src'), 'A.B.C.D');
  });

  it('handles nested baseFolder', () => {
    const filePath = path.join(root, 'app', 'src', 'Sales', 'file.al');
    assert.strictEqual(deriveNamespaceFromPath(filePath, root, path.join('app', 'src')), 'Sales');
  });
});

describe('buildGeneratedNamespace', () => {
  it('combines prefix with folder namespace', () => {
    assert.strictEqual(
      buildGeneratedNamespace('Jakub.Ludwiczak', 'Sales.Documents'),
      'Jakub.Ludwiczak.Sales.Documents',
    );
  });

  it('returns folder namespace when prefix is empty', () => {
    assert.strictEqual(buildGeneratedNamespace('', 'Sales.Documents'), 'Sales.Documents');
  });

  it('returns prefix alone when folder namespace is null', () => {
    assert.strictEqual(buildGeneratedNamespace('Jakub.Ludwiczak', null), 'Jakub.Ludwiczak');
  });

  it('returns null when both are empty', () => {
    assert.strictEqual(buildGeneratedNamespace('', null), null);
  });

  it('returns null when prefix is empty and folder namespace is empty string', () => {
    assert.strictEqual(buildGeneratedNamespace('', ''), null);
  });

  it('normalizes extra spaces in prefix', () => {
    assert.strictEqual(
      buildGeneratedNamespace(' Jakub . Ludwiczak ', 'Sales'),
      'Jakub.Ludwiczak.Sales',
    );
  });

  it('normalizes duplicate dots in prefix', () => {
    assert.strictEqual(
      buildGeneratedNamespace('Jakub..Ludwiczak', 'Sales'),
      'Jakub.Ludwiczak.Sales',
    );
  });

  it('strips leading and trailing dots from prefix', () => {
    assert.strictEqual(
      buildGeneratedNamespace('.Jakub.Ludwiczak.', 'Sales'),
      'Jakub.Ludwiczak.Sales',
    );
  });

  it('handles whitespace-only prefix', () => {
    assert.strictEqual(buildGeneratedNamespace('   ', 'Sales'), 'Sales');
  });

  it('handles dots-only prefix', () => {
    assert.strictEqual(buildGeneratedNamespace('...', null), null);
  });

  it('handles single-segment prefix', () => {
    assert.strictEqual(buildGeneratedNamespace('MyCompany', 'Sales'), 'MyCompany.Sales');
  });

  it('handles prefix with spaces between segments', () => {
    assert.strictEqual(
      buildGeneratedNamespace('My Company . My App', 'Sales'),
      'MyCompany.MyApp.Sales',
    );
  });
});

describe('deriveFullNamespace', () => {
  const root = path.resolve(path.sep, 'root');

  it('prepends prefix to folder-derived namespace', () => {
    const filePath = path.join(root, 'src', 'Sales', 'Documents', 'MyPage.al');
    assert.strictEqual(
      deriveFullNamespace(filePath, root, 'src', 'Jakub.Ludwiczak'),
      'Jakub.Ludwiczak.Sales.Documents',
    );
  });

  it('returns prefix alone for file directly in baseFolder', () => {
    const filePath = path.join(root, 'src', 'MyPage.al');
    assert.strictEqual(
      deriveFullNamespace(filePath, root, 'src', 'Jakub.Ludwiczak'),
      'Jakub.Ludwiczak',
    );
  });

  it('returns null for file outside baseFolder even with prefix', () => {
    const filePath = path.join(path.sep, 'other', 'MyPage.al');
    assert.strictEqual(
      deriveFullNamespace(filePath, root, 'src', 'Jakub.Ludwiczak'),
      null,
    );
  });

  it('behaves like deriveNamespaceFromPath when prefix is empty', () => {
    const filePath = path.join(root, 'src', 'Sales', 'MyPage.al');
    assert.strictEqual(
      deriveFullNamespace(filePath, root, 'src', ''),
      'Sales',
    );
  });

  it('returns null for file in baseFolder root with no prefix', () => {
    const filePath = path.join(root, 'src', 'MyPage.al');
    assert.strictEqual(
      deriveFullNamespace(filePath, root, 'src', ''),
      null,
    );
  });

  it('normalizes prefix before combining', () => {
    const filePath = path.join(root, 'src', 'Sales', 'MyPage.al');
    assert.strictEqual(
      deriveFullNamespace(filePath, root, 'src', ' Jakub..Ludwiczak '),
      'Jakub.Ludwiczak.Sales',
    );
  });
});

// End-to-end scenarios that mirror the "Add namespace" command flow.
// The command calls deriveFullNamespace then inserts `namespace <result>;`.
describe('deriveFullNamespace — addNamespace command scenarios', () => {
  const root = path.resolve(path.sep, 'workspace');

  it('prefix + nested folders produces full namespace', () => {
    // The exact example from the problem statement
    const filePath = path.join(root, 'src', 'Sales', 'Documents', 'MyPage.al');
    assert.strictEqual(
      deriveFullNamespace(filePath, root, 'src', 'Jakub.Ludwiczak'),
      'Jakub.Ludwiczak.Sales.Documents',
    );
  });

  it('prefix + single folder produces two-part namespace', () => {
    const filePath = path.join(root, 'src', 'Sales', 'MyPage.al');
    assert.strictEqual(
      deriveFullNamespace(filePath, root, 'src', 'Jakub.Ludwiczak'),
      'Jakub.Ludwiczak.Sales',
    );
  });

  it('prefix only — file in baseFolder root', () => {
    const filePath = path.join(root, 'src', 'MyPage.al');
    assert.strictEqual(
      deriveFullNamespace(filePath, root, 'src', 'Jakub.Ludwiczak'),
      'Jakub.Ludwiczak',
    );
  });

  it('no prefix + nested folders uses folder segments only', () => {
    const filePath = path.join(root, 'src', 'Sales', 'Documents', 'MyPage.al');
    assert.strictEqual(
      deriveFullNamespace(filePath, root, 'src', ''),
      'Sales.Documents',
    );
  });

  it('no prefix + file in baseFolder root returns null', () => {
    const filePath = path.join(root, 'src', 'MyPage.al');
    assert.strictEqual(
      deriveFullNamespace(filePath, root, 'src', ''),
      null,
    );
  });

  it('file outside workspace returns null regardless of prefix', () => {
    const filePath = path.join(path.sep, 'tmp', 'stray', 'MyPage.al');
    assert.strictEqual(
      deriveFullNamespace(filePath, root, 'src', 'Jakub.Ludwiczak'),
      null,
    );
  });

  it('messy prefix is cleaned before combining', () => {
    const filePath = path.join(root, 'src', 'Sales', 'MyPage.al');
    assert.strictEqual(
      deriveFullNamespace(filePath, root, 'src', '  .Jakub..Ludwiczak. '),
      'Jakub.Ludwiczak.Sales',
    );
  });

  it('deep nesting with prefix', () => {
    const filePath = path.join(root, 'src', 'A', 'B', 'C', 'D', 'file.al');
    assert.strictEqual(
      deriveFullNamespace(filePath, root, 'src', 'Company.App'),
      'Company.App.A.B.C.D',
    );
  });
});
