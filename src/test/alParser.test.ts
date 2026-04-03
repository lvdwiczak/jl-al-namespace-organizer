import * as assert from 'assert';
import { extractNamespace, extractALObjectType, findNamespaceInsertionLine } from '../core/alParser';

describe('extractNamespace', () => {
  it('extracts a simple namespace', () => {
    assert.strictEqual(
      extractNamespace('namespace MyCompany.Sales;\npage 50100 "P" {}'),
      'MyCompany.Sales',
    );
  });

  it('returns null when no namespace is present', () => {
    assert.strictEqual(
      extractNamespace('page 50100 "P" {}'),
      null,
    );
  });

  it('returns null for empty content', () => {
    assert.strictEqual(extractNamespace(''), null);
  });

  it('ignores namespace inside a line comment', () => {
    assert.strictEqual(
      extractNamespace('// namespace Fake.NS;\npage 50100 "P" {}'),
      null,
    );
  });

  it('ignores namespace inside a block comment', () => {
    assert.strictEqual(
      extractNamespace('/* namespace Fake.NS; */\npage 50100 "P" {}'),
      null,
    );
  });

  it('ignores namespace after the object declaration', () => {
    assert.strictEqual(
      extractNamespace('page 50100 "P" {\n  namespace After.Object;\n}'),
      null,
    );
  });

  it('handles leading whitespace before namespace', () => {
    assert.strictEqual(
      extractNamespace('   namespace  Indented.NS;\npage 50100 "P" {}'),
      'Indented.NS',
    );
  });

  it('handles CRLF line endings', () => {
    assert.strictEqual(
      extractNamespace('namespace CRLF.Test;\r\npage 50100 "P" {}'),
      'CRLF.Test',
    );
  });

  it('extracts single-segment namespace', () => {
    assert.strictEqual(
      extractNamespace('namespace SingleSegment;\npage 50100 "P" {}'),
      'SingleSegment',
    );
  });

  it('extracts namespace after comments', () => {
    assert.strictEqual(
      extractNamespace('// Header\n/* Block */\nnamespace After.Comments;\ncodeunit 1 "C" {}'),
      'After.Comments',
    );
  });

  it('handles object declaration at very start of file (index 0)', () => {
    assert.strictEqual(
      extractNamespace('page 50100 "P" {}'),
      null,
    );
  });

  it('handles multi-line block comment before namespace', () => {
    const content = [
      '/*',
      '  Long block comment',
      '  spanning multiple lines',
      '*/',
      'namespace MultiLine.Block;\ncodeunit 1 "C" {}',
    ].join('\n');
    assert.strictEqual(extractNamespace(content), 'MultiLine.Block');
  });
});

describe('extractALObjectType', () => {
  it('extracts page', () => {
    assert.strictEqual(extractALObjectType('page 50100 "P" {}'), 'page');
  });

  it('extracts table', () => {
    assert.strictEqual(extractALObjectType('table 50100 "T" {}'), 'table');
  });

  it('extracts codeunit', () => {
    assert.strictEqual(extractALObjectType('codeunit 50100 "C" {}'), 'codeunit');
  });

  it('extracts tableextension', () => {
    assert.strictEqual(
      extractALObjectType('tableextension 50100 "TE" extends "Base" {}'),
      'tableextension',
    );
  });

  it('extracts permissionset', () => {
    assert.strictEqual(extractALObjectType('permissionset 50100 "PS" {}'), 'permissionset');
  });

  it('extracts enum', () => {
    assert.strictEqual(extractALObjectType('enum 50100 "E" {}'), 'enum');
  });

  it('extracts interface', () => {
    assert.strictEqual(extractALObjectType('interface "IMyInterface" {}'), 'interface');
  });

  it('is case insensitive', () => {
    assert.strictEqual(extractALObjectType('PAGE 50100 "P" {}'), 'page');
    assert.strictEqual(extractALObjectType('Codeunit 50100 "C" {}'), 'codeunit');
  });

  it('extracts type after namespace', () => {
    assert.strictEqual(
      extractALObjectType('namespace X.Y;\nreport 50100 "R" {}'),
      'report',
    );
  });

  it('returns null for empty content', () => {
    assert.strictEqual(extractALObjectType(''), null);
  });

  it('returns null for unknown type', () => {
    assert.strictEqual(extractALObjectType('widget 50100 "W" {}'), null);
  });

  it('ignores type inside line comment', () => {
    assert.strictEqual(extractALObjectType('// page 50100 "P" {}'), null);
  });

  it('ignores type inside block comment', () => {
    assert.strictEqual(extractALObjectType('/* page 50100 "P" {} */'), null);
  });
});

describe('findNamespaceInsertionLine', () => {
  it('returns 0 for empty file', () => {
    assert.strictEqual(findNamespaceInsertionLine([]), 0);
  });

  it('returns 0 when code starts at line 0', () => {
    assert.strictEqual(findNamespaceInsertionLine(['page 50100 "P" {}']), 0);
  });

  it('skips single-line comments', () => {
    assert.strictEqual(
      findNamespaceInsertionLine(['// comment', 'page 50100 "P" {}']),
      1,
    );
  });

  it('skips multi-line block comments', () => {
    assert.strictEqual(
      findNamespaceInsertionLine(['/* start', '   middle', '   end */', 'page 50100 "P" {}']),
      3,
    );
  });

  it('skips single-line block comment', () => {
    assert.strictEqual(
      findNamespaceInsertionLine(['/* single line */', 'page 50100 "P" {}']),
      1,
    );
  });

  it('skips blank lines', () => {
    assert.strictEqual(
      findNamespaceInsertionLine(['', '', 'page 50100 "P" {}']),
      2,
    );
  });

  it('skips mixed comments and blanks', () => {
    assert.strictEqual(
      findNamespaceInsertionLine(['// comment', '', '/* block */', '', 'page 50100 "P" {}']),
      4,
    );
  });

  it('returns past end for comment-only file', () => {
    assert.strictEqual(
      findNamespaceInsertionLine(['// only a comment']),
      1,
    );
  });

  it('handles multiple consecutive block comments', () => {
    assert.strictEqual(
      findNamespaceInsertionLine(['/* a */', '/* b */', 'page 1 "P" {}']),
      2,
    );
  });
});
