---
type: jornadas-usuario
ultima_atualizacao: 2026-12-22
versao: "1.29"
tags: [produto, UX, fluxos, jornadas]
---

# Jornadas de Usuário — Flock

> Mapa das rotas e jornadas críticas do produto. Use com [[01_produto/personas-e-usuarios]] e [[01_produto/visao-do-produto]].

---

## 🗺️ Mapa de Rotas

### Frontend (app — Next.js App Router)

```text
/                              → Painel / Relatórios (via `(main)/page.tsx`)
├── (auth)/
│   ├── /login
│   ├── /register
│   ├── /forgot-password
│   ├── /reset-password
│   ├── /create-password
│   └── /checkout              → Seleção/ativação de plano (AuthGuard especial)
├── /auth/callback             → Confirmação de e-mail / callback Auth
├── (main)/                    → Shell: Sidebar/drawer (brand + nav + conta) + barra mínima mobile + Footer
│   ├── /                      → Painel / Relatórios
│   ├── /members
│   ├── /members/[id]            → detalhe do membro (aside + abas)
│   ├── /integration
│   ├── /integration/[id]        → detalhe do integrante
│   ├── /ministries              → Ministérios (hub)
│   ├── /ministries/[id]         → detalhe do ministério
│   ├── /groups                  → redirect → /ministries
│   ├── /congregations
│   ├── /congregations/[id]      → detalhe da congregação
│   ├── /events                  → Eventos (v1)
│   ├── /events/[id]             → detalhe do evento (v1)
│   ├── /teaching                → Ensino (v1)
│   │   ├── /teaching/[programId]
│   │   └── /teaching/[programId]/[classId]
│   ├── /calendar                → MVP: redirect → `/` (superfície oculta; DEV-128)
│   ├── /settings?tab=…
│   │   ├── church | payment | account | users | logs
│   ├── /settings/subscription → redirect → /settings?tab=payment
│   └── /tutorials
├── /public/register/[token]   → Autocadastro de membro (sem login)
├── /public/integration/[token]
├── /public/teaching/[token]   → Inscrição pública na turma
├── /subscription/success
└── /subscription/cancel
```

### Landing (marketing)

```text
/              → Homepage (hero, para quem, visão, recursos, relatórios, demo, processo, planos, FAQ, CTA/waitlist)
└── /waitlist  → Lista de espera
```

### Admin OPS (interno — `admin-ops/`, :3002)

```text
/login            → e-mail/senha → POST /api/ops/login
/                 → Visão geral (totais comerciais + KPIs waitlist/saúde + breakdowns)
/churches         → lista / busca (querystring de filtros)
/churches/[id]    → ficha read-only (query da lista preservada no Voltar)
/waitlist         → Lista de espera (cards; querystring; converter/excluir)
/health           → Saúde (API, Stripe, jobs; Atualizar, sem polling)
```

Não usa o layout `(main)` do Painel. Sentry ainda não.

### Grupos funcionais

| Grupo | Rotas | Guard |
| --- | --- | --- |
| Auth (deslogado) | login, register, forgot/reset/create-password | `AuthGuard` — se já logado → `/` (exceto checkout/`?redirect`) |
| Onboarding / billing entry | register, checkout, subscription/* | Mistura público + auth |
| App autenticado | `/`, `(main)/*` | `(main)/layout` + `ChurchSelectionGate` (Home `/` também sob `(main)`) |
| Público / captação | `/public/*` | Token no path; sem JWT |
| Marketing | landing `/`, `/waitlist` | Público |
| Admin OPS | `admin-ops/` `:3002` — `/login`, `/`, `/churches`, `/churches/[id]`, `/waitlist`, `/health` | `AuthGate` (client) + API `/api/ops` (`requirePlatformAdmin`) |

---

## 🧭 Arquitetura de Informação

**Nav principal (shell autenticado):** Painel → Membros → Integração → Ministérios → Congregações → Eventos → Ensino → _(rodapé)_ → Configurações → Tutoriais → conta (plano, e-mail, papel, Sair).  
(**Calendário** fora da nav no MVP — DEV-128; Eventos e Ensino ativos na linha `major-v1`.)  
Fonte única: `NAV_ITEMS` (`frontend/src/components/main/navItems.ts`), consumida por Sidebar e drawer mobile. Brand (logo + nome da igreja + `ChurchSwitcher`) no topo; conta no rodapé (DEV-198). Sem Header full.

**Desktop (≥ `md` / 768px):** Sidebar primary fixa à esquerda (brand + nav + conta).

**Mobile / tablet estreito (< `md`):** barra mínima com hamburger abre drawer (Headless UI) com a mesma estrutura da sidebar; fecha ao navegar, Esc, overlay ou ao redimensionar para ≥ `md`.

**Funil auth / onboarding (`(auth)` + `/subscription/*`):** layout próprio (não usa shell `(main)`). Em mobile, painel de formulário com scroll, safe-area e alvos touch; painel marketing do `(auth)` só a partir de **`lg` (1024px)**. Rotas: login, register, checkout, forgot/reset/create-password; retorno Stripe em `/subscription/success|cancel`.

**Nav da landing (pública):** Recursos (`#features`) · Demonstração (`#demo`) · Planos (`#pricing`) · FAQ (`#faq`) · Contato (`#waitlist`). CTA primário **Começar grátis** → `/register?plan=100`. Header `fixed` (não sticky). Em `/waitlist`, os mesmos hashes viram `/#…` via `landingLinks.ts`.

**Chrome da conta (sidebar/drawer):** badge de plano, papel, e-mail, logout; chips de alerta (past_due / limite ≥80%); switcher multi-igreja no topo. Faixa crítica no topo do `main` se past_due ou limite 100%.

**Quota de membros (DEV-159):** a aba Plano (`/settings?tab=payment`) exibe de forma persistente **\"X de N membros ativos\"** (N = teto do `plan_type`; sempre da igreja, não do filtro de congregação). O Painel (`/`) não mostra esse indicador. Abaixo de 80%: só o indicador na aba Plano. ≥80%: chip na sidebar/drawer e na aba Plano + CTA \"Atualizar plano\" (admin/owner). Em 100%: faixa no `main` + mensagem de bloqueio de novas inclusões (cadastro/import/conversão/links públicos).

**Settings:** navegação por abas (`?tab=`); abas `payment`, `users`, `logs` só para `admin`/`owner`.

**Sem:** breadcrumbs globais, busca global, bottom tab bar, wizard de primeiro acesso dedicado _(inferido)_.

**Contexts de fluxo:** `AuthContext` (sessão, role, igrejas), `MembersContext`, `IntegrationContext` — estado de listagens/filtros, não state machine formal.

---

## 🚀 Jornadas Principais

Para cada jornada: objetivo, atores, passos felizes, desvios relevantes.

### J1 — Cadastro free (novo owner)

1. Landing → **Começar grátis** → `/register?plan=100`
2. Preenche conta + igreja → `POST /api/auth/register`
3. Auto-login → `/checkout?plan=100` (sem tela de “confirme seu e-mail” no caminho feliz)
4. **Acessar Sistema** ativa o plano free; se a escolha de plano não carregar, erro com tentar de novo / painel ou login

**Atores:** visitante → owner.  
**Desvio:** se o Auth recusar e-mail não confirmado no auto-login (BR-AUTH-003), a UI mostra o erro real + link para `/login` — não afirma que um e-mail de confirmação foi enviado.

### J2 — Cadastro pago (landing → Stripe → registro)

1. Landing pricing → plano pago → `/register?plan=200|500|800` (ou login com `redirect=/checkout?plan=…`)
2. Registro cria igreja + pending subscription
3. Auto-login → `/checkout?plan=…` → Stripe Checkout (mesmo funil do free; sem tela de confirmação de e-mail no caminho feliz)
4. Retorno `/subscription/success` (polling status) ou `/subscription/cancel`
5. Acesso ao app com plano ativo

**Desvio:** usuário já logado na landing pode ser mandado a `/register` em vez de `/checkout` _(limitação conhecida — ver levantamento)_.

**Mobile (Landing / J1–J2 + waitlist):** site público `flockapp.com.br` (`landing/`, rotas `/` e `/waitlist`) operável em ~375px — header `fixed` com hamburger à direita, CTAs `min-h-11`, pricing em 1 coluna, FAQ accordion, formulário waitlist com inputs ≥16px (sem zoom iOS), demo/carrossel touch, sem scroll horizontal. Em `/waitlist`, links de seção do Header/Footer apontam para `/#…` na home. Após redirect para `/register` ou `/login`, continua o funil `(auth)` (DEV-27). **Não** usa menu ☰ do app autenticado.

### J3 — Login e seleção de igreja

1. `/login` → cookies JWT
2. Se múltiplas memberships → `ChurchSelectionGate`
3. Caso contrário → shell + Painel `/`

**Desvio:** token inválido/401 → redirect login; sessão renovável via refresh cookie.

### J4 — Recuperação de senha

1. `/forgot-password` → e-mail
2. Link → `/reset-password` (ou `/create-password` em fluxos de primeiro set)
3. Sucesso → `/login`

### J5 — Convite de usuário da equipe

1. Owner/admin em `/settings?tab=users` → adiciona e-mail + role
2. E-mail informativo Resend
3. Convidado faz login (conta criada se necessário)
4. Acessa módulos conforme role (`canEdit` para writer)

**Mobile (Configurações):** hub `/settings` (abas Igreja, Plano, Conta, Usuários, Histórico) operável em ~375px. No mobile as abas rolam no próprio nav (wrap em `md+`). Lista de usuários em **cards** no `<md` (tabela em `md+`). Form Igreja com CTAs sticky no mobile. Modais de convite/editar/remover usuário e de e-mail/senha/excluir conta usam `footer` sticky do `Modal` (overlay acompanha o teclado iOS). Sem migrar CRUD para rotas full-page. Conteúdo da aba Plano → jornada J10.

### J6 — Ciclo de vida do membro (core)

1. `/members` → listar / filtrar / grid|lista. A faixa **Aniversariantes** (acima da busca) consulta o mês; o filtro de congregação da lista restringe a faixa; busca e status não. O nome abre `/members/[id]`
2. Abrir detalhe `/members/[id]` (aside + abas Dados / Vínculos; família e recebimento em Dados; `?tab=`)
3. Criar (modal/form) ou importar CSV _(multi-step)_ ou link público — cadastro operacional + recebimento; **sem** questionário eclesiástico
4. Editar / alterar status / exportar PDF da ficha (ações no detalhe; Create/Edit/Delete em modal)
5. Soft delete / hard delete conforme fluxo do produto (confirmação)

**Bloqueios:** role `reader`; limite de plano / `past_due`.

**Mobile:** hub e modais CRUD usam layout responsivo (wrap de toolbar/filtros, sheet do `Modal` base, CTAs touch). Detalhe é página full (aside empilha acima das abas). Autocadastro público: ver J11.

### J7 — Integração → membro

1. `/integration` ou link `/public/integration/[token]` — form com pessoais + questionário eclesiástico
2. Abrir detalhe `/integration/[id]` (abas **Ficha** / **Acompanhamento**)
3. Acompanhar status (`em_progresso` / etc.)
4. Editor converte integrante → membro oficial (**não** copia o questionário) via modal no detalhe
5. Continua na jornada J6

**Mobile:** hub e modais (CRUD, Convert, export, links) usam layout responsivo. Detalhe é página. Botão **Ficha** (rótulo curto) na toolbar do hub. Autointegração pública: ver J11.

### J8 — Estrutura e agenda

- Congregações: CRUD + detalhe `/congregations/[id]` (aba Membros) + export PDF da lista de unidades (hub) e da lista de membros ativos (detalhe)  

- Ministérios: CRUD + detalhe `/ministries/[id]` (aba Membros); hub `/ministries`; `/groups` redireciona  
- **Calendário (MVP):** superfície oculta — sem item na nav; `/calendar` → `/`; tutoriais sem guias de agenda. Código/API preservados (DEV-128). Aniversariantes no hub de Membros (DEV-129+). Rethink v1 → DEV-102 (Eventos).

Readers só consultam; writers mutam.

**Mobile (Congregações):** hub `/congregations` e modais Create/Edit/Delete usam layout responsivo. Detalhe é página (aside + aba Membros); **Exportar lista** / Editar / Excluir no header. Create/Edit usam footer sticky do Modal.

**Mobile (Ministérios):** hub `/ministries` e modais CRUD/delete/exports usam layout responsivo. Detalhe é página (aside + aba Membros); ações no header. Create/Edit usam footer sticky do Modal.

**Mobile (Calendário):** hub `/calendar` (filtros, tabs Calendário/Listas, visão mês e lista anual) e modais (CRUD, view, delete, aniversariantes, recorte do PDF) usam layout responsivo (wrap de filtros, sheet do `Modal` base, CTAs touch). No mobile, o grid mensal densifica (dots + contagem); tap no dia abre modal leve “Itens do dia”; em `md+` os chips com título permanecem. Create/Edit/View/Delete e export PDF usam footer sticky do Modal (CTAs fora do scroll / teclado).

### J9 — Inteligência (Painel)

1. `/` carrega cards e gráficos (filtro por congregação)
2. Drill-down para membros via modais (demografia, geografia, ocupações); navegação para `/congregations`, `/ministries`, etc. quando aplicável
3. Export PDF do dashboard

Estado vazio: “Nenhum dado disponível” quando não há membros.

**Mobile (Relatórios / Painel):** hub `/` (sticky fixo de escopo Todas as igrejas/congregação, Atualizar, Exportar PDF) e seções (cards, timeline, demografia, grupos, estrutura, geografia, ocupações) usam layout responsivo e CTAs touch. Drill-downs (`MembersModal`, `MemberModalWithSelect`) abrem em sheet/`dvh` no mobile; no `MembersModal` com sideLayout (demografia), categorias viram chips horizontais scrolláveis em `<md` e sidebar em `md+`. Sem migrar drill-downs para rotas full-page.

### J10 — Billing em conta existente

1. `/settings?tab=payment` (admin/owner)
2. Upgrade/change-plan, portal Stripe, sync, ativar free
3. Sidebar/drawer (chips) e faixa no main (crítico) mostram status/limite; e-mails de aviso ~80/90/100%

**Mobile (Plano):** aba `/settings?tab=payment` (`PaymentManagement`) operável em ~375px — cards empilhados, CTAs full-width/`min-h-11`, histórico sem overflow. Modais Trocar de Plano e Confirmar usam `footer` sticky do `Modal`. Portal Stripe continua em nova aba (hosted). Sem migrar troca de plano para rota full-page. `/checkout` (onboarding) é layout `(auth)` próprio (DEV-27).

### J11 — Captação pública

1. Editor cria link (modais em Membros / Integração). Congregação obrigatória na criação (BR-MEM-019 / BR-INT-017).
2. Visitante abre `/public/register|[integration]/[token]`
3. Submit cria membro (cadastro operacional, **sem** questionário e **sem** escolher congregação — usa a do link) ou integrante (pessoais + questionário; congregação prevista = do link)
4. Rate limit e validade/usos do token; ministérios no form de membros = da congregação do link

**Mobile:**
- `/public/register/[token]`: header com safe-area, formulário scrollável (`PublicMemberForm`) e CTAs full-width.
- `/public/integration/[token]`: mesmo padrão (`PublicIntegrationForm`) — uso típico no celular do visitante.

### J12 — Tutoriais (aprendizado in-app)

1. `/tutorials` → hub de guias por módulo/role
2. Abrir guia → steps textuais → CTA para rota alvo  
3. Reader vê aviso se o guia exige `editor`

### J13 — Ensino (programas, turmas, aulas, estatísticas, materiais, certificados e inscrição pública)

1. Editor+ (ou reader em leitura) abre `/teaching` — seletor de congregação (some com 1 unidade)
2. Cria Programa e Turma (modais / fluxos do hub); equipe = responsável + N professores
3. No detalhe `/teaching/[programId]/[classId]`: coluna lateral (Sobre / Equipe / Link) + abas **Inscritos** (default), **Aulas**, **Estatísticas**, **Materiais**, **Certificados** (`?tab=`; inválido → Inscritos). Editor+ troca o status da turma no cabeçalho (confirmação ao encerrar, arquivar ou sair de Encerrada); reader vê o status sem menu. Matrículas e fila ficam em **Inscritos**. Em **Aulas**: calendário/lista mensal, criar avulsa ou série, editar/excluir `single|following`, detalhe e **Chamada** (`?lessonId=`; Presente/Ausente, o ativo volta a Não registrada). Em **Estatísticas**: frequência da turma (não registrada fora da taxa). Em **Materiais**: links e anotações da turma (reader consulta; editor+ CRUD). Em **Certificados** (só com turma Encerrada): editor+ configura logos/cores efêmeros, seleciona elegíveis (com frequência) e gera PDF multipágina; reader consulta sem gerar.
4. Visitante abre `/public/teaching/[token]` → form único → success **confirmada** (vínculo auto) ou **enviada** (fila/convidado), sem revelar match

**Mobile:** hub e detalhe operáveis em ~375px (cards, sheet/`Modal`, CTAs touch, nav de abas com overflow-x); form público full-bleed brand como register/integration.

### J-OPS — Console Admin OPS (interno)

Não faz parte de J1–J13 nem do Mintlify. Ator: **Operador da plataforma**. App `admin-ops/` `:3002`.

1. `/login` → `POST /api/ops/login` (allowlist; conta **sem** igreja).
2. `/` **Visão geral**: totais de Igrejas (geral, comercialmente ativas/inativas), card da Lista de espera (pendentes), card de Saúde + breakdowns por plano e status Stripe.
3. Recorte do overview ou nav **Igrejas** → `/churches` (busca nome/CNPJ, filtros, paginação). Cards (nome, cidade, membros, flags de plano/assinatura/situação comercial) + accordion; **Abrir ficha** ou o nome vão para o detalhe.
4. `/churches/[id]` ficha read-only (cadastro/contato, plano/Stripe persistido, contagens, eventos, histórico). Sem mutação, impersonation ou rol de Membros.
5. Nav **Lista de espera** → `/waitlist`: cards (nome, igreja, cidade, data) + accordion. Busca nome/e-mail/igreja, filtro de **situação** (default Pendentes; também Convertidos, Excluídos, Todas), plano `personalizado` ≠ `custom`, sort por data. Ações só em pendentes: **Marcar como convertido** ou **Excluir da lista** (confirmação). Não cria Igreja; exclusão é flag (`discarded`), e-mail permanece UNIQUE. Sem ficha `/waitlist/[id]` nem CSV.
6. Nav **Saúde** → `/health`: status geral + cards API / Stripe / jobs + tabela dos 5 crons. **Atualizar** (sem polling). Se a rede falhar, a tela preserva a última consulta bem-sucedida.
7. Voltar à lista reconstrói a query; **Sair** na sidebar (`md+`) ou no drawer (`< md`).

**Desvios:** deslogado em qualquer rota autenticada → `/login`; UUID inexistente → “Igreja não encontrada”; buckets **Sem plano** / **Sem assinatura** não são links; usuário da igreja é recusado no login (403). Lista de espera vazia: “Nenhum lead pendente na Lista de espera.” / “Nenhum lead encontrado para estes filtros.” PATCH em lead já tratado → 409.

---

## 🧱 Fluxos Multi-etapa Identificados

| Fluxo | Onde | Etapas |
| --- | --- | --- |
| Importação CSV de membros | `MemberImportModal` | `upload` → `validation` → `importing` → `result` |
| Funil de plano | Landing → register → auto-login → checkout → success/cancel (pago) | sessionStorage `flock_selected_plan` |
| Settings | Abas por query `tab` | church / payment / account / users / logs |
| Formulários longos | Membro, igreja, registro | seções em um form (sem stepper visual global) |
| Tutoriais | Guias | lista ordenada de steps (educacional, não wizard de dados) |

Não há state machine/XState; etapas via `useState` local ou URL.

---

## 🔀 Transições, Redirects e Guards

| Situação | Comportamento |
| --- | --- |
| Autenticado em rota `(auth)` | `AuthGuard` → `/` (exceto `/checkout` ou `?redirect=`) |
| Não autenticado em `(main)` | layout → `/login` |
| Não autenticado em `/` | `ProtectedRoute` → `/login` |
| `CHURCH_SELECTION_REQUIRED` | `ChurchSelectionGate` |
| `/settings/subscription` | redirect server → `/settings?tab=payment` |
| Tab sem permissão | fallback + toast de erro |
| 401 API | interceptor → logout/login _(padrão do client)_ |

OAuth social: **não identificado** — auth é e-mail/senha + callback de confirmação Supabase.

---

## 📭 Estados Vazios e Erro (UX)

| Contexto | Mensagem / padrão típico |
| --- | --- |
| Lista membros / integração / calendário | “Nenhum … encontrado” |
| Painel sem dados | “Nenhum dado disponível” |
| Grupo/congregação sem membros | empty state no modal |
| Links públicos inexistentes | CTA para criar primeiro link |
| Usuários da equipe | “Nenhum usuário extra…” |
| Tutoriais busca | “Nenhum tutorial encontrado” |
| Admin OPS lista | “Nenhuma Igreja encontrada para estes filtros.” / “Nenhuma Igreja cadastrada ainda.” |
| Admin OPS Lista de espera | “Nenhum lead pendente na Lista de espera.” / “Nenhum lead encontrado para estes filtros.” |
| Admin OPS ficha | “Igreja não encontrada”; logs vazios na ficha |
| Admin OPS saúde | Never-ran: “Ainda não executou”; Atualizar com falha de rede: alerta + último payload |
| Erros de formulário | Zod/Joi + toast (`react-hot-toast`) |
| Sem permissão (reader) | botões disabled + tooltip de somente leitura |
| Limite de membros | toast/API message + chip na sidebar (≥80%) / faixa no main (100%) + indicador \"X de N\" na aba Plano |

---

## 📝 Notas para Agentes (produto / UX)

1. Novas features do app devem caber no shell de navegação (`NAV_ITEMS` / Sidebar+drawer) ou em Settings tabs — evitar rotas órfãs.
2. Toda jornada de escrita precisa degradar bem para **reader** e respeitar **limite de plano**.
3. Captação externa = jornada separada (`/public/*`); não misturar com shell autenticado.
4. Onboarding de owner depende de **e-mail + plano**; não assumir acesso imediato pós-register.
5. Ao redesenhar formulários (ex.: membro), preservar continuidade com import CSV e links públicos.
6. Estados vazios e erros devem permanecer acionáveis (CTA criar / limpar filtro / upgrade).
7. Não há middleware Next.js global: proteção é layout + AuthContext + API — testar ambos.
8. Billing é jornada de admin/owner; editor/reader não devem ser bloqueados no uso operacional salvo pelo limite de membros do tenant.
9. Adaptação mobile de **conteúdo** de módulos autenticados é Issue própria; o shell (hamburger/drawer) é foundation compartilhada (breakpoint canônico do shell: `md`).
10. Funil de cadastro/planos (J1/J2) usa layout `(auth)` — responsividade própria (`lg` para marketing sidebar); não depender do drawer do shell.
11. Módulo **Membros** (J6/J11 register): hub `/members`, detalhe `/members/[id]`, modais CRUD/import/export/links e `/public/register/[token]` são operáveis em ~375px — Create/Edit/Delete permanecem em modal; **view** é página (aside + abas).
12. Módulo **Integração** (J7/J11 integration): hub `/integration`, detalhe `/integration/[id]`, modais CRUD/Convert/export/links e `/public/integration/[token]` — Convert/CRUD em modal; **view** é página (abas Ficha / Acompanhamento).
13. Módulo **Congregações** (J8): hub `/congregations`, detalhe `/congregations/[id]`, modais CRUD/delete, export PDF da lista de unidades e **Exportar lista** de membros no detalhe — view empilhada (aside + aba); sem migrar CRUD para rotas full-page.
14. Módulo **Ministérios** (J8): hub `/ministries` (`/groups` → redirect), detalhe `/ministries/[id]`, modais CRUD/delete e exports PDF — view empilhada (aside + aba Membros); sem migrar CRUD para rotas full-page.
15. Módulo **Calendário** (J8): **fora da superfície MVP** (DEV-128) — sem nav, `/calendar` → `/`, sem tutoriais de agenda. Código `components/calendar/**` + API preservados; rethink v1 via Eventos (DEV-102). Aniversariantes no hub de Membros.
16. Módulo **Relatórios** (J9): hub `/`, seções do painel e modais de drill-down são operáveis em ~375px — CTAs touch, sheet/`dvh`, sideLayout com chips no mobile; sem migrar drill-downs para rotas full-page; `ReportsFilters` não está montado na Home.
17. Módulo **Config / Igreja** (J5 + hub `/settings`): abas, perfil da igreja, conta, equipe (cards `<md`) e histórico são operáveis em ~375px — nav com scroll horizontal, footer sticky nos modais, form Igreja com CTAs sticky; sem migrar CRUD para rotas full-page.
18. Módulo **Billing** (J10): aba **Plano** (`PaymentManagement`) é operável em ~375px — CTAs touch, footer sticky nos modais Trocar/Confirmar; portal Stripe hosted permanece em nova aba; `/checkout` é funil `(auth)` (DEV-27).
19. Módulo **Aquisição** (J1/J2 + waitlist): landing pública `/` e `/waitlist` operáveis em ~375px — hamburger próprio (não drawer do app), header `fixed`, CTAs touch, waitlist ≥16px, âncoras `/#faq` e `/#waitlist` a partir de `/waitlist`; funil register/login inalterado após redirect.
20. **Admin OPS** não entra nas jornadas J1–J13 nem no Mintlify. App interno `admin-ops/` (`:3002`): `/login`, `/` (Visão geral), `/churches`, `/churches/[id]`, `/waitlist`, `/health`. Auth: `POST /api/ops/login`. Console: `GET /api/ops/overview`, `/churches`, `/churches/:id`, `/waitlist`, `PATCH /api/ops/waitlist/:id`, `GET /api/ops/health`, `GET /api/ops/http-latency`. Não usar o shell do Painel. Sentry continua fora.
21. Módulo **Ensino** (J13): hub `/teaching`, detalhe de turma com abas (Inscritos / Aulas / Estatísticas / Materiais / Certificados + `?tab=`), fila de possível membro, emissão de certificados PDF após Encerrada e `/public/teaching/[token]` operáveis em ~375px — sem confundir Turma com GroupType Classe; convidado fora da cota.

---

## Arquivos analisados

- `frontend/src/app/**/page.tsx`, `layout.tsx` (árvore de rotas)
- `frontend/src/components/main/Sidebar.tsx`, `SidebarBrand.tsx`, `SidebarAccount.tsx`, `MobileShellBar.tsx`, `MainNavLinks.tsx`, `MobileNavDrawer.tsx`, `AppAlertStrip.tsx`, `navItems.ts`
- `frontend/src/components/AuthGuard.tsx`, `ProtectedRoute.tsx`
- `frontend/src/app/(main)/layout.tsx`
- `frontend/src/components/auth/ChurchSelectionGate.tsx`
- `frontend/src/app/(main)/settings/page.tsx`
- `frontend/src/context/AuthContext.tsx`, `MembersContext.tsx`, `IntegrationContext.tsx`
- `frontend/src/components/members/MemberImportModal.tsx`, `hooks/useMemberImport.ts`
- `frontend/src/lib/tutorials/**`
- `landing/src/app/page.tsx`, `waitlist/page.tsx`
- `landing/src/utils/planFunnel.ts`, `components/Pricing.tsx`, `Hero.tsx`
- `admin-ops/src/app/page.tsx`, `login/page.tsx`, `churches/page.tsx`, `churches/[id]/page.tsx`, `health/page.tsx`
- `docs/levantamento-fluxos.md` (fluxos M1–M13)
- `docs/01_produto/personas-e-usuarios.md`, `visao-do-produto.md`
