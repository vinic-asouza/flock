---
type: modulo
nome: integracao
status: Ativo
complexidade: Alta
ultima_atualizacao: 2026-12-01
versao: "1.7"
owner: (não identificado no código)
tags: [módulo, integracao]
depende_de: [auth, igreja-config, membros, congregacoes]
integracoes: [Supabase PostgreSQL]
---

# Módulo — Integração

> Pipeline de **pré-membros** (`integration_members`): qualificar, acompanhar (mentor/congregação prevista) e **converter** ao rol oficial ou descartar; inclui links de autocadastro público.  
> Regras: [[02_regras-de-negocio/regras-por-modulo/integracao]] · Índice: [[04_modulos/index]] · Membros: [[04_modulos/membros]].

---

## 1. 📌 Visão Geral

É o funil pastoral **antes** da pessoa entrar na cota de membros: cadastros leves (enums em minúsculo), questionário eclesiástico opcional, status `em_progresso` → `integrado` | `descartado`, e operação `POST .../convert` que materializa um `members` operacional (sem copiar o questionário — [[BR-INT-016]]).

Resolve o gap entre interesse/visitante e rol oficial (sem consumir vaga do plano até a conversão).

No sistema, alimenta depois o módulo membros; usa congregações e mentores-membro; exports PDF de integrante ficam em [[04_modulos/relatorios]].  
Produto: [[01_produto/visao-do-produto]].

---

## 2. ⚖️ Bounded Context

### ✅ Este módulo É responsável por:

- CRUD de `integration_members` (tenant-scoped)
- Validação de mentor e congregação prevista
- Unicidade de nome (case-insensitive) entre integrantes da igreja
- Conversão → `members` (mapeamento de enums + `validateMember` + quota)
- Status `em_progresso` / `integrado` / `descartado`
- Links `public_integration_links` e `GET/POST /api/public/integration/:token`
- Listagem paginada/filtros (status, mentor, congregação)
- Auditoria em create/update/delete/convert

### ❌ Este módulo NÃO é responsável por:

- Rol oficial `members` além do convert (→ [[04_modulos/membros]])
- Autocadastro direto no rol (`/public/registration` → membros)
- Billing/Stripe (só `checkMemberLimit` na conversão)
- Export PDF (→ relatórios)
- Auth de usuários do sistema

---

## 3. 📁 Estrutura de Arquivos

```
backend/src/
├── routes/
│   ├── integration.ts              → CRUD + convert
│   ├── integrationLinks.ts         → links autenticados
│   └── public.ts                   → /integration/:token (parte)
├── controllers/
│   ├── integrationController.ts    → núcleo + convert
│   ├── integrationLinkController.ts
│   └── publicIntegrationController.ts
├── validators/
│   └── integrationMemberValidator.ts  → Joi (enums minúsculos)
├── middlewares/
│   ├── publicIntegrationAuth.ts
│   └── publicPostLimiter.ts
├── utils/
│   ├── integrationValidations.ts   → nome único, mentor, cong.
│   ├── omitEcclesiasticalFromMemberPayload.ts → convert (BR-INT-016)
│   ├── planLimits.ts               → só no convert
│   └── auditLogger.ts
└── types/index.ts                  → IntegrationMember

frontend/src/app/
├── (main)/integration/             → hub UI pipeline
├── (main)/integration/[id]/       → página de detalhe (`IntegrationDetailView`)
└── public/integration/[token]/    → form público

frontend/src/components/integration/
├── IntegrationForm.tsx             → 3 seções (pessoais / eclesiásticas / Acompanhamento)
├── EcclesiasticalQuestionnaire.tsx → questionário compartilhado
├── PublicIntegrationForm.tsx       → 2 seções (pessoais + eclesiásticas)
└── IntegrationDetailView.tsx       → leitura: aside + abas Ficha / Acompanhamento

Testes: `validators/__tests__/integrationMemberValidator.test.ts`, `utils/__tests__/omitEcclesiasticalFromMemberPayload.test.ts`, `utils/__tests__/integrationValidations.nameUniqueness.test.ts` (BR-INT-002). CRUD/HTTP sem suite dedicada.
```

---

## 4. 🗄️ Entidades e Models

### integration_members

Pré-membro em acompanhamento.

| Campo | Tipo | Nullable | Default | Descrição |
| --- | --- | --- | --- | --- |
| id | uuid | NOT NULL | gen_random_uuid() | PK |
| church_id | uuid | NOT NULL | — | Tenant |
| name | text | NOT NULL | — | Nome |
| birth | date | NULL | — | Nascimento (não futuro se informado) |
| gender | gender_enum | NULL | — | `masculino` \| `feminino` |
| marital_status | marital_status_enum | NULL | — | solteiro…outro |
| phone / whatsapp | text | NULL | — | Contato |
| expected_admission_type | admission_type_enum | NULL | — | batismo / transferencia / … |
| expected_congregation_id | uuid | NULL | — | Congregação prevista (SET NULL) |
| mentor_id | uuid | NULL | — | FK → members (SET NULL) |
| notes | text | NULL | — | ≤1000 chars (Joi/Zod) |
| years_evangelical … weekly_activities_which | text/boolean | NULL | — | Questionário eclesiástico (12 campos, todos opcionais; ver [[BR-INT-003]]) |
| status | integration_status_enum | NOT NULL | `em_progresso` | Pipeline |
| created_at / updated_at | timestamptz | NOT NULL | utc now | Audit row |

**Relacionamentos:**

- Pertence a: `churches`, opcionalmente `congregations`, `members` (mentor)
- Não há `member_groups` nesta tabela — grupos só no convert (payload → members)

**Soft discard:** `status=descartado` (consultável; pode voltar). **Excluir:** hard DELETE só admin/owner.  
**Auditoria:** `audit_logs` entity `integration_member` (action convert incluída); autor de cadastro público como `Cadastro público (link: {nome})`.

> **Não conta** em `checkMemberLimit` até virar `members.active`.

### public_integration_links

Espelho dos registration links, incluindo `default_congregation_id` (BR-INT-017).

| Campo | Tipo | Default | Descrição |
| --- | --- | --- | --- |
| id | uuid | uuid_generate_v4() | PK |
| church_id | uuid | — | Tenant |
| token | text | UNIQUE | Segredo URL |
| expires_at | timestamptz | — | Expiração |
| max_uses / current_uses | int | null / 0 | Limite |
| is_active | boolean | true | Soft disable |
| created_by | uuid | null | Auth user |
| default_congregation_id | uuid | null (legado) | **Obrigatório na API** na criação/edição (BR-INT-017). Congregação prevista do autocadastro; form público não escolhe. |
| notes | text | null | — |
| created_at / updated_at | timestamptz | now() | Audit |

```typescript
// Conceitual
// integration_members { id, church_id, name, status, mentor_id, expected_congregation_id, ...enums }
// public_integration_links { token, expires_at, max_uses, is_active, default_congregation_id }
```

**Atenção de domínio:** labels de gender/marital **diferem** de `members` (minúsculo vs Title Case PT). Convert usa `mapGenderToMember` / `mapMaritalStatusToMember`.

---

## 5. 🌐 Interface Pública

### `/api/integration` — JWT + reader; mutações editor+

| Método | Rota | Auth | Role | Descrição |
| --- | --- | --- | --- | --- |
| GET | `/api/integration/` | ✅ | ≥ reader | Lista paginada + filtros |
| GET | `/api/integration/:id` | ✅ | ≥ reader | Detalhe |
| POST | `/api/integration/` | ✅ | ≥ editor | Criar (`em_progresso`) |
| PUT | `/api/integration/:id` | ✅ | ≥ editor | Atualizar (incl. status) |
| DELETE | `/api/integration/:id` | ✅ | ≥ editor | Hard delete |
| POST | `/api/integration/:id/convert` | ✅ | ≥ editor | → member |

### `/api/integration-links`

| Método | Rota | Auth | Role | Descrição |
| --- | --- | --- | --- | --- |
| GET | `/` | ✅ | ≥ reader | Listar |
| GET | `/:id` | ✅ | ≥ reader | Detalhe |
| POST | `/` | ✅ | ≥ editor | Criar (`default_congregation_id` obrigatório) |
| PUT | `/:id` | ✅ | ≥ editor | Atualizar |
| PATCH | `/:id/deactivate` | ✅ | ≥ editor | Soft disable |
| DELETE | `/:id` | ✅ | ≥ editor | Hard delete |

### `/api/public/integration`

| Método | Rota | Auth | Role | Descrição |
| --- | --- | --- | --- | --- |
| GET | `/:token` | 🔗 | — | Validar link; retorna `default_congregation_id` (sem lista de congregações) |
| POST | `/:token` | 🔗 | — | Criar integrante; `expected_congregation_id` := link (RL 15/15min) |

**Total:** **14** endpoints.

### Contrato — `POST /api/integration/`

```typescript
// Request (Joi integrationMemberValidator):
{
  name: string;                          // obrigatório
  birth?: string | Date | null;
  gender?: 'masculino' | 'feminino' | null;
  marital_status?: 'solteiro'|'casado'|'divorciado'|'viuvo'|'outro'|null;
  phone?: string; whatsapp?: string;
  expected_admission_type?: 'batismo'|'transferencia'|'profissao de fe'|'outro'|null;
  expected_congregation_id?: string | null;  // uuid
  mentor_id?: string | null;                 // uuid member mesma igreja
  notes?: string | null;
  status?: 'em_progresso'|'integrado'|'descartado'; // default create: em_progresso
  // questionário eclesiástico opcional (BR-INT-003 / BR-INT-016):
  // years_evangelical, evangelical_family, is_baptized, baptism_type,
  // baptism_other_church_name, previous_religion, previous_church_active,
  // reason_joining, time_attending, sunday_attendance, weekly_activities,
  // weekly_activities_which
}

// Response 201: IntegrationMember (+ joins opcionais)

// Erros: 400 validação/nome/mentor/cong.; 401/403; 500
```

### Contrato — `POST /api/integration/:id/convert`

```typescript
// Request body: campos Member (validateMember) + groups?: string[]
// Completa dados ausentes a partir do integrante (name, birth, phone, admission map, cong.)
// active forçado true
// Questionário eclesiástico NÃO é copiado para members (BR-INT-016 / omitEcclesiasticalFromMemberPayload)

// Response 201:
{ member: Member; integrationMember: IntegrationMember /* status integrado */ }

// Erros:
// 400 — já integrado / descartado / validateMember / grupos
// 403 — limite de membros / past_due
// 404 — integrante não encontrado
// 500 — falha update status (com rollback do member criado)
```

### Listagem — query

`page`, `limit` (1–100), `status`, `expected_congregation_id`, `mentor_id`, `search`, `sort_by` whitelist (`created_at|updated_at|name|birth|status`), `sort_order`.

Envelope: `{ data, pagination, filters }` (padrão similar a members).

---

## 6. ⚙️ Regras de Negócio

Detalhe: [[02_regras-de-negocio/regras-por-modulo/integracao]] (**16** regras).

| ID | Declaração curta |
| --- | --- |
| BR-INT-001 | Create autenticado default `em_progresso` |
| BR-INT-002 | Nome único na igreja (ilike) |
| BR-INT-003 | Campos/enums/fones validados; questionário opcional |
| BR-INT-004 | Público: sem mentor/admission/notes; persiste questionário |
| BR-INT-005 | Mentor = membro da mesma igreja |
| BR-INT-006 | Mentor na cong. prevista; se `expected_congregation_id` null, qualquer cong. |
| BR-INT-007 | `expected_congregation_id` da mesma igreja |
| BR-INT-008 | Mutações editor+; leitura reader+ |
| BR-INT-009 | Convert bloqueado se integrado/descartado |
| BR-INT-010 | Convert exige vaga no plano |
| BR-INT-011 | Convert atômico (rollback member se status falhar) |
| BR-INT-012 | Payload convert passa `validateMember` |
| BR-INT-013 | DELETE permanente |
| BR-INT-014 | Link público: ativo, expiração, usos |
| BR-INT-015 | Race max_uses → delete integrante + 409 |
| BR-INT-016 | Questionário pertence ao Integrante; convert não copia |
| BR-INT-017 | Congregação do link público (espelho BR-MEM-019) |

**Inferido:** PUT pode ir a `descartado`/`integrado` sem passar pelo convert — confirmar produto (risco de `integrado` sem row em `members`).

---

## 7. 🔄 Fluxos do Módulo

### Fluxo: Criar integrante (app)

```mermaid
sequenceDiagram
  autonumber
  actor U as Editor+
  participant API as integrationController
  participant VAL as Joi + integrationValidations
  participant DB as PostgreSQL

  U->>API: POST /api/integration
  activate API
  API->>VAL: validateIntegrationMember
  API->>VAL: nome único / mentor / congregação
  API->>DB: INSERT integration_members (status em_progresso)
  API->>API: logAudit create
  API-->>U: 201
  deactivate API
```

### Fluxo: Converter → membro

```mermaid
sequenceDiagram
  autonumber
  actor U as Editor+
  participant API as convertIntegrationMember
  participant LIM as checkMemberLimit
  participant DB as PostgreSQL

  U->>API: POST /integration/:id/convert + body Member
  activate API
  API->>DB: load integration_member
  alt status integrado|descartado
    API-->>U: 400
  end
  API->>LIM: canAdd?
  alt sem vaga
    API-->>U: 403
  end
  API->>API: map enums + validateMember + groups
  API->>DB: INSERT members active=true
  API->>DB: UPDATE integration status=integrado
  alt update falha
    API->>DB: DELETE member (rollback)
    API-->>U: 500
  end
  API->>API: logAudit convert
  API-->>U: 201 { member, integrationMember }
  deactivate API
```

### Fluxo: Cadastro público

```mermaid
sequenceDiagram
  autonumber
  actor V as Visitante
  participant API as publicIntegration
  participant MW as publicIntegrationAuth
  participant DB as PostgreSQL

  V->>API: GET /public/integration/:token
  API->>MW: token ativo/expiração/usos
  API-->>V: valid + church + congregations

  V->>API: POST /public/integration/:token
  API->>API: validateIntegrationMember (mínimo + questionário opcional)
  API->>DB: INSERT em_progresso (sem mentor/admission/notes; questionário se informado)
  API->>DB: increment current_uses
  alt race max_uses
    API->>DB: DELETE integration_member
    API-->>V: 409
  end
  API-->>V: 201
```

### Estados — `integration_members.status`

```mermaid
stateDiagram-v2
  [*] --> em_progresso: create / público
  em_progresso --> integrado: POST convert (sucesso)
  em_progresso --> descartado: PUT status
  em_progresso --> [*]: DELETE
  descartado --> [*]: DELETE
  integrado --> [*]: DELETE

  note right of integrado
    Deve existir members correspondente
    se veio do convert
  end note
```

### Estados — link público

```mermaid
stateDiagram-v2
  [*] --> Ativo: create
  Ativo --> Inativo: deactivate
  Ativo --> Expirado: expires_at
  Ativo --> Esgotado: usos esgotados
  Ativo --> [*]: DELETE
  Inativo --> [*]: DELETE
```

### UI — hub e detalhe (`/integration`, `/integration/[id]`)

**Escopo por congregação (`ActiveViewStickyBar`):** sticky fixa no topo com “Visualizando” + Select (**Todas as igrejas** | congregações). Só com ≥2 congregações acessíveis. Filtra a listagem por `expected_congregation_id`. O controle “Congregação prevista” **não** aparece mais no corpo da filter bar (permanece nos formulários/detalhe).

**Form autenticado (`IntegrationForm`):** três seções na ordem — Informações pessoais → Informações eclesiásticas (questionário + tipo de recebimento previsto + congregação prevista) → Acompanhamento (mentor, status na edição, observações). Create/Edit/Convert em `Modal` `xl`; CTAs no footer sticky.

**Form público (`PublicIntegrationForm`):** duas seções — pessoais e eclesiásticas (questionário). Sem seletor de congregação (vem do link, BR-INT-017). Sem mentor, tipo de recebimento previsto, observações nem status. Header sticky (padrão DEV-212). Copy de `time_attending` usa o nome da igreja do link.

**Links de Autocadastro (`IntegrationLinksModal`):** na criação/edição, Select **Congregação *** obrigatório (padrão Membros / BR-MEM-019).

**Detalhe (`IntegrationDetailView`):** página com `EntityDetailLayout` + `useEntityTab`. Identidade no header: círculo cinza com iniciais (`getNameInitials`), nome, badge de status e subtítulo com congregação prevista. Aside: seção **Contatos** (rótulo estilo aba ativa + `ContactRowsList` labeled; vazio “Nenhum contato informado.”), “Atualizado em” e CTAs por status (integrar/descartar/remover). Sem repetir nome/status/congregação/iniciais no aside. Tipo de recebimento previsto fica na **Ficha**; Telefone/WhatsApp só em Contatos (não no card pessoais). Export PDF / editar no header. Abas (`?tab=`):

| Tab | Default | Conteúdo |
| --- | --- | --- |
| **Ficha** (`ficha`) | sim | Pessoais (sem Tel/WhatsApp) + eclesiásticas (incl. tipo de recebimento previsto) em leitura; questionário só com valores preenchidos. Cards em 2 colunas só em `min-width: 1920px` quando aplicável. |
| **Acompanhamento** (`acompanhamento`) | — | Mentor, status, observações (preparada para timeline futura) |

| Ação (hub) | Visibilidade | Descrição |
| --- | --- | --- |
| **Ficha de pré-cadastro** | reader+ | Baixa PDF em branco via `GET /api/export/integration/registration-form/pdf` (handler em [[04_modulos/relatorios]], BR-REL-013). Desktop: “Ficha de pré-cadastro”; mobile: “Ficha”. Não gated por `canEdit`. |
| **Links de Autocadastro** | reader+ | Modal de links públicos. |
| **Novo integrante** | editor+ | CTA primário; desabilitado para reader. |

Export da ficha preenchida fica no detalhe; lista PDF no hub (`ExportIntegrationModal`).

**Responsividade (mobile/tablet):** toolbar e filtros fazem wrap; labels curtas em `<sm`; alvos touch `min-h-11`. CRUD, Convert, export PDF da lista e links usam o `Modal` compartilhado em sheet inferior no mobile. Detalhe é página full (aside empilha acima das abas em `<md`). Autocadastro público: `/public/integration/[token]` com safe-area + `PublicIntegrationForm`.

---

## 8. 🔗 Integrações

Este módulo **não** chama Stripe/Resend/S3 diretamente.

### Supabase PostgreSQL (service_role)

- Persistência de `integration_members` / `public_integration_links` / insert em `members` no convert  
- **Config:** `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`

```mermaid
sequenceDiagram
  participant INT as Integration Controller
  participant DB as Supabase PostgREST
  INT->>DB: CRUD integration_members / convert INSERT members
  DB-->>INT: rows / error
```

---

## 9. ⚙️ Operações em Background

N/A — **sem** jobs/cron específicos deste módulo. Convert e público são síncronos no request.

| Operação | Tipo | Trigger | Frequência | Descrição |
| --- | --- | --- | --- | --- |
| — | — | — | — | Sem fila/worker dedicado |

---

## 10. 🚨 Tratamento de Erros

| Situação | HTTP | error | Quando |
| --- | --- | --- | --- |
| Validação Joi / mentor / nome | 400 | detalhes | create/update |
| Já integrado / descartado | 400 | mensagens específicas | convert |
| validateMember no convert | 400 | Dados inválidos | convert |
| Limite plano | 403 | Limite de membros | convert |
| Sem role / igreja | 403 | Permissão / Igreja | rotas |
| Não encontrado | 404 | Integrante/link | get/delete/público |
| Race max_uses | 409 | limite usos | público POST |
| Rate público | 429 | publicPostLimiter | POST público |
| Rollback convert | 500 | falha ao marcar integrado | convert |
| Erro interno | 500 | genérico | catch |

---

## 11. 🔐 Segurança e Autorização

| Controle | Detalhe |
| --- | --- |
| Router | `authMiddleware` + `requireRole('reader')` |
| Mutações / convert | `requireRole('editor')` |
| Público | token capability + rate limit POST |
| Tenant | `church_id` do contexto / do link |
| PII | name, phone, whatsapp, notes — cuidado em logs/export |
| Mentores | não pode apontar member de outra igreja |

---

## 12. 🧪 Testes

| Tipo | Arquivo | Cobertura | O que testa |
| --- | --- | --- | --- |
| Unit | `validators/__tests__/integrationMemberValidator.test.ts` | questionário | Aceita 12 campos opcionais; rejeita enum inválido |
| Unit | `utils/__tests__/omitEcclesiasticalFromMemberPayload.test.ts` | convert | Omit do questionário no payload de membro |
| Unit | `validators/__tests__/memberValidator.test.ts` | BR-MEM-004 | Rejeita campos do questionário no membro |
| Unit | `utils/__tests__/integrationValidations.nameUniqueness.test.ts` | BR-INT-002 | Create duplicata; update com exclude do próprio id; colisão com outro |

**Gaps:**

- [x] Nome duplicado (unit — DEV-127; falta HTTP do PUT)  
- [ ] Mentor fora da congregação prevista  
- [ ] Convert bloqueado integrado/descartado  
- [ ] Convert sem vaga → 403  
- [ ] Rollback se update status falha  
- [ ] Público max_uses race → 409 + delete  
- [ ] PUT status=`integrado` sem member (se permitido)  

---

## 13. 🔗 Dependências

**Consome:**

- [[04_modulos/auth]] — sessão/RBAC  
- [[04_modulos/igreja-config]] — tenant  
- [[04_modulos/membros]] — mentor FK + convert cria Member + quota  
- [[04_modulos/congregacoes]] — expected_congregation  

**Dependem deste:**

- [[04_modulos/relatorios]] — export PDF/listas de integração  
- (indireto) [[04_modulos/membros]] — entrada via convert  

```mermaid
graph LR
  INT[[integracao]]
  INT --> AUTH[[auth]]
  INT --> CFG[[igreja-config]]
  INT --> MEM[[membros]]
  INT --> CON[[congregacoes]]
  REL[[relatorios]] --> INT
```

---

## 14. ⚠️ Pontos de Atenção

1. **Enums ≠ members** — mapear sempre no convert; UI deve usar minúsculos no form de integração.  
2. **Integrantes não consomem quota** — crescimento livre de `em_progresso` até convert.  
3. **PUT `status: integrado` sem convert** — possível inconsistência se produto não restringir.  
4. **Convert** exige formulário Member completo (obrigatórios Joi de membros); incompleto no integrante ≠ pronto.  
5. Soft disable de link ≠ delete; DELETE de integrante é permanente.  
6. Export PDF de **ficha individual preenchida** fica em Relatórios / detalhe; **ficha de pré-cadastro em branco** é ação do hub (`Ficha de pré-cadastro`, BR-REL-013); export de **lista** PDF é UI do hub (`ExportIntegrationModal`).  
7. **Mobile / `Modal`:** evitar `min-h` fixo alto dentro do conteúdo do `Modal` (conflita com flex + `dvh`). Preferir `min-h-0` e body scrollável; Convert usa `MemberForm` (form longo — validar teclado no device).  
8. Links públicos legados sem `default_congregation_id` falham no validate até edição (BR-INT-017).

---

## 15. 📝 Histórico de Mudanças

| Data | Versão | Descrição | Issue |
| --- | --- | --- | --- |
| 2026-12-01 | 1.9 | Link público: `default_congregation_id` obrigatório; form anônimo sem seletor; header sticky (BR-INT-017) | DEV-214 |
| 2026-12-01 | 1.8 | Sticky: rótulo agregado “Todas as igrejas” (antes Dados Gerais) | DEV-211 |
| 2026-12-01 | 1.7 | Sticky de escopo no hub; remove filtro de congregação prevista do corpo | DEV-209 |
| 2026-12-01 | 1.6 | Detalhe: iniciais no header; aside Contatos + CTAs sem identidade duplicada; Tel/WA só em Contatos | DEV-195 |
| 2026-09-21 | 1.5 | Update de integrante sempre exclui o próprio id na unicidade de nome (BR-INT-002); suite unitária | DEV-127 |
| 2026-09-17 | 1.4 | Aside alinhado a Membros (ContactRow); admission type na Ficha; grid ≥1920px | DEV-124 |
| 2026-09-17 | 1.3 | Detalhe em página `/integration/[id]` (aside + abas Ficha/Acompanhamento); remove modal de view | DEV-120 |
| 2026-08-31 | 1.2 | Questionário eclesiástico no Integrante (BR-INT-016); form 3 seções; público inclui questionário | DEV-91 |
| 2026-07-14 | 1.0 | Documentação inicial do módulo integração | — |
| 2026-08-31 | 1.2 | Ação UI **Ficha de pré-cadastro** (export PDF em branco, BR-REL-013) | DEV-92 |
| 2026-07-29 | 1.1 | UX mobile/tablet: hub, Convert, Modal sheet, public integration, export via Modal | DEV-29 |

---

## Confirmação

| Item | Valor |
| --- | --- |
| Módulo documentado | **integracao** ✅ |
| Endpoints | **14** |
| Regras BR-INT | **16** |
| Integrações externas | Supabase PostgreSQL apenas |
| Jobs/cron | Nenhum |
| Testes | Validators + omit helper |
