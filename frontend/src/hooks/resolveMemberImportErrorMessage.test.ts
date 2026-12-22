import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveMemberImportErrorMessage } from './resolveMemberImportErrorMessage.ts';

describe('resolveMemberImportErrorMessage', () => {
  it('prefers details from interceptor Error (sem response)', () => {
    const err = new Error('Arquivo CSV inválido') as Error & {
      details?: string;
      status?: number;
    };
    err.details =
      'Delimitador do CSV ambíguo. O arquivo mistura vírgula, ponto e vírgula ou tab fora de aspas. Use um único separador em todo o arquivo.';
    err.status = 400;

    expectMessage(
      resolveMemberImportErrorMessage(err, 'Erro ao validar arquivo CSV'),
      /Delimitador do CSV ambíguo/
    );
  });

  it('reads details from axios-like response when present', () => {
    const err = {
      response: {
        status: 400,
        data: {
          error: 'Arquivo CSV inválido',
          details: 'Delimitador do CSV ambíguo…',
        },
      },
      message: 'Request failed',
    };
    expectMessage(
      resolveMemberImportErrorMessage(err, 'fallback'),
      /Delimitador do CSV ambíguo/
    );
  });

  it('falls back to Error.message when details are absent', () => {
    assert.equal(
      resolveMemberImportErrorMessage(new Error('Falha genérica'), 'fallback'),
      'Falha genérica'
    );
  });
});

function expectMessage(actual: string, pattern: RegExp) {
  assert.match(actual, pattern);
}
