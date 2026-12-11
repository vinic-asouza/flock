import * as fs from 'fs';
import * as path from 'path';

const PRICE_200 = 'price_1UlXH5FdttjmJlw9Pd1Rym2Z';
const CHURCH_ID = 'c8932949-c48c-4e56-a60b-e86f21d1e76e';

const churchUpdates: Array<Record<string, unknown>> = [];
const subscriptionEvents: Array<Record<string, unknown>> = [];

const retrieveSubscription = jest.fn();

function createThenableQuery(result: { data: unknown; error: null }) {
  const query: Record<string, unknown> = {};
  const self = () => query;
  const methods = [
    'select',
    'eq',
    'neq',
    'update',
    'insert',
    'filter',
    'gt',
    'order',
    'limit',
  ];

  for (const method of methods) {
    query[method] = jest.fn((...args: unknown[]) => {
      if (method === 'update' && args[0] && typeof args[0] === 'object') {
        churchUpdates.push(args[0] as Record<string, unknown>);
      }
      if (method === 'insert' && args[0] && typeof args[0] === 'object') {
        const payload = args[0] as Record<string, unknown>;
        if ('event_type' in payload) {
          subscriptionEvents.push(payload);
        }
      }
      return query;
    });
  }

  query.maybeSingle = jest.fn(async () => result);
  query.single = jest.fn(async () => result);
  // Some callers treat the builder as thenable
  (query as { then?: unknown }).then = undefined;
  void self;
  return query;
}

jest.mock('../stripe', () => ({
  stripe: {
    subscriptions: {
      retrieve: (...args: unknown[]) => retrieveSubscription(...args),
    },
  },
  STRIPE_PRICE_IDS: {
    '200': PRICE_200,
    '500': 'price_500',
    '800': 'price_800',
  },
}));

jest.mock('../supabase', () => ({
  supabaseAdmin: {
    from: jest.fn((table: string) => {
      if (table === 'churches') {
        return createThenableQuery({
          data: {
            id: CHURCH_ID,
            name: 'Teste Billing',
            last_stripe_event_created: 0,
            user_id: null,
            subscription_status: 'active',
            plan_type: '200',
            subscription_end_date: null,
            stripe_subscription_id: 'sub_1UlYP4FdttjmJlw9QYsJHoI9',
          },
          error: null,
        });
      }
      if (table === 'church_subscription_events') {
        return createThenableQuery({ data: null, error: null });
      }
      if (table === 'pending_subscriptions') {
        return createThenableQuery({ data: null, error: null });
      }
      if (table === 'audit_logs') {
        return createThenableQuery({ data: null, error: null });
      }
      return createThenableQuery({ data: null, error: null });
    }),
  },
}));

jest.mock('../stripeTenantService', () => ({
  assertCheckoutCustomerMatchesChurch: jest.fn(async () => undefined),
}));

jest.mock('../emailService', () => ({
  sendEmail: jest.fn(async () => undefined),
}));

jest.mock('../opsAlertService', () => ({
  sendOpsAlert: jest.fn(),
}));

jest.mock('../../utils/sentryBilling', () => ({
  captureBillingException: jest.fn(),
}));

jest.mock('../../utils/billingMetrics', () => ({
  recordWebhookMetrics: jest.fn(),
  recordSubscriptionEventInsertFailed: jest.fn(),
}));

import {
  getSubscriptionEndDate,
  handleCheckoutCompleted,
  handlePaymentSucceeded,
} from '../stripeWebhookService';

const fixturesDir = path.join(__dirname, '../../test/fixtures/stripe');

function loadFixture<T>(name: string): T {
  return JSON.parse(fs.readFileSync(path.join(fixturesDir, name), 'utf8')) as T;
}

describe('stripe webhook clover compatibility', () => {
  beforeEach(() => {
    churchUpdates.length = 0;
    subscriptionEvents.length = 0;
    retrieveSubscription.mockReset();
  });

  it('applies invoice.payment_succeeded subscription + period to the church (clover fixture)', async () => {
    const invoiceEvent = loadFixture<{
      created: number;
      data: { object: unknown };
    }>('invoice.payment_succeeded.json');
    const subscriptionEvent = loadFixture<{ data: { object: unknown } }>(
      'customer.subscription.created.json'
    );

    retrieveSubscription.mockResolvedValue(subscriptionEvent.data.object);

    await handlePaymentSucceeded(
      invoiceEvent.data.object as never,
      invoiceEvent.created
    );

    expect(retrieveSubscription).toHaveBeenCalledWith('sub_1UlYP4FdttjmJlw9QYsJHoI9');

    const churchUpdate = churchUpdates.find(
      (row) => row.subscription_status === 'active' && 'subscription_start_date' in row
    );
    expect(churchUpdate).toBeDefined();
    expect(churchUpdate?.subscription_start_date).toBe(
      new Date(1797013124 * 1000).toISOString()
    );
    expect(churchUpdate?.subscription_end_date).toBe(
      new Date(1799691524 * 1000).toISOString()
    );
    expect(churchUpdate?.plan_type).toBe('200');
  });

  it('fills subscription_start_date from items.data[0] on checkout path', async () => {
    const checkoutEvent = loadFixture<{
      created: number;
      data: { object: unknown };
    }>('checkout.session.completed.json');
    const subscriptionEvent = loadFixture<{ data: { object: unknown } }>(
      'customer.subscription.created.json'
    );

    retrieveSubscription.mockResolvedValue(subscriptionEvent.data.object);

    await handleCheckoutCompleted(
      checkoutEvent.data.object as never,
      checkoutEvent.created
    );

    const churchUpdate = churchUpdates.find(
      (row) => 'subscription_start_date' in row && 'stripe_subscription_id' in row
    );
    expect(churchUpdate?.subscription_start_date).toBe(
      new Date(1797013124 * 1000).toISOString()
    );
    expect(churchUpdate?.stripe_subscription_id).toBe('sub_1UlYP4FdttjmJlw9QYsJHoI9');
  });

  it('still applies period from legacy root current_period_* fields', async () => {
    const legacyInvoice = {
      id: 'in_legacy',
      customer: 'cus_legacy',
      subscription: 'sub_legacy',
    };
    const legacySubscription = {
      id: 'sub_legacy',
      status: 'active',
      cancel_at: null,
      canceled_at: null,
      current_period_start: 1_700_000_000,
      current_period_end: 1_702_592_000,
      items: {
        data: [
          {
            price: { id: PRICE_200 },
          },
        ],
      },
      latest_invoice: null,
    };

    retrieveSubscription.mockResolvedValue(legacySubscription);

    await handlePaymentSucceeded(legacyInvoice as never, 1_700_000_100);

    const churchUpdate = churchUpdates.find(
      (row) => row.subscription_status === 'active' && 'subscription_start_date' in row
    );
    expect(churchUpdate?.subscription_start_date).toBe(
      new Date(1_700_000_000 * 1000).toISOString()
    );
    expect(churchUpdate?.subscription_end_date).toBe(
      new Date(1_702_592_000 * 1000).toISOString()
    );
  });

  it('getSubscriptionEndDate prefers item period end over missing root field', () => {
    const end = getSubscriptionEndDate({
      status: 'active',
      cancel_at: null,
      canceled_at: null,
      items: {
        data: [{ current_period_end: 1799691524 }],
      },
    });
    expect(end?.toISOString()).toBe(new Date(1799691524 * 1000).toISOString());
  });
});
