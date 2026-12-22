# UI Motion Polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add mixed-intensity enter/exit motion across Flock `frontend/` (subtle app chrome + present reports dashboard) in the same DEV-274 PR.

**Architecture:** CSS motion tokens + Headless UI `Transition`/`TransitionChild` for `Modal` and `Select`; small hooks (`usePrefersReducedMotion`, `useCountUp`); lightweight list/view-mode wrappers; SVG enter animations on Line/Pie/Bar that re-run when data changes.

**Tech Stack:** Next.js 15, React 19, Tailwind 4, `@headlessui/react` ^2.2.4 (`Transition`, `TransitionChild`), custom SVG charts, `node:test` for pure helpers.

**Spec:** `docs/superpowers/specs/2026-12-14-ui-motion-polish-design.md`

## Global Constraints

- Same PR / Issue DEV-274; no Framer Motion / Motion library.
- App motion 180–240ms; panel 350–500ms; ease-out.
- `prefers-reduced-motion: reduce` ⇒ final state immediately (no animation).
- Panel KPIs/charts re-animate whenever data changes.
- Out of scope: admin-ops, calendar, global page transitions, hover micro-polish beyond what’s needed.
- Commits: Conventional Commits, caveman style, `Refs DEV-274`.

---

## File map

| File | Role |
| --- | --- |
| `frontend/src/app/globals.css` | Motion CSS variables, keyframes, reduced-motion overrides |
| `frontend/src/hooks/usePrefersReducedMotion.ts` | `matchMedia('(prefers-reduced-motion: reduce)')` |
| `frontend/src/hooks/useCountUp.ts` | Animate number toward target; restart on value change |
| `frontend/src/hooks/easeOutCubic.ts` | Pure easing helper (unit-tested) |
| `frontend/src/components/ui/AnimateList.tsx` | Staggered enter wrapper (cap 8) |
| `frontend/src/components/ui/ViewModeTransition.tsx` | Fade out/in on `viewMode` change |
| `frontend/src/components/ui/Modal.tsx` | Headless `Transition` enter/exit |
| `frontend/src/components/ui/Select.tsx` | Headless `Transition` on dropdown portal |
| `frontend/src/components/members/MemberList.tsx` | Wire AnimateList + ViewModeTransition |
| `frontend/src/components/congregations/CongregationList.tsx` | Same |
| `frontend/src/components/groups/GroupList.tsx` | Same (if list/grid exists) |
| `frontend/src/components/integration/IntegrationList.tsx` | Same |
| `frontend/src/components/reports/SummaryCards.tsx` | `useCountUp` on numeric values |
| `frontend/src/components/reports/charts/LineChart.tsx` | Path draw + area fade |
| `frontend/src/components/reports/charts/PieChart.tsx` | Angular sweep from −90° |
| `frontend/src/components/reports/charts/BarChart.tsx` | Bar grow + stagger |
| `docs/05_padroes/padroes-de-loading-ui.md` | Add Motion section |

---

### Task 1: Motion tokens + reduced-motion hook

**Files:**
- Modify: `frontend/src/app/globals.css`
- Create: `frontend/src/hooks/usePrefersReducedMotion.ts`
- Create: `frontend/src/hooks/usePrefersReducedMotion.test.ts`

**Interfaces:**
- Consumes: browser `matchMedia`
- Produces: `usePrefersReducedMotion(): boolean`

- [ ] **Step 1: Write the failing test**

```ts
// frontend/src/hooks/usePrefersReducedMotion.test.ts
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { prefersReducedMotionFromMedia } from './usePrefersReducedMotion.ts';

describe('prefersReducedMotionFromMedia', () => {
  it('returns true when media matches', () => {
    assert.equal(prefersReducedMotionFromMedia({ matches: true }), true);
  });
  it('returns false when media does not match', () => {
    assert.equal(prefersReducedMotionFromMedia({ matches: false }), false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend && node --import tsx --test src/hooks/usePrefersReducedMotion.test.ts`  
(If `tsx` missing: `npx tsx --test src/hooks/usePrefersReducedMotion.test.ts` or match how other frontend tests are run in this repo.)  
Expected: FAIL — module/export not found.

- [ ] **Step 3: Implement helper + hook + CSS tokens**

In `usePrefersReducedMotion.ts`:

```ts
'use client';

import { useEffect, useState } from 'react';

export function prefersReducedMotionFromMedia(media: { matches: boolean }): boolean {
  return media.matches;
}

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(prefersReducedMotionFromMedia(mq));
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  return reduced;
}
```

Append to `globals.css` (after `:root` block):

```css
:root {
  --motion-fast: 200ms;
  --motion-panel: 420ms;
  --motion-ease: cubic-bezier(0.22, 1, 0.36, 1);
}

@media (prefers-reduced-motion: reduce) {
  :root {
    --motion-fast: 0ms;
    --motion-panel: 0ms;
  }

  .motion-safe-only {
    animation: none !important;
    transition: none !important;
  }
}
```

- [ ] **Step 4: Re-run test — expect PASS**

- [ ] **Step 5: Commit**

```bash
git add frontend/src/app/globals.css frontend/src/hooks/usePrefersReducedMotion.ts frontend/src/hooks/usePrefersReducedMotion.test.ts
git commit -m "$(cat <<'EOF'
feat(ui): add motion tokens and reduced-motion hook

Refs DEV-274
EOF
)"
```

---

### Task 2: `useCountUp` + easing helper

**Files:**
- Create: `frontend/src/hooks/easeOutCubic.ts`
- Create: `frontend/src/hooks/easeOutCubic.test.ts`
- Create: `frontend/src/hooks/useCountUp.ts`
- Create: `frontend/src/hooks/useCountUp.test.ts` (pure helpers only if extracted; otherwise document manual check)

**Interfaces:**
- Consumes: `usePrefersReducedMotion`
- Produces:
  - `easeOutCubic(t: number): number` — `t` in `[0,1]`
  - `useCountUp(target: number, options?: { durationMs?: number }): number`

- [ ] **Step 1: Failing test for easing**

```ts
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { easeOutCubic } from './easeOutCubic.ts';

describe('easeOutCubic', () => {
  it('maps 0→0 and 1→1', () => {
    assert.equal(easeOutCubic(0), 0);
    assert.equal(easeOutCubic(1), 1);
  });
  it('is above linear midpoints (ease-out)', () => {
    assert.ok(easeOutCubic(0.5) > 0.5);
  });
});
```

- [ ] **Step 2: Run — expect FAIL**

- [ ] **Step 3: Implement**

```ts
// easeOutCubic.ts
export function easeOutCubic(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return 1 - Math.pow(1 - x, 3);
}
```

```ts
// useCountUp.ts
'use client';

import { useEffect, useState } from 'react';
import { easeOutCubic } from './easeOutCubic';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

export function useCountUp(target: number, options?: { durationMs?: number }): number {
  const durationMs = options?.durationMs ?? 420;
  const reduced = usePrefersReducedMotion();
  const [display, setDisplay] = useState(target);

  useEffect(() => {
    if (reduced || durationMs <= 0) {
      setDisplay(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const from = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const value = from + (target - from) * easeOutCubic(t);
      setDisplay(Math.round(value));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs, reduced]);

  return display;
}
```

- [ ] **Step 4: Run easing tests — PASS**

- [ ] **Step 5: Commit**

```bash
git add frontend/src/hooks/easeOutCubic.ts frontend/src/hooks/easeOutCubic.test.ts frontend/src/hooks/useCountUp.ts
git commit -m "$(cat <<'EOF'
feat(ui): add useCountUp for KPI motion

Refs DEV-274
EOF
)"
```

---

### Task 3: Animate `Modal` with Headless UI Transition

**Files:**
- Modify: `frontend/src/components/ui/Modal.tsx`

**Interfaces:**
- Consumes: `Transition`, `TransitionChild` from `@headlessui/react`
- Produces: same `Modal` public props; enter/exit when `isOpen` toggles

- [ ] **Step 1: Replace early `if (!isOpen) return null` with Transition**

Keep all existing effects (Escape, body overflow, visualViewport, focus trap) gated on `isOpen`.

Structure (exact class names may use Tailwind duration matching `--motion-fast` ≈ 200ms):

```tsx
import { Transition, TransitionChild } from '@headlessui/react';

return (
  <Transition show={isOpen} as={Fragment}>
    <div ref={overlayRef} className="fixed inset-0 z-50 flex ...">
      <TransitionChild
        as={Fragment}
        enter="ease-out duration-200"
        enterFrom="opacity-0"
        enterTo="opacity-100"
        leave="ease-in duration-150"
        leaveFrom="opacity-100"
        leaveTo="opacity-0"
      >
        <div className="absolute inset-0 bg-primary/40" onClick={...} />
      </TransitionChild>

      <TransitionChild
        as={Fragment}
        enter="ease-out duration-200"
        enterFrom="opacity-0 translate-y-full sm:translate-y-2 sm:scale-[0.98]"
        enterTo="opacity-100 translate-y-0 sm:scale-100"
        leave="ease-in duration-150"
        leaveFrom="opacity-100 translate-y-0 sm:scale-100"
        leaveTo="opacity-0 translate-y-full sm:translate-y-2 sm:scale-[0.98]"
      >
        <div ref={modalRef} className={clsx('relative bg-white ...', sizeClasses[size])} onClick={e => e.stopPropagation()}>
          {/* existing header / body / footer unchanged */}
        </div>
      </TransitionChild>
    </div>
  </Transition>
);
```

Import `Fragment` from `react`.

- [ ] **Step 2: Manual verify**

Run frontend (`npm run dev` on :3001). Open any FormModal/ConfirmDelete.  
Expected: overlay fades; panel slides/fades; close animates out before unmount; Escape/focus still work.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/ui/Modal.tsx
git commit -m "$(cat <<'EOF'
feat(ui): animate Modal open and close

Refs DEV-274
EOF
)"
```

---

### Task 4: Animate `Select` dropdown

**Files:**
- Modify: `frontend/src/components/ui/Select.tsx`

**Interfaces:**
- Consumes: `Transition` from Headless UI; existing portal positioning
- Produces: same Select API; dropdown enter/exit

- [ ] **Step 1: Keep portal mounted while leaving**

Today: `const dropdown = isOpen && mounted ? createPortal(...)`.  
Change to: always portal when `mounted && (isOpen || isLeaving)` OR wrap portal children in `<Transition show={isOpen}>` **inside** the portal, and only skip portal when `!mounted`.

Recommended pattern:

```tsx
{mounted
  ? createPortal(
      <Transition show={isOpen}>
        <div ref={dropdownRef} style={dropdownStyle} className="... transition data...">
          {/* use TransitionChild with enterFrom opacity-0 -translate-y-1, enterTo opacity-100 translate-y-0, duration-200 */}
          ...options...
        </div>
      </Transition>,
      document.body,
    )
  : null}
```

If Headless `Transition` as root needs a single element, use:

```tsx
<Transition
  show={isOpen}
  as="div"
  ref={dropdownRef}
  style={dropdownStyle}
  enter="transition duration-200 ease-out"
  enterFrom="opacity-0 -translate-y-1"
  enterTo="opacity-100 translate-y-0"
  leave="transition duration-150 ease-in"
  leaveFrom="opacity-100 translate-y-0"
  leaveTo="opacity-0 -translate-y-1"
  className="z-[...] ..."
>
  ...
</Transition>
```

Preserve click-outside, keyboard, search focus behavior.

- [ ] **Step 2: Manual verify** — open/close Select on members filters; upward-open still positioned correctly.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/ui/Select.tsx
git commit -m "$(cat <<'EOF'
feat(ui): animate Select dropdown

Refs DEV-274
EOF
)"
```

---

### Task 5: `AnimateList` + `ViewModeTransition` + wire lists

**Files:**
- Create: `frontend/src/components/ui/AnimateList.tsx`
- Create: `frontend/src/components/ui/ViewModeTransition.tsx`
- Modify: `frontend/src/components/members/MemberList.tsx`
- Modify: `frontend/src/components/congregations/CongregationList.tsx`
- Modify: `frontend/src/components/integration/IntegrationList.tsx`
- Modify: `frontend/src/components/groups/GroupList.tsx` (if it renders card/list grids)

**Interfaces:**
- Consumes: CSS tokens; optional `usePrefersReducedMotion`
- Produces:
  - `AnimateList({ children, className?: string, staggerCap?: number })`
  - `ViewModeTransition({ mode: string, children })`

- [ ] **Step 1: Implement AnimateList**

```tsx
'use client';

import { Children, cloneElement, isValidElement, type ReactNode } from 'react';
import { clsx } from 'clsx';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';

const DEFAULT_CAP = 8;

export function AnimateList({
  children,
  className,
  staggerCap = DEFAULT_CAP,
}: {
  children: ReactNode;
  className?: string;
  staggerCap?: number;
}) {
  const reduced = usePrefersReducedMotion();
  const items = Children.toArray(children);

  return (
    <div className={className}>
      {items.map((child, index) => {
        if (!isValidElement(child)) return child;
        const delay = reduced ? 0 : Math.min(index, staggerCap - 1) * 30;
        return (
          <div
            key={child.key ?? index}
            className={clsx(!reduced && 'motion-list-item')}
            style={!reduced ? { animationDelay: `${delay}ms` } : undefined}
          >
            {child}
          </div>
        );
      })}
    </div>
  );
}
```

Add to `globals.css`:

```css
@keyframes motion-fade-up {
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: translateY(0); }
}

.motion-list-item {
  animation: motion-fade-up var(--motion-fast) var(--motion-ease) both;
}

@keyframes motion-fade {
  from { opacity: 0; }
  to { opacity: 1; }
}

.motion-view-enter {
  animation: motion-fade var(--motion-fast) var(--motion-ease) both;
}
```

- [ ] **Step 2: Implement ViewModeTransition**

```tsx
'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';

export function ViewModeTransition({
  mode,
  children,
}: {
  mode: string;
  children: ReactNode;
}) {
  const reduced = usePrefersReducedMotion();
  const [renderMode, setRenderMode] = useState(mode);
  const [phase, setPhase] = useState<'in' | 'out'>('in');

  useEffect(() => {
    if (mode === renderMode) return;
    if (reduced) {
      setRenderMode(mode);
      return;
    }
    setPhase('out');
    const t = window.setTimeout(() => {
      setRenderMode(mode);
      setPhase('in');
    }, 120);
    return () => window.clearTimeout(t);
  }, [mode, renderMode, reduced]);

  return (
    <div
      className={phase === 'in' && !reduced ? 'motion-view-enter' : undefined}
      style={phase === 'out' && !reduced ? { opacity: 0, transition: 'opacity 120ms ease-out' } : undefined}
    >
      {/* children must already be for current mode — parent re-renders on mode; sync by key */}
      <div key={renderMode}>{children}</div>
    </div>
  );
}
```

**Important:** Parent should pass `children` for the **current** `viewMode`. Simpler approach that matches spec (fade-out → fade-in same node keyed by mode):

```tsx
export function ViewModeTransition({ mode, children }: { mode: string; children: ReactNode }) {
  const reduced = usePrefersReducedMotion();
  return (
    <div key={mode} className={!reduced ? 'motion-view-enter' : undefined}>
      {children}
    </div>
  );
}
```

Prefer the **simpler** keyed remount (spec: fade-out curto → fade-in via remount enter animation). Use that unless UX feels too abrupt; do not implement layout morph.

- [ ] **Step 3: Wire MemberList**

Wrap the list/grid branch:

```tsx
<ViewModeTransition mode={viewMode}>
  {viewMode === 'list' ? (
    <AnimateList className="...existing stacked classes...">
      {members.map(... => <MemberCard key=... />)}
    </AnimateList>
  ) : (
    <AnimateList className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {members.map(... => <MemberCardGrid key=... />)}
    </AnimateList>
  )}
</ViewModeTransition>
```

Repeat analogous wiring for CongregationList, IntegrationList, GroupList.

- [ ] **Step 4: Manual verify** — members: switch Compacto/Detalhado; cards fade in; long page doesn’t stagger forever (cap 8).

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/ui/AnimateList.tsx frontend/src/components/ui/ViewModeTransition.tsx frontend/src/app/globals.css frontend/src/components/members/MemberList.tsx frontend/src/components/congregations/CongregationList.tsx frontend/src/components/integration/IntegrationList.tsx frontend/src/components/groups/GroupList.tsx
git commit -m "$(cat <<'EOF'
feat(ui): animate list cards and view mode

Refs DEV-274
EOF
)"
```

---

### Task 6: KPI count-up in SummaryCards

**Files:**
- Modify: `frontend/src/components/reports/SummaryCards.tsx`

**Interfaces:**
- Consumes: `useCountUp(value)`
- Produces: displayed integers animate; skip when loading or `hideNumericWhenUnavailable`

- [ ] **Step 1: Extract a small display helper inside the file**

```tsx
function AnimatedMetric({ value, enabled }: { value: number; enabled: boolean }) {
  const animated = useCountUp(enabled ? value : value, { durationMs: 420 });
  // When !enabled (reduced handled inside hook), still fine.
  return <>{enabled ? animated : value}</>;
}
```

Actually: always call `useCountUp(value)`. When loading skeleton is shown, component isn’t rendering metrics. For unavailable integration card that hides number, don’t render `AnimatedMetric`.

- [ ] **Step 2: Replace raw `{card.value}` with count-up**

Where the big number is rendered (read file for exact JSX), use:

```tsx
const n = useCountUp(card.value);
// Cannot call hooks in map — either subcomponent MetricValue or precompute outside.
```

**Must use child component** to satisfy Rules of Hooks:

```tsx
function MetricValue({ value }: { value: number }) {
  const n = useCountUp(value, { durationMs: 420 });
  return <span>{n.toLocaleString('pt-BR')}</span>;
}
```

Use existing formatting if any (keep locale consistent with current UI).

- [ ] **Step 3: Manual verify** — open `/` reports; numbers count up; change congregation filter / refresh; numbers re-count from 0 to new value.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/components/reports/SummaryCards.tsx
git commit -m "$(cat <<'EOF'
feat(reports): animate KPI count-up

Refs DEV-274
EOF
)"
```

---

### Task 7: LineChart enter animation (growth)

**Files:**
- Modify: `frontend/src/components/reports/charts/LineChart.tsx`

**Interfaces:**
- Consumes: path geometry already computed; `usePrefersReducedMotion`
- Produces: stroke draw + area opacity fade on `data` change

- [ ] **Step 1: Add animation effect keyed by data**

After path `d` is computed:

```tsx
const reduced = usePrefersReducedMotion();
const pathRef = useRef<SVGPathElement>(null);
const areaRef = useRef<SVGPathElement>(null);
const dataKey = data.map((d) => `${d.label}:${d.total}`).join('|');

useEffect(() => {
  const path = pathRef.current;
  if (!path || reduced) return;
  const length = path.getTotalLength();
  path.style.strokeDasharray = `${length}`;
  path.style.strokeDashoffset = `${length}`;
  path.getBoundingClientRect(); // flush
  path.style.transition = `stroke-dashoffset var(--motion-panel) var(--motion-ease)`;
  path.style.strokeDashoffset = '0';
  if (areaRef.current) {
    areaRef.current.style.opacity = '0';
    areaRef.current.style.transition = `opacity var(--motion-panel) var(--motion-ease)`;
    requestAnimationFrame(() => {
      if (areaRef.current) areaRef.current.style.opacity = '1';
    });
  }
}, [dataKey, reduced]);
```

Attach `ref={pathRef}` to stroke path and `ref={areaRef}` to fill path.

- [ ] **Step 2: Manual verify** — growth chart draws on load and after filter/refresh.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/reports/charts/LineChart.tsx
git commit -m "$(cat <<'EOF'
feat(reports): animate growth line chart enter

Refs DEV-274
EOF
)"
```

---

### Task 8: PieChart angular sweep

**Files:**
- Modify: `frontend/src/components/reports/charts/PieChart.tsx`

**Interfaces:**
- Consumes: existing slice path builder; `usePrefersReducedMotion`
- Produces: slices animate from −90° sweep progress 0→1 over ~420ms whenever `data` changes

- [ ] **Step 1: Drive slice angles with progress state**

```tsx
const [progress, setProgress] = useState(1);
const reduced = usePrefersReducedMotion();
const dataKey = data.map((d) => `${d.label}:${d.value}`).join('|');

useEffect(() => {
  if (reduced) {
    setProgress(1);
    return;
  }
  setProgress(0);
  let raf = 0;
  const start = performance.now();
  const duration = 420;
  const tick = (now: number) => {
    const t = Math.min(1, (now - start) / duration);
    setProgress(easeOutCubic(t));
    if (t < 1) raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}, [dataKey, reduced]);
```

When building slices, multiply each slice’s angle (and thus end angle) by `progress`, keeping start of first slice at −90°. Import `easeOutCubic` from `@/hooks/easeOutCubic`.

- [ ] **Step 2: Manual verify** — pizza sweeps in; hover still works after animation.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/reports/charts/PieChart.tsx
git commit -m "$(cat <<'EOF'
feat(reports): animate pie chart sweep enter

Refs DEV-274
EOF
)"
```

---

### Task 9: BarChart grow + stagger

**Files:**
- Modify: `frontend/src/components/reports/charts/BarChart.tsx`

**Interfaces:**
- Consumes: bar percentage width/height; `usePrefersReducedMotion`; `easeOutCubic`
- Produces: bars animate from 0 → target with stagger (cap)

- [ ] **Step 1: Add progress + per-index delay**

```tsx
const [progress, setProgress] = useState(1);
// same rAF pattern as Pie, duration 420, restart on dataKey
```

For each bar index `i`:

```tsx
const local = Math.min(1, Math.max(0, (progress * sortedData.length - i) / 1));
// simpler: delay fraction
const start = Math.min(i, 7) / 7 * 0.35; // first 8 staggered within 35% of timeline
const localT = progress <= start ? 0 : Math.min(1, (progress - start) / (1 - start));
const eased = easeOutCubic(localT);
const animatedPct = percentage * eased;
```

Apply `animatedPct` to width/height styles instead of raw `percentage`.

- [ ] **Step 2: Manual verify** — horizontal and vertical orientations (grep usages).

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/reports/charts/BarChart.tsx
git commit -m "$(cat <<'EOF'
feat(reports): animate bar chart enter

Refs DEV-274
EOF
)"
```

---

### Task 10: Docs + smoke checklist

**Files:**
- Modify: `docs/05_padroes/padroes-de-loading-ui.md`
- Modify: `docs/05_padroes/index.md` (IDs if needed)

- [ ] **Step 1: Add Motion section**

```markdown
## Motion (UI)

### MOTION-001: Tom misto
- App (Modal, Select, cards, view mode): ~200ms
- Painel (KPIs, charts): ~420ms
- Sem Framer Motion; Headless UI Transition + CSS/hooks

### MOTION-002: Reduced motion
- Respeitar `prefers-reduced-motion: reduce`

### MOTION-003: Painel reanima com dados
- Count-up e charts reiniciam quando o dataset muda

### MOTION-004: Navegação de cards
- Continua via `useNavigationFeedback().navigate` (LOAD-007)
```

Bump doc version / index IDs to include MOTION-001…004.

- [ ] **Step 2: Full manual smoke**

1. Modal open/close  
2. Select open/close  
3. Members/congregations/ministries/integration cards + view mode  
4. Reports KPIs + line/pie/bar with filter change  
5. DevTools → emulate reduced motion  

- [ ] **Step 3: Commit**

```bash
git add docs/05_padroes/padroes-de-loading-ui.md docs/05_padroes/index.md
git commit -m "$(cat <<'EOF'
docs(ui): document motion polish patterns

Refs DEV-274
EOF
)"
```

---

## Spec coverage self-check

| Spec requirement | Task |
| --- | --- |
| Tokens + reduced motion | 1 |
| useCountUp | 2, 6 |
| Modal Transition | 3 |
| Select Transition | 4 |
| Cards stagger + view mode | 5 |
| KPI count-up + replay | 6 |
| Line chart | 7 |
| Pie sweep | 8 |
| Bar grow | 9 |
| KB motion section | 10 |
| No Framer / no admin-ops/calendar | Global constraints |

## Placeholder scan

No TBD/TODO left in task steps; manual verify used where no UI test harness exists; pure helpers use `node:test`.
