---
type: regras-modulo
modulo: billing
ultima_atualizacao: 2026-12-14
versao: "1.3"
total_regras: 21
tags: [regras, modulo:billing]
ver_tambem:
  - "[[02_regras-de-negocio/regras-gerais]]"
  - "[[04_modulos/billing/overview]]"
  - ""[[02_regras-de-negocio/politicas-e-restricoes]]""
---

# Regras de Negócio — Assinatura e Billing

## Responsabilidade do Módulo
Monetizar por plano, sincronizar Stripe e aplicar limites/downgrades.

## Índice de Regras
| ID | Nome | Tipo | Status |
| --- | --- | --- | --- |
| BR-BILL-001 | Catálogo de planos | Fato | Ativo |
| BR-BILL-002 | Checkout só pagos | Restrição | Ativo |
| BR-BILL-003 | Sem checkout se já ativo | Restrição | Ativo |
| BR-BILL-004 | Billing admin+ | Restrição | Ativo |
| BR-BILL-005 | Portal exige customer | Restrição | Ativo |
| BR-BILL-006 | Downgrade cabe no teto | Restrição | Ativo |
| BR-BILL-007 | Activate free cancela Stripe | Gatilho | Ativo |
| BR-BILL-008 | past_due bloqueia adds | Restrição | Ativo |
| BR-BILL-009 | trialing com direito | Fato | Ativo |
| BR-BILL-010 | Webhook idempotente | Restrição | Ativo |
| BR-BILL-011 | Evento stale ignorado | Restrição | Ativo |
| BR-BILL-012 | Canceled vencido → free | Derivação | Ativo |
| BR-BILL-013 | Job downgrade compensatório | Gatilho | Ativo |
| BR-BILL-014 | Avisos expiração 7/3/1 | Gatilho | Ativo |
| BR-BILL-015 | Cleanup pending 7d | Gatilho | Ativo |
| BR-BILL-016 | Cleanup webhooks 90d | Gatilho | Ativo |
| BR-BILL-017 | Sync sem customer = noop; UI free sem Sync | Fato | Ativo |
| BR-BILL-018 | Checkout na moeda do preço | Restrição | Ativo |
| BR-BILL-019 | Fatura aberta confirma no Stripe | Gatilho | Ativo |
| BR-BILL-020 | Cancelamento agendado no histórico | Gatilho | Ativo |
| BR-BILL-021 | Gatilhos de e-mail pós-cobrança | Gatilho | Ativo |

---

## Regras por Categoria

### 💎 Planos e Quotas

### BR-BILL-001: Catálogo de planos
- **Declaração:** Planos 100/200/500/800 com preços e tetos hardcoded em PLAN_CONFIG.
- **Tipo:** Fato
- **Gatilho:** GET plans / billing
- **Comportamento esperado:** Catálogo
- **Comportamento em violação:** —
- **Implementado em:** `config/plans.ts`
- **Testado em:** N/A — sem suite dedicada
- **Depende de:** [[BR-POL-001]]

### BR-BILL-002: Checkout só pagos
- **Declaração:** Checkout session autenticado/público só 200|500|800.
- **Tipo:** Restrição
- **Gatilho:** create-checkout
- **Comportamento esperado:** Sessão
- **Comportamento em violação:** 400
- **Implementado em:** `stripeController.ts`
- **Testado em:** N/A — sem suite dedicada
- **Depende de:** —

### BR-BILL-003: Sem checkout se já ativo
- **Declaração:** Checkout autenticado bloqueado se status active|trialing|past_due.
- **Tipo:** Restrição
- **Gatilho:** Checkout
- **Comportamento esperado:** —
- **Comportamento em violação:** 409
- **Implementado em:** `stripeController.ts`
- **Testado em:** N/A — sem suite dedicada
- **Depende de:** —

### 🔐 Regras de Acesso Específicas do Módulo

### BR-BILL-004: Billing admin+
- **Declaração:** Portal, change-plan, activate-free, sync, events: admin+.
- **Tipo:** Restrição
- **Gatilho:** Rotas stripe
- **Comportamento esperado:** OK
- **Comportamento em violação:** 403
- **Implementado em:** `routes/stripe.ts`
- **Testado em:** N/A — sem suite dedicada
- **Depende de:** [[BR-POL-006]]

### BR-BILL-005: Portal exige customer
- **Declaração:** create-portal-session exige stripe_customer_id.
- **Tipo:** Restrição
- **Gatilho:** Portal
- **Comportamento esperado:** OK
- **Comportamento em violação:** 400
- **Implementado em:** `stripeController.ts`
- **Testado em:** N/A — sem suite dedicada
- **Depende de:** —

### BR-BILL-017: Sync sem customer = noop; UI free sem Sync
- **Declaração:** `POST /sync-subscription` sem `stripe_customer_id` responde 200 com `synced: false` (nada a alinhar). Não cria customer Stripe. Conta free que nunca fez checkout não trata ausência de customer como erro. Na aba Plano, conta no plano Grátis (`plan_type` 100) **não** oferece Sync (auto nem botão), mesmo com `stripe_customer_id` residual de checkout abandonado — o estado vazio é o do plano gratuito. Distinto de [[BR-BILL-005]] (portal continua exigindo customer).
- **Tipo:** Fato
- **Gatilho:** sync-subscription (API ou auto-sync UI); render do estado vazio da aba Plano
- **Comportamento esperado:** 200 `{ synced: false }` sem customer; UI não dispara sync sem customer **nem** em `plan_type` 100; free vê copy de plano gratuito + único CTA de upgrade
- **Comportamento em violação:** free com customer residual tratado como “pago sem assinatura” (mensagem + Sync)
- **Implementado em:** `stripeController.ts` (`syncSubscription`); `PaymentManagement.tsx` (guards + empty state); `AccountManagement.tsx` (guard sem customer)
- **Testado em:** Smoke QA DEV-136; smoke DEV-158 (free local)
- **Depende de:** —

### 🔄 Regras de Upgrade / Downgrade

### BR-BILL-006: Downgrade cabe no teto
- **Declaração:** Downgrade só se ativos ≤ limite destino.
- **Tipo:** Restrição
- **Gatilho:** change-plan / activate-free
- **Comportamento esperado:** Plano alterado
- **Comportamento em violação:** 400 remova N
- **Implementado em:** `stripeController.ts`
- **Testado em:** N/A — sem suite dedicada
- **Depende de:** [[BR-POL-009]]

### BR-BILL-007: Activate free cancela Stripe
- **Declaração:** Ativar 100 cancela subscription paga imediatamente.
- **Tipo:** Gatilho
- **Gatilho:** activate-free-plan
- **Comportamento esperado:** plan_type=100
- **Comportamento em violação:** 500 se Stripe falhar
- **Implementado em:** `stripeController.ts`
- **Testado em:** N/A — sem suite dedicada
- **Depende de:** [[BR-POL-010]]

### BR-BILL-008: past_due bloqueia adds
- **Declaração:** past_due impede novas inclusões de membros.
- **Tipo:** Restrição
- **Gatilho:** checkMemberLimit
- **Comportamento esperado:** canAdd=false
- **Comportamento em violação:** Mensagem pagamento
- **Implementado em:** `planLimits.ts`
- **Testado em:** N/A — sem suite dedicada
- **Depende de:** [[BR-POL-013]]

### BR-BILL-009: trialing com direito
- **Declaração:** active|trialing = hasActiveSubscription.
- **Tipo:** Fato
- **Gatilho:** Limites/mensagens
- **Comportamento esperado:** —
- **Comportamento em violação:** —
- **Implementado em:** `planLimits.ts`
- **Testado em:** N/A — sem suite dedicada
- **Depende de:** [[BR-POL-014]]

### 🔔 Regras de Notificação e Eventos

### BR-BILL-010: Webhook idempotente
- **Declaração:** Evento Stripe já em processed_webhook_events não reprocessa.
- **Tipo:** Restrição
- **Gatilho:** Webhook
- **Comportamento esperado:** 200 skipped
- **Comportamento em violação:** —
- **Implementado em:** `stripeWebhookService.ts`
- **Testado em:** N/A — sem suite dedicada
- **Depende de:** —

### BR-BILL-011: Evento stale ignorado
- **Declaração:** created < last_stripe_event_created → skip update.
- **Tipo:** Restrição
- **Gatilho:** Webhook
- **Comportamento esperado:** Skip
- **Comportamento em violação:** —
- **Implementado em:** `stripeWebhookService.ts`
- **Testado em:** N/A — sem suite dedicada
- **Depende de:** —

### BR-BILL-012: Canceled vencido → free
- **Declaração:** canceled + período vencido ⇒ plan 100.
- **Tipo:** Derivação
- **Gatilho:** Webhook deleted
- **Comportamento esperado:** Downgrade
- **Comportamento em violação:** —
- **Implementado em:** `stripeWebhookService.ts`
- **Testado em:** N/A — sem suite dedicada
- **Depende de:** —

### BR-BILL-013: Job downgrade compensatório
- **Declaração:** end_date passado + status elegível ⇒ forçar 100.
- **Tipo:** Gatilho
- **Gatilho:** Cron 03h
- **Comportamento esperado:** Downgrade
- **Comportamento em violação:** —
- **Implementado em:** `downgradeExpiredSubscriptions.ts`
- **Testado em:** N/A — sem suite dedicada
- **Depende de:** [[BR-POL-012]]

### BR-BILL-014: Avisos expiração 7/3/1
- **Declaração:** E-mails de aviso antes do fim do período.
- **Tipo:** Gatilho
- **Gatilho:** Cron check expiration
- **Comportamento esperado:** E-mail
- **Comportamento em violação:** —
- **Implementado em:** `checkSubscriptionExpiration.ts`
- **Testado em:** N/A — sem suite dedicada
- **Depende de:** —

### BR-BILL-015: Cleanup pending 7d
- **Declaração:** Purge pending_subscriptions expiradas.
- **Tipo:** Gatilho
- **Gatilho:** Cron 02h
- **Comportamento esperado:** Delete
- **Comportamento em violação:** —
- **Implementado em:** `cleanupPendingSubscriptions.ts`
- **Testado em:** N/A — sem suite dedicada
- **Depende de:** [[BR-POL-015]]

### BR-BILL-016: Cleanup webhooks 90d
- **Declaração:** Purge processed_webhook_events >90 dias.
- **Tipo:** Gatilho
- **Gatilho:** Cron semanal
- **Comportamento esperado:** Delete
- **Comportamento em violação:** —
- **Implementado em:** `cleanupWebhookEvents.ts`
- **Testado em:** N/A — sem suite dedicada
- **Depende de:** [[BR-POL-016]]

### BR-BILL-018: Checkout na moeda do preço
- **Declaração:** A Checkout Session nasce com Adaptive Pricing desligado e locale `pt-BR`, para apresentar a moeda do Price (BRL).
- **Tipo:** Restrição
- **Gatilho:** Criação da sessão de checkout
- **Comportamento esperado:** O checkout não oferece USD como moeda padrão da sessão.
- **Comportamento em violação:** —
- **Implementado em:** `services/stripe.ts` (`createCheckoutSession`)
- **Testado em:** N/A — parâmetro da API Stripe
- **Depende de:** [[BR-BILL-002]]

### BR-BILL-019: Fatura aberta confirma no Stripe
- **Declaração:** Se a troca de plano deixar fatura com valor em aberto, a API devolve a URL hospedada. `past_due` continua sem troca de plano; o caminho é confirmar essa fatura.
- **Tipo:** Gatilho
- **Gatilho:** `POST /change-plan` ou `GET /payment-confirmation`
- **Comportamento esperado:** Botão Confirmar pagamento só com URL. Sem 3DS dentro do app.
- **Comportamento em violação:** —
- **Implementado em:** `stripeController.ts`, `PaymentManagement.tsx`
- **Testado em:** `billingPresentation.test.ts` (`openInvoiceConfirmationUrl`)
- **Depende de:** [[BR-BILL-008]]

### BR-BILL-020: Cancelamento agendado no histórico
- **Declaração:** Assinatura ainda ativa com `cancel_at` (ou a flag de fim de período mais o fim do item) grava `cancellation_scheduled` e um audit log do dono. A chave é assinatura + `cancel_at` + `canceled_at` quando o Stripe manda o instante do pedido; sem esse instante, a chave antiga (assinatura + `cancel_at`) continua valendo para não duplicar o primeiro registro. Um reload não grava de novo se a chave antiga já existe e não houve renovação depois dela. Cada renovação que desfaz um agendamento grava `subscription_renewed` e um audit do dono, uma vez por cancelamento anterior. Troca de plano grava um audit (`plan_changed`) por assinatura, plano de origem, plano de destino e fatura. A volta de `past_due` para `active` grava `payment_recovered` e um audit do dono, uma vez por fatura, no webhook e no sync. A hora desses dois registros é a do pagamento (`paid_at` da mesma fatura, ou a transição já gravada de `past_due` para `active`), não a hora de um sync atrasado. Se a linha nasceu mais de um minuto depois, o sync seguinte realinha. O histórico mostra data e hora, do mais recente para o mais antigo. O log diz que o dono confirmou o pagamento.
- **Tipo:** Gatilho
- **Gatilho:** Webhook `customer.subscription.updated`, `POST /sync-subscription` e `POST /change-plan`
- **Comportamento esperado:** Histórico do Plano lista cada cancelamento, cada renovação e a confirmação do pagamento que tirou a assinatura de `past_due`, com data e hora, do mais recente para o mais antigo. A hora do pagamento confirmado é a do pagamento, não a do sync. A aba Histórico mostra “Confirmou o pagamento” para esse evento, a troca de plano e não duplica o mesmo cancelamento ao recarregar. Autor do cancelamento, da renovação e do pagamento confirmado é o dono. Na troca feita pela API, o autor é quem alterou; no portal, o dono.
- **Comportamento em violação:** —
- **Implementado em:** `billingPresentation.ts` (`resolveScheduledCancellation`, `subscriptionRenewalEventId`, `planChangeDedupeKey`), `stripeWebhookService.ts`, `stripeController.ts`
- **Testado em:** `billingPresentation.test.ts`
- **Depende de:** —

### BR-BILL-021: Gatilhos de e-mail pós-cobrança
- **Declaração:** Na primeira assinatura o owner recebe só \"Pagamento Confirmado\". \"Renovação Confirmada\" sai apenas em `invoice.payment_succeeded` com `billing_reason = subscription_cycle`. \"Assinatura Reativada\" sai só quando a mesma subscription desfaz cancelamento agendado (`previous_attributes` com agenda + agenda limpa agora). Nova compra após `canceled` não dispara reativação.
- **Tipo:** Gatilho
- **Gatilho:** Webhooks `checkout.session.completed` / `customer.subscription.*` / `invoice.payment_succeeded`
- **Comportamento esperado:** Um e-mail de confirmação na 1ª compra; renovação só em ciclo; reativação só ao desfazer agenda
- **Comportamento em violação:** Três e-mails na primeira compra (confirmado + reativada + renovação)
- **Implementado em:** `stripeWebhookService.ts` (`isScheduledCancellationUndone`, gate em `handlePaymentSucceeded`)
- **Testado em:** N/A — validação analítica DEV-273; smoke Stripe recomendado
- **Depende de:** [[BR-BILL-020]]

---

## ⚠️ Regras Inferidas (Aguardando Confirmação)

- 🔍 plan_type null/custom = Infinity no checker (BR-POL-028).
- 🔍 Downgrade job não remove membros excedentes.

---

*Atualizado em 2026-12-14 (BR-BILL-021 — gatilhos de e-mail pós-cobrança, DEV-273).*
