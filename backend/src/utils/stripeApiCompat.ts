/**
 * Leitores compatíveis com a API Stripe `2025-11-17.clover` (Basil+)
 * e com payloads legados (pré-`2025-03-31.basil`).
 *
 * Campos que mudaram:
 * - `invoice.subscription` → `invoice.parent.subscription_details.subscription`
 *   (também em `lines.data[].parent.subscription_item_details.subscription`)
 * - `subscription.current_period_start|end` → `subscription.items.data[0].current_period_*`
 * - `invoice.payment_intent` / `invoice.charge` removidos → `invoice.payments` (não usados no Flock)
 */

type StripeIdLike = string | { id?: string | null } | null | undefined;

function resolveStripeId(value: StripeIdLike): string | null {
  if (!value) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed || null;
  }
  if (typeof value === 'object' && typeof value.id === 'string') {
    const trimmed = value.id.trim();
    return trimmed || null;
  }
  return null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object') return null;
  return value as Record<string, unknown>;
}

/**
 * ID da assinatura ligada a uma invoice.
 * Prioriza o formato clover (`parent.subscription_details`) e cai no legado.
 */
export function getInvoiceSubscriptionId(invoice: unknown): string | null {
  const inv = asRecord(invoice);
  if (!inv) return null;

  const parent = asRecord(inv.parent);
  const subscriptionDetails = asRecord(parent?.subscription_details);
  const fromParent = resolveStripeId(subscriptionDetails?.subscription as StripeIdLike);
  if (fromParent) return fromParent;

  const lines = asRecord(inv.lines);
  const lineItems = Array.isArray(lines?.data) ? lines.data : [];
  for (const line of lineItems) {
    const lineRec = asRecord(line);
    const lineParent = asRecord(lineRec?.parent);
    const itemDetails = asRecord(lineParent?.subscription_item_details);
    const fromLine = resolveStripeId(itemDetails?.subscription as StripeIdLike);
    if (fromLine) return fromLine;
  }

  return resolveStripeId(inv.subscription as StripeIdLike);
}

/**
 * Metadata da assinatura embutida na invoice (clover) ou metadata da própria invoice.
 */
export function getInvoiceSubscriptionMetadata(
  invoice: unknown
): Record<string, string> {
  const inv = asRecord(invoice);
  if (!inv) return {};

  const parent = asRecord(inv.parent);
  const subscriptionDetails = asRecord(parent?.subscription_details);
  const nested = subscriptionDetails?.metadata;
  if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
    return nested as Record<string, string>;
  }

  const top = inv.metadata;
  if (top && typeof top === 'object' && !Array.isArray(top)) {
    return top as Record<string, string>;
  }

  return {};
}

type SubscriptionLike = {
  current_period_start?: number | null;
  current_period_end?: number | null;
  items?: {
    data?: Array<{
      current_period_start?: number | null;
      current_period_end?: number | null;
    }>;
  } | null;
};

function firstSubscriptionItem(subscription: SubscriptionLike | null | undefined) {
  return subscription?.items?.data?.[0] ?? null;
}

/**
 * `current_period_start` — item (clover) com fallback na raiz (legado).
 */
export function getSubscriptionPeriodStart(
  subscription: SubscriptionLike | null | undefined
): number | null {
  if (!subscription) return null;
  const fromItem = firstSubscriptionItem(subscription)?.current_period_start;
  if (typeof fromItem === 'number' && Number.isFinite(fromItem)) return fromItem;
  const fromRoot = subscription.current_period_start;
  if (typeof fromRoot === 'number' && Number.isFinite(fromRoot)) return fromRoot;
  return null;
}

/**
 * `current_period_end` — item (clover) com fallback na raiz (legado).
 */
export function getSubscriptionPeriodEnd(
  subscription: SubscriptionLike | null | undefined
): number | null {
  if (!subscription) return null;
  const fromItem = firstSubscriptionItem(subscription)?.current_period_end;
  if (typeof fromItem === 'number' && Number.isFinite(fromItem)) return fromItem;
  const fromRoot = subscription.current_period_end;
  if (typeof fromRoot === 'number' && Number.isFinite(fromRoot)) return fromRoot;
  return null;
}

/**
 * Datas ISO usadas em `churches.subscription_*` a partir do período da assinatura.
 */
export function subscriptionPeriodDatesIso(
  subscription: SubscriptionLike | null | undefined
): { startIso: string | null; endIso: string | null } {
  const start = getSubscriptionPeriodStart(subscription);
  const end = getSubscriptionPeriodEnd(subscription);
  return {
    startIso: start != null ? new Date(start * 1000).toISOString() : null,
    endIso: end != null ? new Date(end * 1000).toISOString() : null,
  };
}

/**
 * PaymentIntent da invoice — clover via `payments`; legado via `payment_intent`.
 * O Flock não lê esse campo hoje; helper para revisão/compat.
 */
export function getInvoicePaymentIntentId(invoice: unknown): string | null {
  const inv = asRecord(invoice);
  if (!inv) return null;

  const payments = asRecord(inv.payments);
  const paymentRows = Array.isArray(payments?.data) ? payments.data : [];
  for (const row of paymentRows) {
    const rowRec = asRecord(row);
    const payment = asRecord(rowRec?.payment);
    if (payment?.type === 'payment_intent') {
      const fromPayments = resolveStripeId(payment.payment_intent as StripeIdLike);
      if (fromPayments) return fromPayments;
    }
  }

  return resolveStripeId(inv.payment_intent as StripeIdLike);
}

/**
 * Charge da invoice — clover via `payments`; legado via `charge`.
 * O Flock não lê esse campo hoje; helper para revisão/compat.
 */
export function getInvoiceChargeId(invoice: unknown): string | null {
  const inv = asRecord(invoice);
  if (!inv) return null;

  const payments = asRecord(inv.payments);
  const paymentRows = Array.isArray(payments?.data) ? payments.data : [];
  for (const row of paymentRows) {
    const rowRec = asRecord(row);
    const payment = asRecord(rowRec?.payment);
    if (payment?.type === 'charge') {
      const fromPayments = resolveStripeId(payment.charge as StripeIdLike);
      if (fromPayments) return fromPayments;
    }
  }

  return resolveStripeId(inv.charge as StripeIdLike);
}
