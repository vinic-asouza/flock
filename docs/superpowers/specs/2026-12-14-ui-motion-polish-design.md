---
type: design-spec
titulo: Polish de motion (UI/UX) — Flock frontend
data: 2026-12-14
issue: DEV-274
status: approved-pending-user-review
---

# Design — Motion misto (mesmo PR DEV-274)

## Contexto

Após a padronização de loadings (DEV-274), o produto ainda abre superfícies sem transição perceptível. Esta entrega adiciona motion **básico e intencional** no `frontend/`, no mesmo PR.

### Decisões fechadas

| Tema | Escolha |
| --- | --- |
| Entrega | Mesmo PR / mesma Issue DEV-274 |
| Tom | **Misto** — sutil no app; mais presente no painel |
| Replay no painel | **Uma vez por carga** — ao entrar no viewport; sem replay em filtro/scroll |
| Stack | **C** — Headless UI `Transition` + CSS/hooks; sem Framer Motion |

## Objetivos

1. Abrir/fechar modais e seletores com enter/exit claros e sem jank.
2. Entrada suave de cards e troca compacto ↔ detalhado sem hard cut.
3. No painel: contagem nos KPIs + entrada animada em linha, pizza e barras.
4. Respeitar `prefers-reduced-motion: reduce` (estado final imediato).

## Não-objetivos

- Microinterações de hover adicionais além do necessário.
- Page transitions globais / roteamento animado.
- Animar cada modal custom que não passa pelo `Modal` do kit (apenas o primitivo e consumidores diretos).
- `admin-ops/`, módulo calendário.
- Introduzir Framer Motion / Motion.

## Arquitetura

### Camadas

```text
tokens CSS (--motion-*)
  → Transition (Headless UI) em Modal / Select
  → classes utilitárias (cards, view mode)
  → hooks (usePrefersReducedMotion, useCountUp)
  → charts SVG (Line / Pie / Bar) com animação própria
```

### Unidades

| Unidade | Responsabilidade | Dependências |
| --- | --- | --- |
| Tokens / CSS motion | Durações, easings, keyframes, reduced-motion | globals CSS |
| `usePrefersReducedMotion` | Detecta preferência do SO | `matchMedia` |
| `useCountUp` | Anima número 0→N; reancora quando `value`/key muda | reduced-motion |
| `Modal` | Enter/exit overlay + painel via `Transition` | Headless UI |
| `Select` | Enter/exit dropdown via `Transition` | Headless UI |
| Cards / listas | Fade+slide + stagger limitado | CSS |
| `ViewModeSelector` + container | Crossfade do conteúdo ao trocar modo | CSS / estado |
| `SummaryCards` | Contagem nos valores | `useCountUp` |
| `LineChart` / `PieChart` / `BarChart` | Entrada presente; re-run em mudança de dados | SVG + key/effect |

## Especificação por superfície

### Timings

| Camada | Duração alvo | Easing |
| --- | --- | --- |
| App (sutil) | 180–240ms | ease-out |
| Painel (presente) | 350–500ms | ease-out |
| Reduced motion | 0ms | — |

### App — sutil

**Modal (`components/ui/Modal.tsx`)**

- Overlay: opacity 0 → 1 (enter); inverso (exit).
- Painel desktop: opacity + translateY(8px → 0).
- Painel mobile (`items-end`): slide from bottom (translateY 100% → 0) leve.
- Manter focus trap, Escape, overflow body e sync de visualViewport.
- `Transition` deve permitir unmount após exit (não cortar no `if (!isOpen) return null` sem animar saída — ajustar para `show={isOpen}`).

**Select (`components/ui/Select.tsx`)**

- Dropdown (portal): fade + translateY(−4px → 0) no open; fade curto no close.
- Não alterar lógica de posicionamento/portal/a11y existente.

**Cards (listas MVP)**

- Entrada: opacity + translateY(6px → 0).
- Stagger: delay incremental com **teto** (ex.: animar no máx. os 8 primeiros; resto aparece juntos) para não alongar listas longas.
- Aplicar nos containers de lista/grid já usados (membros, congregações, ministérios, integração) — preferir wrapper/`AnimateList` leve em vez de duplicar classes em cada card.

**View mode (compacto ↔ detalhado)**

- Ao mudar `viewMode`, o container da lista faz **fade-out curto → fade-in** (mesmo nó; key=`viewMode`). Sem layout morph.
- O seletor em si mantém só `transition-colors` no chip ativo (sem motion extra).

### Painel — presente

**KPIs (`SummaryCards`)**

- Cada valor numérico usa `useCountUp`.
- Quando `value` muda (ou a assinatura do dataset muda), reinicia a contagem.
- Loading skeleton existente permanece; contagem só com dados prontos.
- Card “Em Integração” com `hideNumericWhenUnavailable` não anima número oculto.

**Gráfico de crescimento (`LineChart`)**

- Path stroke-dashoffset draw (~400–500ms) + área fill fade-in.
- Reexecuta quando `data` muda (key estável da série).

**Pizza (`PieChart`)**

- Fatias: **sweep angular** a partir de −90° (topo), ~400–500ms; sem scale do grupo.
- Hover existente permanece após a entrada.

**Barras (`BarChart`)**

- Horizontal: width 0 → alvo; vertical: height 0 → alvo.
- Stagger curto entre barras (cap de delay).
- Reexecuta quando `data` muda.

## Reduced motion

```css
@media (prefers-reduced-motion: reduce) {
  /* desliga animações de entrada/saída e count-up */
}
```

Hooks leem a mesma preferência e retornam valor final imediatamente.

## Dados / fluxo no painel

1. Fetch/filtro atualiza props (`SummaryCards`, charts).
2. Componentes detectam mudança de `data`/`value`.
3. Reiniciam animação (ou pulam se reduced motion).
4. Não há mudança de API/backend.

## Erros e edge cases

- Dataset vazio: manter empty state atual, sem animação de chart.
- Valor 0: count-up termina em 0 (pode ser instantâneo).
- Modal fechado durante enter: Transition cuida do cancelamento.
- Listas > 8 itens: stagger só nos primeiros N; demais entram no mesmo beat final.

## Testes / validação

- Manual local: abrir/fechar modal e select; trocar view mode; scroll lista com cards; painel com filtro e refresh.
- Verificar `prefers-reduced-motion` (DevTools).
- Sem regressão de a11y do Modal (foco, Escape, scroll lock).

## Critérios de aceite

- [ ] Modal e Select têm enter/exit perceptíveis (~200ms) e usáveis.
- [ ] Cards de lista entram com fade/slide sutil; stagger limitado.
- [ ] Troca compacto/detalhado não é hard cut.
- [ ] KPIs contam ao entrar no viewport e reanimam quando dados mudam.
- [ ] Line / Pie / Bar animam ao entrar no viewport e reanimam quando dados mudam.
- [ ] Com reduced motion, UI correta sem animações.

## Implementação (ordem sugerida)

1. Tokens CSS + hooks.
2. `Modal` + `Select` com `Transition`.
3. Wrapper de lista / view mode.
4. `useCountUp` + `SummaryCards`.
5. Line / Pie / Bar.
6. Estender `docs/05_padroes/padroes-de-loading-ui.md` com seção **Motion** (LOAD/MOTION) + commit no PR.

## Riscos

| Risco | Mitigação |
| --- | --- |
| Jank em listas grandes | Cap de stagger |
| Exit de modal quebrado se early return | `Transition show={isOpen}` |
| Charts custom frágeis | Animar atributos SVG/CSS isolados; key por dataset |
| Escopo crescer | Fora de escopo explícito acima |
