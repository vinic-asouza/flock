/**
 * Unit tests for convertIntegrationMember (DEV-268).
 * Mocks Supabase query chains (same pattern as integrationValidations.nameUniqueness).
 */

const mockFrom = jest.fn();

jest.mock('../../services/supabase', () => ({
  supabaseAdmin: {
    from: (...args: unknown[]) => mockFrom(...args),
  },
}));

jest.mock('../../utils/planLimits', () => ({
  checkMemberLimit: jest.fn().mockResolvedValue({
    canAdd: true,
    currentCount: 1,
    limit: 100,
    remaining: 99,
    planType: '100',
    message: undefined,
  }),
}));

jest.mock('../../utils/auditLogger', () => ({
  logAudit: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../utils/logger', () => ({
  debug: jest.fn(),
  error: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
}));

import { convertIntegrationMember } from '../integrationController';
import { AuthRequest } from '../../types';
import { Response } from 'express';

const CHURCH_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const CONG_ID = '11111111-1111-4111-8111-111111111111';
const INTEGRATION_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const MEMBER_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

type QueryResult = { data: unknown; error: unknown };

function createChain(result: QueryResult, hooks?: {
  onInsert?: (rows: unknown) => void;
  onUpdate?: (payload: unknown) => void;
}) {
  const chain: Record<string, unknown> = {};
  const passthrough = (..._args: unknown[]) => chain;

  chain.select = jest.fn(passthrough);
  chain.eq = jest.fn(passthrough);
  chain.neq = jest.fn(passthrough);
  chain.delete = jest.fn(passthrough);
  chain.insert = jest.fn((rows: unknown) => {
    hooks?.onInsert?.(rows);
    return chain;
  });
  chain.update = jest.fn((payload: unknown) => {
    hooks?.onUpdate?.(payload);
    return chain;
  });
  chain.single = jest.fn(() => Promise.resolve(result));
  chain.then = (
    onFulfilled?: (value: QueryResult) => unknown,
    onRejected?: (reason: unknown) => unknown
  ) => Promise.resolve(result).then(onFulfilled, onRejected);

  return chain;
}

function makeReq(body: Record<string, unknown>): AuthRequest {
  return {
    user: { id: 'user-1', email: 'admin@igreja.com' },
    church: {
      churchId: CHURCH_ID,
      role: 'admin',
      accessAllCongregations: true,
      congregationIds: [],
    },
    params: { id: INTEGRATION_ID },
    body,
  } as unknown as AuthRequest;
}

function makeRes() {
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  };
  return res as unknown as Response & {
    status: jest.Mock;
    json: jest.Mock;
  };
}

const integrationMember = {
  id: INTEGRATION_ID,
  name: 'Maria Silva',
  birth: '1990-05-20',
  gender: 'feminino',
  marital_status: 'solteiro',
  phone: '11999999999',
  whatsapp: '11999999999',
  expected_congregation_id: CONG_ID,
  expected_admission_type: 'batismo',
  status: 'em_progresso',
  church_id: CHURCH_ID,
};

/** Payload típico do MemberForm no ConvertIntegrationModal */
function formPayload(overrides: Record<string, unknown> = {}) {
  return {
    name: 'Maria Silva',
    birth: '1990-05-20',
    gender: 'Feminino',
    marital_status: 'Solteiro',
    phone: '11999999999',
    whatsapp: '11999999999',
    email: 'maria@igreja.com',
    address: 'Rua das Flores',
    city: 'São Paulo',
    state: 'SP',
    admission: 'Batismo',
    admission_date: '2020-05-10',
    congregation_id: CONG_ID,
    groups: [],
    children: [],
    minor_without_own_contact: false,
    communication_consent: true,
    acknowledgeDuplicates: false,
    ...overrides,
  };
}

describe('convertIntegrationMember', () => {
  let fromQueue: Array<(table: string) => ReturnType<typeof createChain>>;

  beforeEach(() => {
    jest.clearAllMocks();
    fromQueue = [];
    mockFrom.mockImplementation((table: string) => {
      const next = fromQueue.shift();
      if (!next) {
        throw new Error(`Unexpected supabase.from('${table}') — queue empty`);
      }
      return next(table);
    });
  });

  afterEach(() => {
    expect(fromQueue).toHaveLength(0);
  });

  it('insert omits form control fields, maps consent, and marks integrante as integrado', async () => {
    let insertedRows: unknown;
    let statusUpdate: unknown;

    fromQueue.push(
      () => createChain({ data: integrationMember, error: null }),
      () => createChain({ data: [], error: null }),
      () =>
        createChain(
          { data: { id: MEMBER_ID, name: 'Maria Silva' }, error: null },
          {
            onInsert: (rows) => {
              insertedRows = rows;
            },
          }
        ),
      () =>
        createChain(
          {
            data: { ...integrationMember, status: 'integrado' },
            error: null,
          },
          {
            onUpdate: (payload) => {
              statusUpdate = payload;
            },
          }
        )
    );

    const req = makeReq(
      formPayload({ acknowledgeDuplicates: true, communication_consent: true })
    );
    const res = makeRes();

    await convertIntegrationMember(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        member: expect.objectContaining({ id: MEMBER_ID }),
        integrationMember: expect.objectContaining({ status: 'integrado' }),
      })
    );

    expect(Array.isArray(insertedRows)).toBe(true);
    const insertPayload = (insertedRows as Record<string, unknown>[])[0];
    expect(insertPayload).not.toHaveProperty('acknowledgeDuplicates');
    expect(insertPayload).not.toHaveProperty('communication_consent');
    expect(insertPayload).not.toHaveProperty('groups');
    expect(insertPayload.communication_consent_at).toEqual(expect.any(String));
    expect(insertPayload.communication_consent_source).toBe('internal');
    expect(insertPayload.church_id).toBe(CHURCH_ID);
    expect(statusUpdate).toEqual({ status: 'integrado' });

    expect(mockFrom).toHaveBeenCalledWith('integration_members');
    expect(mockFrom).toHaveBeenCalledWith('members');
  });

  it('returns 409 DUPLICATE_CONFIRMATION_REQUIRED without inserting when duplicates are unacked', async () => {
    const insertSpies: jest.Mock[] = [];

    fromQueue.push(
      () => {
        const chain = createChain({ data: integrationMember, error: null });
        insertSpies.push(chain.insert as jest.Mock);
        return chain;
      },
      () => {
        const chain = createChain({
          data: [
            {
              id: 'existing-member',
              name: 'Maria Silva',
              birth: '1990-05-20',
              email: 'maria@igreja.com',
            },
          ],
          error: null,
        });
        insertSpies.push(chain.insert as jest.Mock);
        return chain;
      }
    );

    const req = makeReq(
      formPayload({ acknowledgeDuplicates: false, communication_consent: true })
    );
    const res = makeRes();

    await convertIntegrationMember(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Possível duplicidade',
      code: 'DUPLICATE_CONFIRMATION_REQUIRED',
      warnings: expect.arrayContaining(['name_birth', 'email']),
    });
    expect(insertSpies.every((spy) => spy.mock.calls.length === 0)).toBe(true);
    expect(mockFrom.mock.calls).toEqual([
      ['integration_members'],
      ['members'],
    ]);
  });

  it('inserts when duplicates exist but acknowledgeDuplicates is true', async () => {
    let insertedRows: unknown;

    fromQueue.push(
      () => createChain({ data: integrationMember, error: null }),
      () =>
        createChain({
          data: [
            {
              id: 'existing-member',
              name: 'Maria Silva',
              birth: '1990-05-20',
              email: 'maria@igreja.com',
            },
          ],
          error: null,
        }),
      () =>
        createChain(
          { data: { id: MEMBER_ID, name: 'Maria Silva' }, error: null },
          {
            onInsert: (rows) => {
              insertedRows = rows;
            },
          }
        ),
      () =>
        createChain({
          data: { ...integrationMember, status: 'integrado' },
          error: null,
        })
    );

    const req = makeReq(
      formPayload({ acknowledgeDuplicates: true, communication_consent: false })
    );
    const res = makeRes();

    await convertIntegrationMember(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(Array.isArray(insertedRows)).toBe(true);
    const insertPayload = (insertedRows as Record<string, unknown>[])[0];
    expect(insertPayload).not.toHaveProperty('acknowledgeDuplicates');
    expect(insertPayload.communication_consent_at).toBeNull();
    expect(insertPayload.communication_consent_source).toBeNull();
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        integrationMember: expect.objectContaining({ status: 'integrado' }),
      })
    );
  });
});
