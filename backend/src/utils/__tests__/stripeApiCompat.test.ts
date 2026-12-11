import * as fs from 'fs';
import * as path from 'path';
import {
  getInvoiceChargeId,
  getInvoicePaymentIntentId,
  getInvoiceSubscriptionId,
  getInvoiceSubscriptionMetadata,
  getSubscriptionPeriodEnd,
  getSubscriptionPeriodStart,
  subscriptionPeriodDatesIso,
} from '../stripeApiCompat';

const fixturesDir = path.join(__dirname, '../../test/fixtures/stripe');

function loadFixture<T>(name: string): T {
  const raw = fs.readFileSync(path.join(fixturesDir, name), 'utf8');
  return JSON.parse(raw) as T;
}

describe('stripeApiCompat — clover fixtures (2025-11-17)', () => {
  const invoiceEvent = loadFixture<{ data: { object: unknown } }>(
    'invoice.payment_succeeded.json'
  );
  const subscriptionEvent = loadFixture<{ data: { object: unknown } }>(
    'customer.subscription.created.json'
  );
  const checkoutEvent = loadFixture<{ data: { object: Record<string, unknown> } }>(
    'checkout.session.completed.json'
  );

  const invoice = invoiceEvent.data.object;
  const subscription = subscriptionEvent.data.object as {
    items: { data: Array<{ current_period_start: number; current_period_end: number }> };
  };

  it('reads subscription id from invoice.parent.subscription_details', () => {
    expect(getInvoiceSubscriptionId(invoice)).toBe('sub_1UlYP4FdttjmJlw9QYsJHoI9');
  });

  it('reads subscription metadata from invoice.parent.subscription_details', () => {
    expect(getInvoiceSubscriptionMetadata(invoice)).toEqual({
      church_id: 'c8932949-c48c-4e56-a60b-e86f21d1e76e',
      customer_email: 'teste@example.com',
      plan: '200',
    });
  });

  it('reads period start/end from subscription.items.data[0]', () => {
    expect(getSubscriptionPeriodStart(subscription)).toBe(1797013124);
    expect(getSubscriptionPeriodEnd(subscription)).toBe(1799691524);

    const dates = subscriptionPeriodDatesIso(subscription);
    expect(dates.startIso).toBe(new Date(1797013124 * 1000).toISOString());
    expect(dates.endIso).toBe(new Date(1799691524 * 1000).toISOString());
  });

  it('keeps checkout.session.subscription at the root (unchanged in clover)', () => {
    expect(checkoutEvent.data.object.subscription).toBe('sub_1UlYP4FdttjmJlw9QYsJHoI9');
  });

  it('returns null for payment_intent/charge on $0 clover invoice without payments array', () => {
    expect(getInvoicePaymentIntentId(invoice)).toBeNull();
    expect(getInvoiceChargeId(invoice)).toBeNull();
  });
});

describe('stripeApiCompat — legacy fallbacks', () => {
  it('reads invoice.subscription when parent is absent', () => {
    expect(
      getInvoiceSubscriptionId({
        id: 'in_legacy',
        subscription: 'sub_legacy_root',
      })
    ).toBe('sub_legacy_root');
  });

  it('reads subscription from line item when parent.subscription_details is missing', () => {
    expect(
      getInvoiceSubscriptionId({
        id: 'in_line',
        lines: {
          data: [
            {
              parent: {
                subscription_item_details: {
                  subscription: 'sub_from_line',
                },
              },
            },
          ],
        },
      })
    ).toBe('sub_from_line');
  });

  it('prefers parent.subscription_details over legacy invoice.subscription', () => {
    expect(
      getInvoiceSubscriptionId({
        subscription: 'sub_old',
        parent: {
          subscription_details: {
            subscription: 'sub_new',
          },
        },
      })
    ).toBe('sub_new');
  });

  it('reads current_period_* from subscription root when items omit them', () => {
    const legacySub = {
      current_period_start: 1000,
      current_period_end: 2000,
      items: { data: [{}] },
    };
    expect(getSubscriptionPeriodStart(legacySub)).toBe(1000);
    expect(getSubscriptionPeriodEnd(legacySub)).toBe(2000);
  });

  it('prefers item period over root period when both exist', () => {
    const mixed = {
      current_period_start: 1,
      current_period_end: 2,
      items: {
        data: [{ current_period_start: 10, current_period_end: 20 }],
      },
    };
    expect(getSubscriptionPeriodStart(mixed)).toBe(10);
    expect(getSubscriptionPeriodEnd(mixed)).toBe(20);
  });

  it('reads legacy invoice.payment_intent and invoice.charge', () => {
    expect(
      getInvoicePaymentIntentId({
        payment_intent: 'pi_legacy',
        charge: 'ch_legacy',
      })
    ).toBe('pi_legacy');
    expect(
      getInvoiceChargeId({
        payment_intent: 'pi_legacy',
        charge: 'ch_legacy',
      })
    ).toBe('ch_legacy');
  });

  it('reads payment_intent from invoice.payments (clover shape)', () => {
    expect(
      getInvoicePaymentIntentId({
        payments: {
          data: [
            {
              payment: {
                type: 'payment_intent',
                payment_intent: 'pi_from_payments',
              },
            },
          ],
        },
      })
    ).toBe('pi_from_payments');
  });
});
