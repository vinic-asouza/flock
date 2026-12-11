import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MEMBER_CSV_EXPORT_FIELD_OPTIONS,
  MEMBER_PDF_EXPORT_FIELD_OPTIONS,
} from './memberExportFields.ts';

describe('memberExportFields catalogs', () => {
  it('PDF inclui Idade', () => {
    assert.ok(MEMBER_PDF_EXPORT_FIELD_OPTIONS.some((field) => field.id === 'age'));
  });

  it('CSV não inclui Idade', () => {
    assert.ok(!MEMBER_CSV_EXPORT_FIELD_OPTIONS.some((field) => field.id === 'age'));
  });
});
