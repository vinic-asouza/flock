import * as fs from 'fs';
import * as path from 'path';

const PRICE_200 = 'price_1UlXH5FdttjmJlw9Pd1Rym2Z';
const CHURCH_ID = 'c8932949-c48c-4e56-a60b-e86f21d1e76e';

const churchUpdates: Array<Record<string, unknown>> = [];
const subscriptionEvents: Array<Record<string, unknown>> = [];

const retrieveSubscription = jest.fn();

function createThenableQuery(result: { data: unknown; error: null }) {
  const query: Record<string, unknown> = {};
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
  (query as { then?: unknown }).then = undefined;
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
  handlePaymentFailed,
  handlePaymentSucceeded,
  handleSubscriptionUpdated,
} from '../stripeWebhookService';

const fixturesDir = path.join(__dirname, '../../test/fixtures/stripe');

function loadFixture<T>(name: string): T {
  return JSON.parse(fs.readFileSync(path.join(fixturesDir, name), 'utf8')) as T;
}

function loadSubscriptionObject(): Record<string, unknown> {
  const event = loadFixture<{ data: { object: Record<string, unknown> } }>(
    'customer.subscription.created.json'
  );
  return structuredClone(event.data.object);
}

describe('getSubscriptionEndDate semantics', () => {
  it('returns null for active subscription without scheduled cancel (clover item period)', () => {
    const end = getSubscriptionEndDate({
      status: 'active',
      cancel_at: null,
      canceled_at: null,
      cancel_at_period_end: false,
      items: {
        data: [{ current_period_end: 1799691524 }],
      },
    });
    expect(end).toBeNull();
  });

  it('uses cancel_at when present', () => {
    const end = getSubscriptionEndDate({
      status: 'active',
      cancel_at: 1799691524,
      cancel_at_period_end: true,
      items: { data: [{ current_period_end: 1799691524 }] },
    });
    expect(end?.toISOString()).toBe(new Date(1799691524 * 1000).toISOString());
  });

  it('uses item period end when cancel_at_period_end without cancel_at', () => {
    const end = getSubscriptionEndDate({
      status: 'active',
      cancel_at: null,
      cancel_at_period_end: true,
      items: { data: [{ current_period_end: 1799691524 }] },
    });
    expect(end?.toISOString()).toBe(new Date(1799691524 * 1000).toISOString());
  });

  it('uses period end for canceled status when cancel_at absent', () => {
    const end = getSubscriptionEndDate({
      status: 'canceled',
      cancel_at: null,
      canceled_at: 1797013124,
      cancel_at_period_end: false,
      items: { data: [{ current_period_end: 1799691524 }] },
    });
    expect(end?.toISOString()).toBe(new Date(1797013124 * 1000).toISOString());
  });
});

describe('stripe webhook clover compatibility', () => {
  beforeEach(() => {
    churchUpdates.length = 0;
    subscriptionEvents.length = 0;
    retrieveSubscription.mockReset();
  });

  it('applies invoice.payment_succeeded without filling subscription_end_date on active renew', async () => {
    const invoiceEvent = loadFixture<{
      created: number;
      data: { object: unknown };
    }>('invoice.payment_succeeded.json');
    const subscription = loadSubscriptionObject();

    retrieveSubscription.mockResolvedValue(subscription);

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
    expect(churchUpdate?.subscription_end_date).toBeNull();
    expect(churchUpdate?.plan_type).toBe('200');
  });

  it('fills subscription_end_date on payment_succeeded when cancel is scheduled', async () => {
    const invoiceEvent = loadFixture<{
      created: number;
      data: { object: unknown };
    }>('invoice.payment_succeeded.json');
    const subscription = loadSubscriptionObject();
    subscription.cancel_at_period_end = true;
    subscription.cancel_at = 1799691524;

    retrieveSubscription.mockResolvedValue(subscription);

    await handlePaymentSucceeded(
      invoiceEvent.data.object as never,
      invoiceEvent.created
    );

    const churchUpdate = churchUpdates.find(
      (row) => row.subscription_status === 'active' && 'subscription_end_date' in row
    );
    expect(churchUpdate?.subscription_end_date).toBe(
      new Date(1799691524 * 1000).toISOString()
    );
  });

  it('fills subscription_start_date from items.data[0] on checkout path', async () => {
    const checkoutEvent = loadFixture<{
      created: number;
      data: { object: unknown };
    }>('checkout.session.completed.json');
    const subscription = loadSubscriptionObject();

    retrieveSubscription.mockResolvedValue(subscription);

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
    expect(churchUpdate?.subscription_end_date).toBeNull();
    expect(churchUpdate?.stripe_subscription_id).toBe('sub_1UlYP4FdttjmJlw9QYsJHoI9');
  });

  it('still applies period start from legacy root current_period_* without end_date', async () => {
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
      cancel_at_period_end: false,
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
    expect(churchUpdate?.subscription_end_date).toBeNull();
  });

  it('handleSubscriptionUpdated sets period start and leaves end_date null when active', async () => {
    const subscription = loadSubscriptionObject();

    await handleSubscriptionUpdated(subscription as never, 1797013126);

    const churchUpdate = churchUpdates.find(
      (row) => 'subscription_start_date' in row && 'stripe_subscription_id' in row
    );
    expect(churchUpdate?.subscription_start_date).toBe(
      new Date(1797013124 * 1000).toISOString()
    );
    expect(churchUpdate?.subscription_end_date).toBeNull();
    expect(churchUpdate?.subscription_status).toBe('active');
    expect(churchUpdate?.plan_type).toBe('200');
  });

  it('handleSubscriptionUpdated fills end_date for scheduled cancellation (clover item period)', async () => {
    const subscription = loadSubscriptionObject();
    subscription.cancel_at_period_end = true;
    subscription.cancel_at = null;

    await handleSubscriptionUpdated(subscription as never, 1797013126);

    const churchUpdate = churchUpdates.find(
      (row) => 'subscription_end_date' in row && row.subscription_status === 'active'
    );
    expect(churchUpdate?.subscription_end_date).toBe(
      new Date(1799691524 * 1000).toISOString()
    );
  });

  it('handlePaymentFailed reads clover invoice subscription id and sets past_due', async () => {
    const invoiceEvent = loadFixture<{
      created: number;
      data: { object: Record<string, unknown> };
    }>('invoice.payment_succeeded.json');
    const failedInvoice = {
      ...invoiceEvent.data.object,
      id: 'in_failed_clover',
      status: 'open',
    };
    const subscription = loadSubscriptionObject();
    retrieveSubscription.mockResolvedValue(subscription);

    await handlePaymentFailed(failedInvoice as never, invoiceEvent.created);

    expect(retrieveSubscription).toHaveBeenCalledWith('sub_1UlYP4FdttjmJlw9QYsJHoI9');

    const churchUpdate = churchUpdates.find(
      (row) => row.subscription_status === 'past_due'
    );
    expect(churchUpdate).toBeDefined();
  });
});
