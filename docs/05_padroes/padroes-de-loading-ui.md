---
type: padroes
titulo: Padrões de Loading (UI)
ultima_atualizacao: 2026-12-14
versao: "1.3"
tags: [padrões, frontend, ui, loading, skeleton]
---

# Padrões de Loading — Frontend (`frontend/`)

> Política visual de espera no app da igreja. Kit em `frontend/src/components/ui/`.  
> Escopo: app `frontend/`. `admin-ops/` tem primitivos próprios (`OpsSkeleton`).

## LOAD-001: Usar o kit oficial

- **Nível:** 🔴
- ✅ `Spinner`, `Skeleton`, `PageLoadingState`, `ListPageSkeleton`
- ❌ `Loader` / `Loader2` / `LoaderCircle` ad hoc do Lucide para loading
- ❌ `text-blue-600` (ou outra cor solta) no spinner — sempre token `primary`

## LOAD-002: Tamanhos do Spinner

| Token | px | Uso típico |
| --- | --- | --- |
| `sm` | 16 | Botões (`Button.isLoading`), ações inline |
| `md` | 24 | Inline / campos |
| `lg` | 32 | Seção, refetch de lista, modal fetch |
| `page` | 48 | Shell full-screen, gates, auth bootstrap |

`size` também aceita `number` (legado). Default do componente: `page`.

## LOAD-003: Quando skeleton vs spinner

| Situação | Padrão |
| --- | --- |
| Shell / sessão / gate (`isLoading`) | `PageLoadingState` `fullScreen` (nunca `null`) |
| Clique em card → detalhe (qualquer módulo) | `useNavigationFeedback().navigate(href)` — feedback imediato na área de conteúdo |
| Primeiro load de lista com chrome conhecido | Skeleton de domínio ou `ListPageSkeleton` |
| Refetch de lista / detalhe / Suspense de detalhe | `PageLoadingState` `section` |
| Ação em botão | `Button isLoading` → `Spinner sm` |
| Abrir modal que carrega conteúdo | `usePrefetchOpen` — Spinner no **gatilho**; modal só abre hidratado (LOAD-008) |
| Charts / widgets de relatório | Pulse interno OK; bootstrap da página = `ReportsSkeleton` |

## LOAD-008: Modal com conteúdo assíncrono

- **Nível:** 🔴
- ✅ Prefetch no clique (`usePrefetchOpen`); Spinner `sm` no ícone/botão (`aria-busy`); modal abre **já com dados**
- ❌ Abrir o shell do modal e mostrar Spinner full-body só para o load inicial
- Em erro no prefetch: toast; gatilho libera; modal **não** abre
- Refetch **depois** de aberto (aba, filtro, página): Spinner no body da lista continua OK
- Hook: `@/hooks/usePrefetchOpen`

## LOAD-007: Navegação a partir de cards

- **Nível:** 🔴
- ✅ `navigate()` de `@/context/NavigationFeedbackContext` (provider no layout `(main)`)
- ❌ `router.push` / `<Link>` sem feedback ao abrir detalhe a partir de card
- O provider troca o conteúdo da main por `PageLoadingState` no clique; limpa ao mudar a rota.

## LOAD-004: Copy

- Preferir **“Carregando…”** (reticências tipográficas).
- Texto específico só quando o contexto exige (ex.: “Carregando atividades…”).

## LOAD-005: Acessibilidade

- Região de espera: `role="status"`, `aria-busy="true"` (já em `PageLoadingState`).
- Ícone do spinner: `aria-hidden` quando há texto visível.

## LOAD-006: Skeletons de domínio

Compor com `Skeleton` base:

- `MembersSkeleton`, `CongregationsSkeleton`, `ReportsSkeleton`
- Integração: `ListPageSkeleton` (não reutilizar `MembersSkeleton`)

## Motion (UI)

### MOTION-001: Tom misto

- App (Modal, Select, cards, view mode): ~200ms
- Painel (KPIs count-up): ~1000ms (`--motion-panel` / `MOTION_PANEL_MS`)
- Charts Line/Pie/Bar: **sem** enter animation (estáticos)
- Modais do painel (`MembersModal`, `MemberModalWithSelect`): usam `Modal` do kit (enter/exit)
- Sem Framer Motion; Headless UI Transition + CSS/hooks

### MOTION-002: Reduced motion

- Respeitar `prefers-reduced-motion: reduce`

### MOTION-003: KPIs uma vez por carga

- Count-up dispara **uma vez** ao entrar no viewport (`useInView({ once: true })`)
- Mudança de dados ou reentrada no scroll **não** reanima; só atualiza o valor final

### MOTION-004: Navegação de cards

- Continua via `useNavigationFeedback().navigate` (LOAD-007)

## Referência rápida de imports

```ts
import { Spinner } from '@/components/ui/Spinner';
import { Skeleton } from '@/components/ui/Skeleton';
import { PageLoadingState } from '@/components/ui/PageLoadingState';
import { ListPageSkeleton } from '@/components/ui/ListPageSkeleton';
import { usePrefetchOpen } from '@/hooks/usePrefetchOpen';
```
