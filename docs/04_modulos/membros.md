---
type: modulo
nome: membros
status: Ativo
complexidade: Alta
ultima_atualizacao: 2026-12-17
versao: "1.16"
owner: (não identificado no código)
tags: [módulo, membros]
depende_de: [auth, igreja-config, billing, congregacoes, grupos]
integracoes: [Supabase PostgreSQL, Resend]
---

# Módulo — Membros

> Rol oficial de membros da igreja: CRUD, status, import CSV, links de autocadastro e consultas (listagem, aniversários, reports).  
> Regras: [[02_regras-de-negocio/regras-por-modulo/membros]] · Índice: [[04_modulos/index]] · Schema: [[03_arquitetura/banco-de-dados]].

---

## 1. 📌 Visão Geral

Gerencia o **cadastro pastoral/administrativo** de pessoas no tenant (`church_id`): quem entra no rol, quem fica ativo (conta no plano), quem é inativado ou removido, e como a igreja escala o cadastro (batch, CSV, link público).

Existe porque a proposta do Flock é operação eclesiástica multi-tenant com **quota por plano** e isolamento por igreja — o “membro” é a entidade de negócio central (≠ usuário de login).

No sistema, alimenta grupos, calendário (responsável/participantes), integração (mentor/conversão), relatórios/export e o contador de billing.  
Produto: [[01_produto/visao-do-produto]].

---

## 2. ⚖️ Bounded Context

### ✅ Este módulo É responsável por:

- CRUD de `members` (tenant-scoped)
- `PATCH .../status` (`situation` / `active` derivado) e efeitos (cota na reativação; limpar agenda futura ao sair de Ativo)
- Batch create e import CSV (validate + import)
- Unicidade de nome/e-mail na igreja; validação Joi do formulário
- `checkMemberLimit` no create/batch/import/público
- Links `public_registration_links` (CRUD autenticado + deactivate)
- Autocadastro `GET/POST /api/public/registration/:token` (+ groups do form): o POST cria **solicitação pendente**
- Fila de aprovação do autocadastro (`member_registration_requests`): listar, contar, aprovar (com edição opcional) e rejeitar (BR-MEM-024)
- Listagem paginada/filtros, aniversários, `GET /members/reports`
- Auditoria `logAudit` em create/update/delete/status
- Aviso de proximidade de limite (e-mail Resend via `planLimits`)

### ❌ Este módulo NÃO é responsável por:

- Usuários Auth / papéis da equipe (→ [[04_modulos/auth]], [[04_modulos/igreja-config]])
- Pipeline pré-membro `integration_members` (→ [[04_modulos/integracao]])
- CRUD de congregações/grupos em si (só valida/associa)
- Export PDF/CSV de listas e **ficha de cadastro em branco** (`/api/export/*` → [[04_modulos/relatorios]])
- Stripe checkout/webhooks (só consome quota via `plan_type` / `past_due`)

---

## 3. 📁 Estrutura de Arquivos

```
backend/src/
├── routes/
│   ├── members.ts                 → CRUD + import + reports + birthdays
│   ├── registrationLinks.ts       → links públicos gerenciados
│   └── public.ts                  → registration/:token (parte membros)
├── controllers/
│   ├── memberController.ts        → núcleo CRUD/list/status/batch/reports
│   ├── memberImportController.ts  → validate/import HTTP
│   ├── publicRegistrationController.ts
│   ├── pendingRegistrationController.ts → fila de aprovação (DEV-281)
│   └── registrationLinkController.ts
├── services/ (import)
│   └── memberImportService.ts     → parse CSV, skipDuplicates, inserts
├── validators/
│   ├── memberValidator.ts         → Joi create/update
│   └── registrationLinkValidator.ts
├── middlewares/
│   ├── upload.ts                  → multer CSV ≤10MB
│   ├── publicRegistrationAuth.ts
│   └── publicPostLimiter.ts       → 15/15min POST público
├── utils/
│   ├── planLimits.ts              → checkMemberLimit + warning e-mail
│   ├── memberValidations.ts       → email único, grupos válidos
│   ├── dateNormalizer.ts
│   ├── csvParser.ts               → mapping CSV, skip Idade/Status/Congregação, aliases legado
│   └── auditLogger.ts
└── types/index.ts                 → interface Member

frontend/src/app/
├── (main)/members/                → hub (+ **Ficha de Cadastro** → PDF em branco)
├── (main)/members/[id]/          → página de detalhe (`MemberDetailView`)
└── public/register/[token]/      → form autocadastro

frontend/src/components/members/   → lista, forms, modais CRUD/import/export; `MemberDetailView`
frontend/src/components/entity-detail/ → shell compartilhado (aside + tabs + `?tab=`)

Testes: `utils/__tests__/csvParser.test.ts` (mapping/skip/legado). CRUD/HTTP sem suite dedicada.
Migrations: recebimento e família em `members`; questionário eclesiástico só em `integration_members` (DEV-91). Sem pasta local de migrations.
```

---

## 4. 🗄️ Entidades e Models

### members

Cadastro oficial do membro no tenant.

| Campo | Tipo | Nullable | Default | Descrição |
| --- | --- | --- | --- | --- |
| id | uuid | NOT NULL | gen_random_uuid() | PK |
| church_id | uuid | NOT NULL | — | Tenant |
| congregation_id | uuid | NOT NULL | — | Congregação (obrigatória; FK RESTRICT) |
| name | text | NOT NULL | — | Nome completo |
| birth | date | NOT NULL | — | Nascimento (não futuro) |
| gender | text | NULL* | — | Masculino/Feminino (*Joi exige; CHECK DB) |
| marital_status | text | NULL* | — | Solteiro… União Estável |
| nationality | text | NULL | — | legado |
| document | text | NULL | — | CPF/CNPJ se informado |
| address*, cep, city, state, … | text | NULL | — | Endereço / contato |
| email, phone, whatsapp | text | NULL | — | Contato |
| spouse, wedding_date, *_is_member | … | NULL | — | Família |
| father_name, mother_name | text | NULL | — | Filiação |
| children | jsonb | NULL | `[]` | `[{name,birth}]` |
| baptism_*, admission*, occupation | … | NULL | — | Recebimento / batismo / profissão (não é o questionário pastoral) |
| situation | text | NOT NULL | `ativo` | Situação: ativo, inativo, transferido, desligado, falecido |
| situation_changed_at | timestamptz | NOT NULL | now() | Última mudança de situação |
| active | boolean | NULL | `true` | Derivado de situation=ativo; conta na quota se true |
| created_at | timestamptz | NULL | now() | Criação |

\*Tipos TS incluem `updated_at`; **coluna `updated_at` não existe no schema live** — não filtrar/ordenar por ela no SQL.

**Relacionamentos:**

- Pertence a: `churches` (`church_id`), `congregations` (`congregation_id`, **RESTRICT**)
- Tem muitos: `member_groups`; referenciado por grupos (responsible), calendário, integração (mentor)

**Soft delete:** **não** via `deleted_at`. Situações não-Ativo ⇒ `active=false`. **DELETE = hard delete.**  
**Auditoria:** `audit_logs` (entity `member`) + `created_at` na row. O autocadastro pelo link público também grava `create` com `event: public_registration` e `link_name` (o campo `notes` do link). Na aba Histórico, o autor exibido é o nome do link.

### member_groups

N:N membro↔grupo (escrito no create/update de membros).

| Campo | Tipo | Default | Descrição |
| --- | --- | --- | --- |
| id | uuid | gen_random_uuid() | PK |
| member_id / group_id | uuid | — | FKs CASCADE |
| created_at | timestamptz | now() | Vínculo |

UNIQUE `(member_id, group_id)`.

### member_registration_requests

Cadastros do autocadastro aguardando aprovação (DEV-281). Detalhe de colunas em [[03_arquitetura/banco-de-dados]]. Não conta na cota nem aparece em listas/relatórios; ao aprovar vira `members` e a linha é apagada; ao rejeitar, a linha é apagada.

### public_registration_links

Capability de autocadastro.

| Campo | Tipo | Default | Descrição |
| --- | --- | --- | --- |
| id | uuid | uuid_generate_v4() | PK |
| church_id | uuid | — | Tenant |
| token | text | UNIQUE | Segredo URL |
| expires_at | timestamptz | — | Expiração |
| max_uses / current_uses | int | null / 0 | Limite |
| is_active | boolean | true | Soft disable |
| default_congregation_id | uuid | null (legado) | **Obrigatório na API** na criação/edição (BR-MEM-019). Congregação do autocadastro; form público não escolhe. |
| created_by | uuid | null | Auth user |
| notes | text | null | — |
| created_at / updated_at | timestamptz | now() | Audit |

```typescript
// Conceitual (sem Prisma)
// members { id, church_id, name, birth, active, ...form fields }
// member_groups { member_id, group_id }
// public_registration_links { token, expires_at, max_uses, is_active }
```

---

## 5. 🌐 Interface Pública

### `/api/members` — JWT + reader no router; mutações editor+

| Método | Rota | Auth | Role | Descrição |
| --- | --- | --- | --- | --- |
| GET | `/api/members/` | ✅ | ≥ reader | Lista paginada + filtros |
| GET | `/api/members/reports` | ✅ | ≥ reader | Relatórios (RL 10/min) |
| GET | `/api/members/birthdays/count` | ✅ | ≥ reader | Contagem aniversariantes |
| GET | `/api/members/birthdays/list` | ✅ | ≥ reader | Lista aniversariantes |
| POST | `/api/members/import/validate` | ✅ | ≥ editor | Valida CSV (BR-MEM-018) |
| POST | `/api/members/import` | ✅ | ≥ editor | Importa CSV; `congregation_id` vem do modal |
| GET | `/api/members/:id` | ✅ | ≥ reader | Detalhe |
| GET | `/api/members/pending-registrations` | ✅ | ≥ editor | Lista cadastros pendentes (escopo por congregação) |
| GET | `/api/members/pending-registrations/count` | ✅ | ≥ editor | Contador (badge do menu) |
| POST | `/api/members/pending-registrations/:id/approve` | ✅ | ≥ editor | Aprova (body opcional `{ member }` = editar e aprovar) |
| DELETE | `/api/members/pending-registrations/:id` | ✅ | ≥ editor | Rejeita (exclui dados + audita) |
| POST | `/api/members/` | ✅ | ≥ editor | Criar |
| POST | `/api/members/batch` | ✅ | ≥ editor | Lote |
| PUT | `/api/members/:id` | ✅ | ≥ editor | Atualizar |
| PATCH | `/api/members/:id/status` | ✅ | ≥ editor | Só `active` |
| DELETE | `/api/members/:id` | ✅ | ≥ editor | Hard delete |

### `/api/registration-links`

| Método | Rota | Auth | Role | Descrição |
| --- | --- | --- | --- | --- |
| GET | `/` | ✅ | ≥ reader | Listar |
| GET | `/:id` | ✅ | ≥ reader | Detalhe |
| POST | `/` | ✅ | ≥ editor | Criar link (`default_congregation_id` obrigatório) |
| PUT | `/:id` | ✅ | ≥ editor | Atualizar (edição completa exige congregação) |
| PATCH | `/:id/deactivate` | ✅ | ≥ editor | `is_active=false` |
| DELETE | `/:id` | ✅ | ≥ editor | Hard delete link |

### `/api/public` (registration)

| Método | Rota | Auth | Role | Descrição |
| --- | --- | --- | --- | --- |
| GET | `/registration/:token` | 🔗 | — | Validar link; retorna `default_congregation_id` (sem lista de congregações) |
| GET | `/registration/:token/groups` | 🔗 | — | Ministérios da congregação do link |
| POST | `/registration/:token` | 🔗 | — | Registrar **cadastro pendente** na congregação do link (RL 15/15min; não cria membro nem consome cota; 201 `status: pending`) |

**Total aprox.:** **25** endpoints do domínio membros.

### UI — lista de membros (`/members`)

**Lista compacta empilhada (modo lista):** sem gap entre cards; `border-radius` só no primeiro/último da página (`single`/`first`/`middle`/`last` via `lib/stackedListPosition`); hover leve; clique no card abre `/members/[id]` (ações e contatos com `stopPropagation`). O mesmo padrão vale para listagens de pessoa em Integração, detalhe de congregação/ministério, modais de relatório/seleção e aniversariantes. Modo **card/grid** permanece com cards soltos.

**Escopo por congregação (`ActiveViewStickyBar`):** sticky fixa no topo com “Visualizando” + Select (**Todas as igrejas** | congregações). Só aparece com ≥2 congregações acessíveis (`hideWhenSingleCongregation`). Default = Todas as igrejas. Deep link `?congregation_id=` hidrata o sticky. O filtro de congregação **não** fica no corpo da filter bar/chips — só situação, ordenação, busca e avançados.

| Ação | Visibilidade | Descrição |
| --- | --- | --- |
| **Ficha de Cadastro** | reader+ | Baixa PDF em branco via `GET /api/export/members/registration-form/pdf` (handler em [[04_modulos/relatorios]]). Template A4 para impressão: pessoais, família, contato/endereço, **Informações de Recebimento** (sem questionário eclesiástico). |

### Faixa de aniversariantes (`/members`)

Entre o título da página e a busca. Visível para reader+ (quem já abre o hub).

- Mês corrente ao entrar; setas trocam mês e ano.
- Contagem e lista usam `GET /api/members/birthdays/count` e `/list` ([[BR-REL-004]]): só membros ativos com data de nascimento.
- `congregation_id` enviado = escopo da sticky (não filtro no corpo). Busca, status e filtros avançados da lista não entram na consulta.
- Contagem maior que zero: **Ver** abre o modal do mês. Clique no nome vai para `/members/[id]`.
- O Calendário mantém o próprio card e modal ([[04_modulos/calendario]]).

Demais exports (ficha preenchida de um membro, listas PDF/CSV) permanecem nos fluxos de detalhe/lista e módulo relatórios.

### Contrato CSV (import + roundtrip)

Fonte de labels: `memberCsvFieldLabels` em `utils/pdf/listFields.ts`. Modelo: `frontend/public/templates/importacao-membros.csv`.

- **Operacional:** pessoais, família (incl. *Cônjuge/Pai/Mãe é membro*), contato, endereço, recebimento.
- **Fora:** questionário eclesiástico.
- **Legado só no import** (aliases; colunas no final do modelo): `nationality`, `document`, `baptism_date`.
- **Skip no import:** cabeçalhos Idade / Status / Congregação não viram cadastro. Congregação = modal (BR-MEM-017).
- **Defaults de situação no import:** o serviço injeta `situation=ativo` e `situation_changed_at`; o Joi de `validateMember` (modo `import`) aceita esses campos — o modelo CSV **não** os declara como colunas.
- **Export:** `POST /api/export/members/list/csv` ([[04_modulos/relatorios]]); UI sem nationality/document/baptism; labels oficiais reimportáveis.
- **Permissões:** import editor+; export reader+.

**Responsividade (mobile/tablet):** toolbar e filtros fazem wrap; labels curtas em `<sm`; alvos touch `min-h-11`. CRUD, import, export PDF/CSV e links de autocadastro usam o `Modal` compartilhado (`frontend/src/components/ui/Modal.tsx`) em sheet inferior no mobile (`dvh`, safe-area, scroll interno; props opcionais `description` / `footer`). Export de lista PDF/CSV também passa por esse `Modal` (não overlay ad hoc). Desktop (≥`md`/`sm` conforme componente) permanece equivalente.

### UI — cadastros pendentes (`/members`)

Visível só para Admin/Editor. Botão **Pendentes (N)** no cabeçalho e badge no item **Membros** do menu (contador via `PendingRegistrationsProvider`). O modal lista cada cadastro (nome, idade, congregação, contato, data e link de origem) com **Aprovar**, **Editar e aprovar** (reusa `MemberForm` em modo edição) e **Rejeitar** (confirmação). Cota cheia bloqueia a aprovação com aviso no próprio modal. A tela pública `/public/register/[token]` informa "Cadastro enviado!" (aguardando revisão da secretaria).

### UI — detalhe do membro (`/members/[id]`)

Hub `/members` abre o detalhe em **página** (não modal). Shell: `EntityDetailLayout` + `useEntityTab` (`frontend/src/components/entity-detail/`). Create/Edit/Delete/Export de lista permanecem em `Modal`.

- **Header:** círculo com 2 iniciais (`getNameInitials`) à esquerda do nome e badge ativo/inativo. Sem subtítulo de congregação. Ações: voltar, export PDF da ficha, editar, excluir / status.
- **Coluna esquerda** (não entra em `MEMBER_TABS`):
  1. **Informações Eclesiásticas** — nome completo da igreja, tipo de recebimento e data de recebimento. Batismo não aparece na ficha (o campo segue no cadastro/API). Sem questionário eclesiástico (fonte: Integrante, [[BR-INT-016]]).
  2. **Contatos** — telefone, WhatsApp e e-mail com rótulo, valor e copiar (`ContactRowsList` `labeled`). Sem os três: “Nenhum contato informado.”
- **Abas** (`?tab=`; inválido é limpo da URL → default; `?tab=familia` legado cai em **Dados**):
  1. **Dados** (`dados`) — pessoais, endereço e família (cônjuge, pai, mãe, filhos; empty se vazio). Sem card de recebimento. Cards em 2 colunas só em `min-width: 1920px`.
  2. **Vínculos** (`vinculos`) — congregação (mesmo nome completo do bloco eclesiástico) e ministérios. Mesmo breakpoint de grid.

> Create/Edit (`MemberForm`) continuam em modal; alinhamento fino form ↔ abas do detalhe é follow-up separado.

### Contrato principal — `POST /api/members/`

```typescript
// Request (resumo — Joi memberValidator + groups opcional):
{
  name: string;                 // obrigatório, único na church (ilike)
  birth: string | Date;         // YYYY-MM-DD, não futuro
  gender: 'Masculino' | 'Feminino';
  marital_status: 'Solteiro' | 'Casado' | 'Divorciado' | 'Viúvo' | 'Outro' | 'União Estável';
  address?: string; city?: string; state?: string; // exigidos pelo Joi de negócio
  admission?: string; admission_date?: string;
  email?: string;               // único na church se informado
  document?: string;            // CPF/CNPJ se informado
  congregation_id: string;      // UUID obrigatório (BR-MEM-017)
  groups?: string[];            // UUIDs de groups da igreja
  children?: Array<{ name: string; birth: string }>;
  // questionário eclesiástico NÃO entra (BR-INT-016 / BR-MEM-004)
  active?: boolean;             // create força/assume true (BR-MEM-005)
}

// Response 201: Member (+ groups hidratados se associados)

// Erros:
// 401 — não autenticado
// 403 — Limite de membros / past_due (planLimits)
// 400 — validação Joi (contato na criação, gênero), grupos inválidos, erro DB
// 409 — possível duplicidade (name_birth e/ou email); reenviar com acknowledgeDuplicates
// 500 — erro interno
```

### Listagem — `GET /api/members/?page=&limit=`

```typescript
// Query: page (default 1), limit (1–100), search, active, congregation_id,
// gender, marital_status, city, state, date ranges, age_from/to,
// has_children=true|false (JSONB children.length > 0; filtro em memória + paginação),
// sort_by whitelist, sort_order

// 200:
{
  data: Member[];
  pagination: { page, limit, total, totalPages, hasNextPage, hasPrevPage, nextPage, prevPage };
  filters: { ... };
  sorting: { sort_by, sort_order };
}
```

---

## 6. ⚙️ Regras de Negócio

Detalhe: [[02_regras-de-negocio/regras-por-modulo/membros]] (**22** regras).

| ID | Declaração curta |
| --- | --- |
| BR-MEM-001 | Create só se caber no plano e ≠ `past_due` |
| BR-MEM-002 | Aviso de nome normalizado + mesma data de nascimento (confirmável) |
| BR-MEM-003 | E-mail repetido é aviso confirmável, não bloqueio |
| BR-MEM-004 | Campos obrigatórios / formatos (Joi); gênero só Masculino ou Feminino |
| BR-MEM-005 | Novo membro nasce `active=true` |
| BR-MEM-006 | Ministérios devem pertencer à igreja |
| BR-MEM-007 | Import respeita capacidade restante |
| BR-MEM-008 | Import: aviso de contato/duplicidade; não pula só por nome |
| BR-MEM-009 | Mutações exigem editor+ |
| BR-MEM-010 | DELETE = hard delete + audit |
| BR-MEM-011 | Inativar remove participações futuras no calendário |
| BR-MEM-012 | Quota conta só `active=true` |
| BR-MEM-013 | Link público: token ativo, não expirado, usos OK |
| BR-MEM-014 | Público também checa plano |
| BR-MEM-015 | Race max_uses → rollback membro + 409 |
| BR-MEM-016 | Link: expires futuro ≤1 ano; max_uses 1–10000 |
| BR-MEM-017 | `congregation_id` UUID obrigatório (sem Sede/null) |
| BR-MEM-018 | CSV operacional (sem questionário; legado só no import; skip Idade/Status/Congregação) |
| BR-MEM-019 | Link público: congregação na criação; form anônimo sem escolha; ministérios da cong. do link |
| BR-MEM-020 | Criação exige um contato, salvo menor sem contato próprio |
| BR-MEM-021 | Consentimento de comunicação com data e origem; ausência não presume aceite |
| BR-MEM-022 | Autocadastro coincidente não revela o outro membro e marca revisão na ficha |

**Inferido:** reativar via PATCH pode **não** revalidar limite do plano.

---

## 7. 🔄 Fluxos do Módulo

### Fluxo: Criar membro (app)

```mermaid
sequenceDiagram
  autonumber
  actor U as Editor+
  participant API as memberController
  participant LIM as checkMemberLimit
  participant DB as PostgreSQL
  participant AUD as audit_logs

  U->>API: POST /api/members
  activate API
  API->>API: auth + requireRole(editor)
  API->>LIM: canAdd(+1)?
  alt Limite / past_due
    LIM-->>API: canAdd=false
    API-->>U: 403
  end
  API->>API: validateMember + normalize dates
  API->>DB: avisos nome+nascimento / e-mail (409 se não confirmado) + grupos
  API->>DB: INSERT members
  opt groups[]
    API->>DB: INSERT member_groups (rollback member se falhar)
  end
  API->>AUD: logAudit create
  API-->>U: 201 Member
  deactivate API
```

### Fluxo: Autocadastro por link

```mermaid
sequenceDiagram
  autonumber
  actor V as Visitante
  participant API as publicRegistration
  participant MW as publicRegistrationAuth
  participant LIM as planLimits
  participant DB as PostgreSQL

  V->>API: GET /public/registration/:token
  API->>MW: valida token/active/expiry/max_uses
  API->>LIM: capacidade
  API-->>V: valid + church + default_congregation_id

  V->>API: POST /public/registration/:token + body
  activate API
  API->>API: congregation_id := link.default_congregation_id
  API->>API: validateMember + grupos
  API->>DB: INSERT member_registration_requests (pendente, sem cota)
  API->>DB: increment current_uses
  alt race max_uses
    API->>DB: DELETE solicitação (rollback)
    API-->>V: 409
  end
  API-->>V: 201 (status pending)
  deactivate API
```

### Fluxo: Inativar

```mermaid
sequenceDiagram
  autonumber
  actor U as Editor+
  participant API as setMemberStatus / update
  participant DB as PostgreSQL

  U->>API: PATCH /members/:id/status { active: false }
  API->>DB: UPDATE active=false
  API->>DB: DELETE calendar_participants futuros do membro
  API->>API: logAudit
  API-->>U: 200
```

### Estados — `members.active`

```mermaid
stateDiagram-v2
  [*] --> Ativo: create / import / público (active=true)
  Ativo --> Inativo: PATCH/PUT active=false
  Inativo --> Ativo: PATCH/PUT active=true
  Ativo --> [*]: DELETE hard
  Inativo --> [*]: DELETE hard

  note right of Ativo
    Conta em checkMemberLimit
  end note
```

### Estados — link de registro

```mermaid
stateDiagram-v2
  [*] --> Ativo: create is_active=true
  Ativo --> Inativo: deactivate / is_active=false
  Ativo --> Expirado: expires_at passada
  Ativo --> Esgotado: current_uses >= max_uses
  Inativo --> Ativo: update/reativar (se suportado)
  Ativo --> [*]: DELETE
  Inativo --> [*]: DELETE
```

---

## 8. 🔗 Integrações

### Supabase PostgreSQL (via service_role)

- **Propósito:** persistência de members / links / member_groups / audit  
- **Ops:** `.from('members'|…)` insert/update/delete/select; sem ORM  
- **Falha:** mapeada para 400/404/500  
- **Config:** `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`

### Resend (indireto via `planLimits`)

- **Propósito:** e-mail de aviso ao owner quando igreja se aproxima do limite (thresholds)  
- **Falha:** log; create do membro não é bloqueado pelo e-mail  
- **Config:** `RESEND_*`

```mermaid
sequenceDiagram
  participant MEM as createMember / checkMemberLimit
  participant EXT as Resend
  MEM->>MEM: conta ativos vs limite
  opt threshold 80/90/100%
    MEM->>EXT: sendEmail aviso
    EXT-->>MEM: ok/erro (best-effort)
  end
```

Sem Stripe direto neste módulo.

---

## 9. ⚙️ Operações em Background

Este módulo **não** possui cron/job dedicado.

| Operação | Tipo | Trigger | Frequência | Descrição |
| --- | --- | --- | --- | --- |
| Aviso de limite | Fire-and-forget | Dentro de `checkMemberLimit` | On-demand | E-mail se threshold |
| Import CSV | Sync no request | POST import | On-demand | Parse + inserts (pesado) |

Falha de import = resposta HTTP com relatório parcial (erros por linha e avisos de contato/duplicidade); sem fila/retry automático. Aviso não impede a linha de entrar.

---

## 10. 🚨 Tratamento de Erros

| Situação | HTTP | error | Quando |
| --- | --- | --- | --- |
| Não autenticado | 401 | `Não autorizado` | sem user |
| Sem role | 403 | `Permissão insuficiente` | requireRole |
| Limite / past_due | 403 | `Limite de membros atingido` (+ detalhes quota) | create/import/público |
| Possível duplicidade | 409 | `Possível duplicidade` + `code: DUPLICATE_CONFIRMATION_REQUIRED` | create/update no Painel |
| Sem contato na criação | 400 | pedir contato ou exceção de menor | create interno e público |
| Gênero inválido | 400 | `Gênero deve ser Masculino ou Feminino` | create/update/import (linha) |
| Grupos inválidos | 400 | `Erro ao validar grupos` | create/update |
| Validação Joi / query | 400 | `Dados inválidos` / página/limite | vários |
| Não encontrado | 404 | `Membro não encontrado` / link | get/delete/público |
| Link inválido/expirado | 403/404 | conforme middleware | público |
| Race max_uses | 409 | limite de usos | público POST |
| Relatórios flooding | 429 | rate reports | GET reports |
| Público flooding | 429 | publicPostLimiter | POST registration |
| Erro interno | 500 | `Erro interno do servidor` | catch |

---

## 11. 🔐 Segurança e Autorização

| Controle | Detalhe |
| --- | --- |
| Router members/links | `authMiddleware` + `requireRole('reader')` |
| Mutações | `requireRole('editor')` |
| Público | token capability; POST rate-limited |
| Tenant | sempre `church_id` do contexto / do link |
| PII | document, email, phones, address, children — não logar em claro |
| Upload | CSV only, 10MB memory |
| Sort whitelist | evita sort em colunas sensíveis (ACHADO 07) |

---

## 12. 🧪 Testes

| Tipo | Arquivo | Cobertura | O que testa |
| --- | --- | --- | --- |
| Unit | `utils/__tests__/csvParser.test.ts` | parcial | Mapping de cabeçalhos, skip Idade/Status/Congregação, aliases legado |

**Gaps:**

- [ ] Create bloqueado em `past_due` / no limite  
- [ ] Nome e e-mail duplicados  
- [ ] Inativar limpa participantes futuros  
- [ ] DELETE hard + audit  
- [ ] Import skipDuplicates + limite  
- [ ] Público: token expirado, max_uses race rollback  
- [ ] Paginação limit > 100 → 400  

---

## 13. 🔗 Dependências

**Consome:**

- [[04_modulos/auth]] — sessão/RBAC  
- [[04_modulos/igreja-config]] — tenant church  
- [[04_modulos/billing]] — `plan_type` / `past_due` via `planLimits`  
- [[04_modulos/congregacoes]] — `congregation_id`  
- [[04_modulos/grupos]] — `groups[]` / `member_groups`  

**Dependem deste:**

- [[04_modulos/integracao]] — mentor / convert→member  
- [[04_modulos/calendario]] — responsável / participantes  
- [[04_modulos/grupos]] — membros do grupo  
- [[04_modulos/relatorios]] — exports sobre members  

```mermaid
graph LR
  MEM[[membros]]
  MEM --> AUTH[[auth]]
  MEM --> CFG[[igreja-config]]
  MEM --> BILL[[billing]]
  MEM --> CON[[congregacoes]]
  MEM --> GRP[[grupos]]
  INT[[integracao]] --> MEM
  CAL[[calendario]] --> MEM
  REL[[relatorios]] --> MEM
  GRP --> MEM
```

---

## 14. ⚠️ Pontos de Atenção

1. **Comentário da rota `DELETE` diz soft delete — mentira;** implementação é hard delete (BR-MEM-010).  
2. **Reativação pode ignorar quota** — validar produto.  
3. **Filtro por idade** carrega membros na app e pagina em memória — perf.  
4. **Import:** `checkDuplicate` por linha pode re-consultar; CSV ≤10MB sync no event loop.  
5. **`updated_at` no type TS sem coluna DB** — não usar em sort SQL.  
6. **Reports** na rota members; PDFs em `/export` (outro módulo) — não misturar.  
7. `congregations` **não tem** coluna `active` — não filtrar por ela no público (raiz do bug DEV-157 / lista vazia). Integração pública ainda pode ter o filtro legado (fora do escopo DEV-157).  
8. Após hard delete, FKs SET NULL / CASCADE (calendar, groups) — familiarizar-se com efeitos.  
9. **UI edição (`MemberForm` mode=edit):** validação Zod no cliente antes do `PUT`. Campos opcionais vindos do Postgres como `null` (enums/booleanos) devem ser normalizados para `undefined`/string vazia no hydrate — senão o submit falha. Em submit inválido, exibir banner + scroll ao campo (`onInvalid`); sucesso mostra toast e fecha o modal. Não hidratar `document` no form (campo sem UI de edição).
10. **Mobile / `Modal`:** evitar `min-h-[70–75vh]` dentro do conteúdo do `Modal` (conflita com flex + `dvh`). Preferir `min-h-0` e deixar o body do Modal rolar; CTAs longos no footer sticky (`footer` prop) ou empilhados no form.
11. **Deploy do autocadastro (DEV-281):** aplicar a migration `member_registration_requests` no Supabase **antes** do deploy do backend; sem ela o POST público falha.

---

## 15. 📝 Histórico de Mudanças

| Data | Versão | Descrição | Issue |
| --- | --- | --- | --- |
| 2026-12-17 | 1.16 | Autocadastro passa por fila de aprovação (Admin/Editor): tabela `member_registration_requests`, rotas `/pending-registrations`, BR-MEM-024; envio não consome cota | DEV-281 |
| 2026-12-03 | 1.15 | Import CSV: `validateMember` aceita `situation` / `situation_changed_at` (defaults do import) | DEV-230 |
| 2026-12-02 | 1.14 | Listagem: filtro `has_children` (drill-down Filhos no Painel) | DEV-220 |
| 2026-12-01 | 1.13 | Sticky: rótulo agregado “Todas as igrejas” (antes Dados Gerais) | DEV-211 |
| 2026-12-01 | 1.12 | Sticky de escopo (Dados Gerais \| igrejas) no hub; remove filtro de congregação do corpo | DEV-209 |
| 2026-10-19 | 1.11 | Link público: congregação obrigatória na criação; form anônimo sem campo; ministérios da cong. do link (BR-MEM-019) | DEV-157 |
| 2026-10-01 | 1.10 | Ficha: iniciais no header; coluna esquerda com Informações Eclesiásticas e Contatos; recebimento sai de Dados; batismo fora da UI | DEV-132 |
| 2026-10-01 | 1.9 | Faixa de aniversariantes no hub `/members` (mês, congregação da lista, nome abre a ficha). Calendário permanece | DEV-131 |
| 2026-09-30 | 1.8 | Aniversariantes do mês no hub `/members` (faixa + modal); não na superfície do Calendário | DEV-129 |
| 2026-09-17 | 1.8 | Aside enxuto (contatos valor+copiar); tab Família fundida em Dados; grid ≥1920px | DEV-124 |
| 2026-09-17 | 1.7 | Detalhe em página `/members/[id]` (aside + abas Dados/Família/Vínculos); remove modal de view | DEV-119 |
| 2026-08-31 | 1.6 | Questionário eclesiástico sai de membros (BR-MEM-004 / BR-INT-016); ficha: **Vínculo na igreja** | DEV-91 |
| 2026-07-14 | 1.0 | Documentação inicial do módulo membros | — |
| 2026-07-15 | 1.1 | Ação UI **Ficha de Cadastro** (export PDF em branco) | DEV-10 |
| 2026-07-21 | 1.2 | UX edição: feedback de validação/sucesso; hydrate null-safe (enums) | DEV-23 |
| 2026-07-22 | 1.3 | UI detalhe: Família top-level com cônjuge; Pessoais em 2 colunas | DEV-24 |
| 2026-08-25 | 1.5 | Contrato CSV operacional (BR-MEM-018): catálogo, skip e legado no import | DEV-49 |
| 2026-07-29 | 1.4 | UX mobile/tablet: hub, Modal sheet, public register, export via Modal | DEV-28 |

---

## Confirmação

| Item | Valor |
| --- | --- |
| Módulo documentado | **membros** ✅ |
| Endpoints | **~21** (12 members + 6 links + 3 public registration) |
| Regras BR-MEM | **19** |
| Integrações | Supabase DB, Resend (avisos de limite) |
| Jobs/cron | Nenhum dedicado |
| Testes | Unitários leves (`csvParser`, `registrationLinkValidator`) |
