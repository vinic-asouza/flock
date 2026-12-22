import {
  CSV_IMPORT_SKIP_FIELD_IDS,
  memberCsvFieldLabels,
} from '../pdf/listFields';
import {
  collectInvalidChildBirthDates,
  countDelimiterOutsideQuotes,
  CsvDelimiterAmbiguousError,
  detectDelimiter,
  isImportSkippedHeader,
  listSkippedImportHeaders,
  mapColumns,
  normalizeAdmission,
  normalizeDate,
  normalizeRow,
  parseCSV,
} from '../csvParser';

describe('csvParser mapColumns', () => {
  it('should map official CSV export labels to member fields', () => {
    const headers = Object.entries(memberCsvFieldLabels)
      .filter(([id]) => !(CSV_IMPORT_SKIP_FIELD_IDS as readonly string[]).includes(id))
      .map(([, label]) => label);

    const row: Record<string, string> = {};
    headers.forEach((header) => {
      row[header] = 'x';
    });

    const [mapped] = mapColumns([row]);

    expect(mapped.name).toBe('x');
    expect(mapped.birth).toBe('x');
    expect(mapped.hometown).toBe('x');
    expect(mapped.wedding_date).toBe('x');
    expect(mapped.spouse_is_member).toBe('x');
    expect(mapped.father_is_member).toBe('x');
    expect(mapped.mother_is_member).toBe('x');
    expect(mapped.address_number).toBe('x');
    expect(mapped.admission).toBe('x');
    expect(mapped.admission_date).toBe('x');
    expect(mapped.nationality).toBe('x');
    expect(mapped.age).toBeUndefined();
    expect(mapped.active).toBeUndefined();
    expect(mapped.congregation).toBeUndefined();
    expect(mapped.congregation_id).toBeUndefined();
  });

  it('should ignore idade, status and congregação headers', () => {
    expect(isImportSkippedHeader('Idade')).toBe(true);
    expect(isImportSkippedHeader('Status')).toBe(true);
    expect(isImportSkippedHeader('Congregação')).toBe(true);

    const [mapped] = mapColumns([{
      Nome: 'Ana',
      Idade: '30',
      Status: 'Ativo',
      Congregação: 'Sede',
    }]);

    expect(mapped.name).toBe('Ana');
    expect(mapped.age).toBeUndefined();
    expect(mapped.active).toBeUndefined();
    expect(mapped.congregation).toBeUndefined();
  });

  it('should list skipped import headers for user warnings', () => {
    expect(listSkippedImportHeaders(['Nome', 'Idade', 'Congregação', 'Status', 'Email'])).toEqual([
      'Idade',
      'Congregação',
      'Status',
    ]);
    expect(listSkippedImportHeaders(['Nome', 'Email'])).toEqual([]);
  });

  it('should still accept legacy nationality, document and baptism columns', () => {
    const [mapped] = mapColumns([{
      'Nacionalidade (legado)': 'Brasileira',
      'CPF/Documento (legado)': '123',
      'Data de Batismo': '01/01/2000',
    }]);

    expect(mapped.nationality).toBe('Brasileira');
    expect(mapped.document).toBe('123');
    expect(mapped.baptism_date).toBe('01/01/2000');
  });
});

describe('normalizeDate', () => {
  it('accepts valid DD/MM/YYYY and ISO dates', () => {
    const ddmm = normalizeDate('15/03/1990');
    expect(ddmm).not.toBeNull();
    expect(ddmm!.getFullYear()).toBe(1990);
    expect(ddmm!.getMonth()).toBe(2);
    expect(ddmm!.getDate()).toBe(15);

    const iso = normalizeDate('1990-03-15');
    expect(iso).not.toBeNull();
    expect(iso!.toISOString().startsWith('1990-03-15')).toBe(true);
  });

  it('accepts Brazilian d/m/aaaa with 1 or 2 digits', () => {
    const single = normalizeDate('5/3/1990');
    expect(single).not.toBeNull();
    expect(single!.getFullYear()).toBe(1990);
    expect(single!.getMonth()).toBe(2);
    expect(single!.getDate()).toBe(5);

    const mixed = normalizeDate('5/03/1990');
    expect(mixed).not.toBeNull();
    expect(mixed!.getDate()).toBe(5);
    expect(mixed!.getMonth()).toBe(2);
  });

  it('rejects invalid calendar dates without Date overflow', () => {
    expect(normalizeDate('32/13/1990')).toBeNull();
    expect(normalizeDate('31/02/1990')).toBeNull();
    expect(normalizeDate('29/02/1991')).toBeNull();
    expect(normalizeDate('1990-02-31')).toBeNull();
  });

  it('accepts 29/02 on leap years only', () => {
    expect(normalizeDate('29/02/2000')).not.toBeNull();
    expect(normalizeDate('29/02/1900')).toBeNull();
  });

  it('rejects mixed slash and hyphen in the same date value', () => {
    expect(normalizeDate('10-12/2030')).toBeNull();
    expect(normalizeDate('10/12-2030')).toBeNull();
  });
});

describe('countDelimiterOutsideQuotes', () => {
  it('ignores commas inside quoted fields', () => {
    expect(
      countDelimiterOutsideQuotes('Nome;Telefone;"Endereço, número"', ',')
    ).toBe(0);
    expect(
      countDelimiterOutsideQuotes('Nome;Telefone;"Endereço, número"', ';')
    ).toBe(2);
  });

  it('handles escaped quotes inside a field', () => {
    // Campo "a,"b"" seguido de ;c — a vírgula fica dentro das aspas
    expect(countDelimiterOutsideQuotes('"a,""b""";c', ';')).toBe(1);
    expect(countDelimiterOutsideQuotes('"a,""b""";c', ',')).toBe(0);
  });
});

describe('detectDelimiter', () => {
  it('prefers the dominant delimiter on the header line', () => {
    expect(detectDelimiter('a;b;c;d\n1;2;3;4')).toBe(';');
    expect(detectDelimiter('a,b,c,d\n1,2,3,4')).toBe(',');
  });

  it('accepts semicolon CSV with commas only inside quotes', () => {
    expect(
      detectDelimiter('Nome;Telefone;"Endereço, número"\nAna;11999999999;"Rua A, 10"')
    ).toBe(';');
  });

  it('throws CsvDelimiterAmbiguousError when delimiters mix outside quotes', () => {
    expect(() => detectDelimiter('a,b;c,d\n1,2;3,4')).toThrow(CsvDelimiterAmbiguousError);
    expect(() => detectDelimiter('a,b;c,d\n1,2;3,4')).toThrow(/ambíguo/i);
  });
});

describe('collectInvalidChildBirthDates', () => {
  it('flags invalid child birth in pipe-delimited format', () => {
    const invalid = collectInvalidChildBirthDates('Filho A|32/13/2020');
    expect(invalid).toEqual([{ value: '32/13/2020' }]);
  });

  it('flags invalid child birth in JSON array format', () => {
    const invalid = collectInvalidChildBirthDates(
      JSON.stringify([{ name: 'Filho A', birth: 'not-a-date' }])
    );
    expect(invalid).toHaveLength(1);
    expect(invalid[0].value).toBe('not-a-date');
  });

  it('ignores empty child birth', () => {
    expect(collectInvalidChildBirthDates('Filho A|')).toEqual([]);
  });
});

describe('parseCSV ambiguous delimiter', () => {
  it('surfaces mixed delimiters outside quotes as CsvDelimiterAmbiguousError', () => {
    const buffer = Buffer.from('a,b;c\n1,2;3', 'utf8');
    expect(() => parseCSV(buffer)).toThrow(CsvDelimiterAmbiguousError);
  });

  it('parses semicolon CSV when commas appear only inside quotes', () => {
    const csv = 'Nome;Telefone;Endereço\nAna;11999999999;"Rua A, 10"\n';
    const rows = parseCSV(Buffer.from(csv, 'utf8'));
    expect(rows).toHaveLength(1);
    expect(rows[0].Nome || rows[0].nome).toBeTruthy();
    const address =
      rows[0]['Endereço'] ?? rows[0]['Endereco'] ?? rows[0].endereço ?? rows[0].endereco;
    expect(String(address)).toContain('Rua A, 10');
  });
});

describe('normalizeAdmission', () => {
  it('normalizes Transferência with accent to canonical Transferencia', () => {
    expect(normalizeAdmission('Transferência')).toBe('Transferencia');
    expect(normalizeAdmission('transferencia')).toBe('Transferencia');
    expect(normalizeAdmission('  TRANSFERÊNCIA  ')).toBe('Transferencia');
  });

  it('normalizes other admission types ignoring accents and case', () => {
    expect(normalizeAdmission('reconciliacao')).toBe('Reconciliação');
    expect(normalizeAdmission('profissao de fe')).toBe('Profissão de fé');
    expect(normalizeAdmission('batismo infantil')).toBe('Batismo Infantil');
    expect(normalizeAdmission('valor desconhecido')).toBeNull();
  });

  it('applies normalizeAdmission inside normalizeRow', () => {
    const row = normalizeRow({ admission: 'Transferência' });
    expect(row.admission).toBe('Transferencia');
  });
});
