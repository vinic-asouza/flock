---
type: glossario
ultima_atualizacao: 2026-11-02
versao: "1.15"
tags: [produto, domínio, vocabulário, referência]
total_termos: 87
---

# Glossário do Domínio — Flock

> Caminho canônico: `docs/01_produto/glossario.md`.

---

## 📖 Como Usar Este Glossário

Sempre use os termos definidos aqui ao se referir a conceitos do produto. Em caso de ambiguidade, **o glossário é a fonte da verdade**.

- Preserve identificadores de código em inglês (`Member`, `church_id`) e use o **termo de UI em português** quando falar com usuários ou escrever copy.
- Consulte [[01_produto/personas-e-usuarios]] para detalhe de papéis e [[01_produto/jornadas-de-usuario]] para fluxos.
- Não confunda entidade pastoral (**Membro**) com conta de login (**Usuário**).
- Não confunda **Admin OPS** (operação da plataforma) com o **Painel** (app da Igreja) nem com o papel `admin` da igreja.

---

## 🔤 Termos por Categoria

### Entidades Principais

**Igreja** *(código: `Church`, tabela `churches`)*  
> Organização religiosa cliente do Flock — o **tenant** multi-tenant. Tudo o que acontece no app autenticado pertence a uma igreja.  
- **Atributos-chave:** `name`, `denomination`, `cnpj`, `plan_type`, `subscription_status`, endereço  
- **Relacionamentos:** tem N usuários (`church_users`), membros, congregações, ministérios (`groups`), etc.; `user_id` aponta o owner legado  
- **Usado em:** todo o produto autenticado; isolamento por `church_id` / `X-Church-Id`  
- **UI:** nome da igreja no Header / switcher

**Congregação** *(código: `Congregation`, `congregations`)*  
> Unidade local dentro da igreja (ex.: campus, ponto, filial). Não é o tenant.  
- **Atributos-chave:** `name` (nome completo), `abbreviation` (nome popular curto, opcional), endereço, `leader`, `phone`, `is_primary`  
- **Relacionamentos:** pertence a 1 igreja; membros e eventos referenciam-na  
- **Usado em:** Membros, Integração, Ministérios, Ensino, Calendário, Relatórios
- **UI:** “Congregações”; em selects/chips/filtros a UI exibe o **nome** e, se houver sigla, `nome (sigla)` — nunca só a abreviação
- **Nota:** cada igreja tem exatamente uma **congregação principal** (`is_primary = true`), criada no registro com o nome da igreja (sem abreviação). Não existe mais o conceito implícito “Sede” (`congregation_id` null / sentinel `sede`).

**Congregação principal** *(código: `is_primary` em `congregations`)*  
> Unidade default da igreja. Criada automaticamente no onboarding; não pode ser excluída; membros novos usam-na como default no formulário.  
- **UI:** badge “Principal” na listagem de congregações  
- **Usado em:** onboarding, defaults de formulário, migração de dados legados

**Membro** *(código: `Member`, `members`)*  
> Pessoa no **rol oficial** da igreja. **Não** possui login no Flock por ser membro.  
- **Atributos-chave:** `name`, `birth`, `gender`, `situation`, `active` (derivado), `congregation_id`, recebimento (`admission`, `admission_date`, `baptism_date`)  
- **Relacionamentos:** igreja; opcional congregação; N grupos (`member_groups`); pode ser mentor de integrantes; pode ser responsável/professor/aluno em Ensino  
- **Usado em:** Membros, Relatórios, Ministérios, Ensino, Calendário, limite de plano  
- **UI:** “Membros” · Situação do membro + soft via situações não-Ativo · ficha: bloco **Vínculo na igreja** (não é o questionário pastoral)

**Integrante** *(código: `IntegrationMember`, `integration_members`)*  
> Pré-membro em processo de **Integração** antes de entrar no rol oficial.  
- **Atributos-chave:** `name`, `status`, `mentor_id`, `expected_congregation_id`, `expected_admission_type`, questionário eclesiástico (12 campos opcionais)  
- **Relacionamentos:** igreja; mentor = um `Member`; conversão gera `Member` **sem** copiar o questionário  
- **Usado em:** módulo Integração + links públicos de integração  
- **UI:** “Integrante” / “Integração” · código: `IntegrationMember`

**Ficha de pré-cadastro**  
> PDF A4 em branco para captação presencial de **integrante** (pessoais + eclesiásticas, inclusive questionário). Título visível fixo no documento. Distinta da **Ficha de Cadastro de Membro** (rol) e da ficha preenchida do integrante.  
- **Usado em:** Integração (hub `/integration`) + Relatórios (export)  
- **UI:** “Ficha de pré-cadastro” (desktop) / “Ficha” (mobile)
**Questionário eclesiástico** *(código: campos em `integration_members`)*  
> Bloco pastoral de origem, batismo, frequência e motivo de ingresso. Vive **só** no Integrante (Painel e autointegração pública). Não faz parte do cadastro de Membro nem do convert.  
- **Atributos-chave:** `years_evangelical`, `evangelical_family`, `is_baptized`, `baptism_type`, `baptism_other_church_name`, `previous_religion`, `previous_church_active`, `reason_joining`, `time_attending`, `sunday_attendance`, `weekly_activities`, `weekly_activities_which`  
- **Usado em:** Integração (form, ficha, PDF do integrante)  
- **UI:** seção “Informações eclesiásticas” do integrante · **não** confundir com **Vínculo na igreja** na ficha do membro

**Ministério** *(código: `Group`, tabela `groups`; UI `/ministries`)*  
> Área de serviço da igreja para organizar membros. **Não** é célula, classe ou equipe.  
- **Atributos-chave:** `name`, `responsible_id`, `status`, `congregation_id`  
- **Relacionamentos:** igreja; congregação (obrigatória na API); membros via `member_groups` (sem cargo/função no vínculo)  
- **Usado em:** Ministérios, Membros, Relatórios, Calendário (`group_id`)  
- **Nota:** API e tabelas permanecem `groups` / `Group` / `member_groups`. Coluna `type` / enum `GroupType` **removidos** (DEV-115). Substitui “cargos” e o hub legado “Grupos”. **Não** confundir com **Turma** do módulo Ensino.

**Ensino** *(módulo; código: `teaching_*`)*
> Módulo do Painel para ciclos formativos (EBD, cursos, estudos). Menu **Ensino** → `/teaching`.
- **Usado em:** Programas, Turmas, matrículas, aulas, chamada, materiais, certificados, link público
- **UI:** “Ensino”

**Programa** *(código: `TeachingProgram`, `teaching_programs`)*  
> Catálogo formativo (ex.: “EBD 2026”) — nome livre + descrição opcional; escopo de **uma congregação** ou **todas**.  
- **Relacionamentos:** igreja; N turmas  
- **Usado em:** Ensino  
- **UI:** “Programa”

**Turma** *(código: `TeachingClass`, `teaching_classes`)*  
> Edição/ciclo letivo que recebe matrícula (local, horário, datas, responsável, professores, status). Sempre pertence a um Programa e tem congregação.  
- **Status:** `draft` / `open` / `in_progress` / `closed` / `archived` (UI: Rascunho, Aberta, Em andamento, Encerrada, Arquivada)  
- **Usado em:** Ensino  
- **UI:** “Turma” · **não** confundir com **Ministério** nem com **Evento**

**Evento** *(código: `ChurchEvent` / tabela `events`)*  
> Encontro especial da igreja (congresso, conferência, acampamento, etc.) — **não** a programação semanal. Unidade plana com datas, local, status, capacidade opcional, responsável + organizadores e ministério responsável opcional.  
- **Status:** `draft` / `open` / `in_progress` / `closed` / `archived` (UI: Rascunho, Aberto, Em andamento, Encerrado, Arquivado)  
- **Usado em:** Eventos (`/events`)  
- **UI:** “Evento” · **não** confundir com itens do Calendário legado nem com **Turma**

**Inscrito (Eventos)** *(código: `EventRegistration`, `event_registrations`)*  
> Participação no evento — **Membro** vinculado, **Convidado** ou **Possível membro**. Não é usuário de login. Hard delete libera vaga.  
- **Kinds:** `member` | `guest` | `possible_member`  
- **Usado em:** Eventos  
- **UI:** aba **Inscritos** no detalhe do evento

**Vagas / Capacidade** *(código: `events.capacity`)*  
> Limite opcional de inscritos no evento. `null` = ilimitado. Sem lista de espera; ao esgotar, Painel e link público bloqueiam novas inscrições.  
- **Usado em:** Eventos  
- **UI:** “Vagas” / contador ocupadas ÷ capacidade

**Organizador (Eventos)** *(código: `event_organizers`)*  
> Membro adicional da equipe do evento (0..N), distinto do **Responsável**.  
- **Usado em:** Eventos  
- **UI:** “Organizadores”

**Aluno** *(matrícula; código: `TeachingEnrollment`, `teaching_enrollments`)*  
> Matrícula na turma — **Membro** vinculado, **Convidado** ou **Possível membro**. Não é usuário de login. Soft-remove (`removed_at`) preserva histórico de chamada.
- **Kinds:** `member` | `guest` | `possible_member`  
- **Usado em:** Ensino  
- **UI:** aba **Inscritos** no detalhe da turma; badges Membro / Convidado / Possível membro

**Aula** *(código: `TeachingLesson`, `teaching_lessons`)*  
> Encontro da turma (data, horário, título, descrição opcional). Avulsa ou ocorrência de série recorrente (`teaching_lesson_series`). Não sincroniza com o Calendário global.
- **Usado em:** Ensino (aba **Aulas**)  
- **UI:** “Aula” / “Nova aula”

**Chamada** *(código: `TeachingLessonAttendance`, `teaching_lesson_attendance`)*  
> Presença por aula × matrícula. Estados: **Não registrada**, **Presente**, **Ausente**. O estado ativo volta a Não registrada.
- **Usado em:** Ensino (detalhe da aula)  
- **UI:** “Chamada”

**Frequência (Ensino)** *(código: `GET …/classes/:id/statistics`; sem tabela)*  
> Taxa de presença da turma: presentes sobre presentes + ausentes. Não registrada fica de fora da conta e aparece à parte. Sem presença marcada, a taxa não existe.
- **Usado em:** Ensino — aba **Estatísticas** (`?tab=estatisticas`); coluna na lista de elegíveis do certificado  
- **UI:** “Estatísticas” / “Frequência”

**Certificado (Ensino)** *(código: export PDF; sem tabela)*  
> Documento PDF multipágina emitido na aba **Certificados** após a turma **Encerrada**. Template efêmero (logos PNG/JPEG + cores no request); campos mínimos: aluno, Turma, Programa, Igreja, data. A lista de elegíveis mostra a frequência da turma. Sem histórico/storage no produto.
- **Elegíveis:** matrículas Membro e Convidado (não Possível membro)  
- **Usado em:** Ensino (`?tab=certificados`)  
- **UI:** “Certificados” / “Gerar certificados”

**Possível membro** *(código: `kind = possible_member`)*  
> Badge/fila: inscrição com match parcial ao rol; confirmação de vínculo só no Painel (editor+). No Ensino, não aparece na chamada até resolução.
- **Usado em:** Ensino (fila no detalhe da turma); Eventos (fila no detalhe do evento)  
- **UI:** “Possível membro”

**Responsável (turma)** *(código: `teaching_classes.responsible_id`)*  
> Um membro obrigatório responsável pela turma.  
- **UI:** “Responsável”

**Professor (turma)** *(código: `teaching_class_teachers`)*  
> Membro adicional (0..N), distinto do responsável. Sem login próprio de professor.  
- **UI:** “Professores”

**Material (turma)** *(código: `TeachingMaterial`, `teaching_materials`)*  
> Referência geral da turma para a equipe: **Link** (título + URL http/https) ou **Anotação** (título + texto). Não é arquivo nem material de uma aula específica.  
- **Usado em:** Ensino — aba **Materiais** (`?tab=materiais`)  
- **UI:** “Materiais” · badges Link / Anotação

**Usuário da igreja** *(código: vínculo `ChurchUser` / `church_users`)*  
> Conta Auth (`auth.users`) com papel na igreja. É quem **faz login**.  
- **Atributos-chave:** `role`, `status`, `user_id`, `church_id`  
- **Relacionamentos:** 1 usuário ↔ preferencialmente 1 igreja (`user_id` UNIQUE)  
- **Usado em:** Auth, Configurações → Usuários  
- **UI:** “Usuários” · papéis: Dono, Administrador, Editor, Leitor

**Conta** *(código: dados de `auth.users` via `/api/account`)*  
> Identidade de login (e-mail, telefone, senha). Independente do cadastro de membro.  
- **Usado em:** Configurações → Conta; registro; recuperação de senha

**Plano** *(código: `plan_type`, `PLAN_CONFIG`)*  
> Faixa comercial que define o **limite de membros** e preço da assinatura.  
- **Valores:** `100` (grátis), `200`, `500`, `800`, `custom`  
- **Usado em:** Billing, limites, landing pricing  
- **UI landing:** Grátis (`100`) · Essencial (`200`) · Crescimento (`500`) · Completo (`800`) — `PLAN_DISPLAY_NAMES` em `landing/src/utils/planFunnel.ts`  
- **UI Painel:** “Plano 100/200/…” (Configurações → Plano; inalterado nesta Issue) 

**Assinatura** *(código: campos Stripe em `churches` + `pending_subscriptions`)*  
> Contrato de cobrança da igreja junto ao Stripe (status, datas, customer/subscription IDs).
- **Usado em:** checkout, portal, webhooks, jobs de expiração/downgrade

**Item de calendário** *(código: `CalendarItem`, `calendar_items`)*  
> Compromisso da igreja: programação, evento, encontro ou reunião (com ou sem recorrência).  
- **Atributos-chave:** `title`, `type`, `start_date`, `status`, recorrência, local, vínculos  
- **UI:** “Calendário”

**Participante** *(código: `CalendarParticipant`)*  
> Quem participa de um item — **membro** cadastrado ou **convidado** (`guest_*`) sem ser membro.  
- **Usado em:** Calendário

**Link de registro / autocadastro** *(código: `PublicRegistrationLink`)*  
> URL tokenizada para o público criar um **Membro** sem login.  
- **UI:** links de autocadastro (modais em Membros)

**Link de integração / autointegração** *(código: `PublicIntegrationLink`)*  
> URL tokenizada para o público criar um **Integrante** sem login.  
- **UI:** links de integração

**Mentor** *(código: `mentor_id` → `Member`)*  
> Membro responsável por acompanhar um Integrante no processo de integração.

**Lista de espera** *(código: `waitlist`)*  
> Lead captado na landing antes/fora do funil completo de registro. Captação pública: `POST /api/waitlist`. Operação no Admin OPS `/waitlist`: `GET /api/ops/waitlist` + `PATCH` de situação (`pending` / `converted` / `discarded`). **Não** há GET na rota pública. Excluir **não** apaga a linha nem libera o e-mail (BR-ACQ-003).

**Histórico de atividades** *(código: `audit_logs`)*  
> Trilha de atividades do tenant (create/update/delete/convert/import/export/deactivate…) sobre entidades da igreja, apresentada em linguagem natural para administradores.  
- **UI:** Configurações → Histórico (admin/owner)  
- **Nota:** a API (`GET /api/account/logs`) e a tabela continuam `audit_logs`; a UI evita jargão técnico (UUID, JSON, IP). Logs técnicos / visão cross-tenant do time Flock ficam no **Admin OPS** (fora do Painel da igreja).

**Admin OPS** *(código: pacote `admin-ops/`)*  
> Centro operacional interno do SaaS. Superfície própria (local `:3002`), usada pelo **Operador da plataforma**. **Não** é o Painel da Igreja. Auth: `/api/ops` + allowlist + login/shell. Console read-only: overview, lista e ficha de Igrejas. **Lista de espera** (`/waitlist`): leads da landing, com marcar convertido/excluído. Tela **Saúde** (`/health`): status de API, Stripe e jobs de billing. Sem documentação Mintlify (ferramenta interna).

**Operador da plataforma**  
> Staff do Flock (não é `owner`/`admin` da igreja). Persona do Admin OPS. Conta de plataforma, **sem** membership de igreja; e-mail na env `PLATFORM_ADMIN_EMAILS`.

**Cliente comercialmente ativo** *(código: `commercially_active`)*  
> Igreja com `subscription_status` Stripe `active` ou `trialing`. Demais valores (incl. `null`) = inativo comercialmente. **Não** confundir com Membro `active`.

**Assinatura pendente** *(código: `pending_subscriptions`)*  
> Intenção de plano criada no onboarding ainda não plenamente vinculada à igreja ativa.

---

### Status e Estados

#### Integração (`integration_status_enum`)

- **`em_progresso`** — integrante ainda em acompanhamento  
- **`integrado`** — processo concluído (tipicamente após conversão)  
- **`descartado`** — não seguirá para o rol de membros  

#### Usuário da igreja (`church_user_status`)

- **`active`** — pode acessar a igreja  
- **`invited`** — status previsto no schema; fluxo atual costuma criar já `active` _(inferido)_  
- **`disabled`** — vínculo desativado  

#### Membro — Situação (`members.situation`)

Situação pastoral/administrativa no rol (DEV-179). Valores canônicos no banco (lowercase); rótulos na UI em português.

| Valor | Rótulo | `active` derivado |
| --- | --- | --- |
| `ativo` | Ativo | `true` (conta na cota do plano) |
| `inativo` | Inativo | `false` |
| `transferido` | Transferido | `false` |
| `desligado` | Desligado | `false` |
| `falecido` | Falecido | `false` |

- **`situation_changed_at`** — data/hora da última mudança de situação  
- **`active`** — booleano **derivado** de `situation === 'ativo'`; permanece a base de BR-MEM-012 / BR-POL-003  
- Alteração: `PATCH /api/members/:id/status` com `{ situation }` (compat `{ active }` → Ativo/Inativo)  
- Não confundir com **cliente comercialmente ativo** (Stripe) nem com `church_user_status`

#### Calendário (`CalendarStatus`)

- **`active`** — evento vigente  
- **`cancelled`** — cancelado  
- **`postponed`** — adiado  

#### Assinatura (`subscription_status` — alinhado ao Stripe)

- **`active`** — paga/operante  
- **`trialing`** — em trial  
- **`past_due`** — inadimplência / grace — **bloqueia novas inclusões de membros**  
- **`canceled`** — cancelada (pode haver `subscription_end_date`)  
- **`unpaid` / `incomplete` / `incomplete_expired` / `paused`** — estados Stripe de cobrança interrompida ou incompleta  

#### Ministério

- **`status: true/false`** — ministério ativo/inativo (boolean, não enum nomeado)

---

### Tipos e Categorias de Domínio

#### Tipo de grupo (`GroupType`) — **obsoleto** (DEV-115)

~~Ministério · Departamento · Equipe · Time · Comissão · Célula · …~~ — enum e coluna `groups.type` removidos. A entidade de produto é só **Ministério**.

#### Tipo de item de calendário (`CalendarItemType`)

Programação · Evento · Encontro · Reunião

#### Recorrência (`RecurrencePattern`)

- **`weekly`** / **`monthly`** — (schema também admite `custom`)  
- UI tipicamente em linguagem de periodicidade semanal/mensal

#### Tipo de admissão esperada (integração) / recebimento (membro)

- Código integração: `batismo` | `transferencia` | `profissao de fe` | `outro`  
- UI membro: **“Tipo de Recebimento”** / **“Data de Recebimento”** (`admission`, `admission_date`)  
- Labels de membro (lista unificada): Batismo, Transferência, Reconciliação, Profissão de fé, Outro — valores legados (ex.: Batismo Infantil, Apresentação (sem batismo)) podem existir no banco e ainda são editáveis

#### Gênero / estado civil

- Membro (UI/TS): `Masculino` | `Feminino` (| `Outro` no SQL)  
- Integração (enum SQL): `masculino` | `feminino` _(casing diferente — atenção em conversões)_  
- Estado civil: Solteiro/Casado/… · União Estável (membro TS); enums SQL em minúsculas sem acento em partes

---

### Ações e Operações

| Ação (negócio) | Código / onde | Significado |
| --- | --- | --- |
| **Converter** | `POST …/integration/:id/convert` | Transformar Integrante em Membro |
| **Importar membros** | CSV validate → import | Carga em lote com validação prévia |
| **Autocadastrar** | link `PublicRegistrationLink` | Visitante vira Membro |
| **Autointegrar** | link `PublicIntegrationLink` | Visitante vira Integrante |
| **Inscrever (Ensino)** | link `teaching_public_links` | Visitante gera matrícula na turma (membro/convidado/fila) |
| **Alterar situação do membro** | `PATCH …/status` | Define `situation` (+ `active` derivado) sem full update |
| **Excluir membro** | soft delete | Remove do uso ativo sem apagar histórico de negócio de imediato |
| **Convidar usuário** | `church_users` + e-mail | Dá login + role na igreja |
| **Checkout** | Stripe Checkout Session | Pagamento/ativação de plano pago |
| **Portal** | Stripe Customer Portal | Cliente gerencia cartão/cancelamento |
| **Downgrade** | job `downgrade_expired_subscriptions` | Ajusta igreja para plano free/limites após expiração |
| **Sincronizar assinatura** | sync Stripe ↔ DB | Alinha status local ao Stripe |

**Jobs de negócio (cron):** `cleanup_pending_subscriptions`, `downgrade_expired_subscriptions`, `validate_subscription_integrity`, `check_subscription_expiration`, `cleanup_webhook_events`.

---

### Papéis e Permissões

Hierarquia: `owner` > `admin` > `editor` > `reader`.

| Código | UI | Resumo |
| --- | --- | --- |
| `owner` | Dono | Tenant + billing + equipe; papel não reatribuível pelas rotas de usuários |
| `admin` | Administrador | Equipe, igreja, billing, logs |
| `editor` | Editor | Escrita operacional (membros, integração, estrutura, agenda) |
| `reader` | Leitor | Somente leitura / relatórios |

Detalhes: [[01_produto/personas-e-usuarios]].

---

### Configurações e Limites

| Constante / conceito | Valor | Significado |
| --- | --- | --- |
| Plano `100` | 0 / 100 membros | Plano gratuito — landing: **Grátis** |
| Plano `200` | R$ 29,99 / 200 | Pago pequeno — landing: **Essencial** |
| Plano `500` | R$ 59,99 / 500 | Pago médio — landing: **Crescimento** (selo “Mais escolhido”) |
| Plano `800` | R$ 89,99 / 800 | Pago grande — landing: **Completo** |
| `custom` / `personalizado` | — | Plano sob medida (schema/waitlist); form da landing: **Personalizado** |
| Limite de membros | = `plan.members` | Quota que trava criações ao estourar |
| Avisos de limite | ~80% / 90% / 100% | E-mails de proximidade do teto |
| `past_due` | grace | Mantém plano mas bloqueia **novos** membros |
| `ENABLE_CRON_JOBS` | true/false | Liga jobs de assinatura/limpeza |

---

## 🔄 Termos Técnicos com Significado de Negócio

| Termo técnico | Significado no produto |
| --- | --- |
| Tenant / multi-tenant | Uma **Igreja**; dados isolados por `church_id` |
| Membership | Vínculo usuário↔igreja + role (`church_users` + owner legado) |
| Soft delete (membro) | Membro deixa de estar ativo/uso corrente; não é “apagar igreja” |
| Webhook (Stripe) | Evento de pagamento/assinatura que atualiza a Igreja |
| Service role (Supabase) | Acesso backend que bypassa RLS — segurança de tenant é na aplicação |
| Plan type `100`…`800` | Identificador do plano (= teto de membros no nome) |
| Guest (calendário) | Participante externo sem cadastro de Membro |
| Guest / Convidado (Ensino) | Matrícula `kind=guest` — fora do rol e da cota |
| Match N/W/D | Nome / WhatsApp (4 dígitos) / nascimento — vínculo automático só N+W+D único |
| Painel | Home `/` do app da igreja — dashboard de relatórios (não é o Admin OPS) |
| Admin OPS | App interno `admin-ops/` — operação da plataforma, não da igreja |
| Integração (módulo) | Funil de pré-membros — **não** é integração de API/sistema |
| CNPJ | Identificador da igreja no Brasil (cadastro/tenant) |

---

## ❌ Termos a Evitar (Ambiguidades)

| Evitar | Usar em vez disso | Motivo |
| --- | --- | --- |
| Chamar Membro de “usuário” | **Membro** vs **Usuário (da igreja)** | Membro não faz login; Usuário sim |
| “Informações Eclesiásticas” na ficha do membro | **Vínculo na igreja** (recebimento/congregação/ministérios) ou **Questionário eclesiástico** (Integrante) | O questionário pastoral não vive no rol |
| “Igreja” para filial local | **Congregação** | Igreja = tenant; Congregação = unidade interna |
| “Integração” no sentido técnico (API) | Nomear o sistema externo (Stripe, …) | “Integração” no Flock = módulo de pré-membros |
| “Cargo” como módulo atual | **Ministério** | Cargos CRUD legado; modelo vigente é Ministérios (código `groups`) |
| “Grupo” na UI / copy de produto | **Ministério** | Hub `/ministries`; API ainda `/api/groups` |
| “Customer” sem contexto | **Igreja** (cliente SaaS) ou customer Stripe | Evitar misturar billing Stripe com linguagem pastoral |
| “Role” sem qualificar | **Papel (`ChurchUserRole`)** | “Role” no código = permissão; não cargo eclesial nem função no ministério |
| “Admin” sem contexto | **Admin da igreja** (`ChurchUserRole`) ou **Admin OPS** | Papel do tenant ≠ operação da plataforma |
| “Ativo” sem contexto | **Membro ativo** ou **cliente comercialmente ativo** | `members.active` ≠ `subscription_status` Stripe |
| “Member” na UI em inglês | **Membro** | UI é em português |
| “Workspace/Team” | **Igreja** / **Usuários da igreja** | Vocabulário do produto não usa workspace |
| “Classe”/célula como turma de EBD | **Turma** (Ensino) | Ministério ≠ turma formativa; Turma = ciclo letivo |
| Chamar aluno de “usuário” ou “membro” sem vínculo | **Aluno** / badge **Convidado** ou **Possível membro** | Só `kind=member` é vínculo ao rol |

---

## 🔤 Índice Alfabético

- **A:** Admin OPS, Aluno (matrícula Ensino), Aula (Ensino), Assinatura, Assinatura pendente, Autocadastro, Autointegração, Auditoria (log), Admin/Administrador  
- **B:** Batismo (tipo de admissão), Billing (ver Assinatura)  
- **C:** Calendário (item), Certificado (Ensino), Chamada (Ensino), Checkout, Cliente comercialmente ativo, Congregação, Conta, Converter, CNPJ  
- **D:** Dono (`owner`), Downgrade, Descartado (`descartado`)  
- **E:** Editor, Em progresso (`em_progresso`), Ensino, Evento (tipo calendário), Encontro  
- **F:** Ficha de pré-cadastro, Frequência (Ensino)  
- **G:** Guest/Convidado (calendário), Guest/Convidado (Ensino); Grupo (termo de código/`groups` — preferir **Ministério** na UI)  
- **I:** Igreja, Integrante, Integração (módulo), Integrado (`integrado`), Importar membros, Inscritos (UI Ensino)  
- **L:** Leitor (`reader`), Limite de membros, Lista de espera, Link de registro, Link de integração, Link público de turma  
- **M:** Membro, Mentor, Membership, Match N/W/D, Material (turma Ensino), Ministério  
- **O:** Operador da plataforma, Owner (`dono`)  
- **P:** Painel, Plano (`100`/`200`/`500`/`800`/`custom`), Participante, Portal (Stripe), Past due, Possível membro, Professor (turma), Programa (Ensino), Programação  
- **Q:** Questionário eclesiástico  
- **R:** Recebimento (tipo/data), Reader, Recorrência, Responsável (turma), Reunião  
- **S:** Soft delete, Subscription status, Sincronizar assinatura  
- **T:** Tenant, Trialing, Turma (Ensino)  
- **U:** Usuário da igreja, União Estável  
- **W:** Waitlist, Webhook (Stripe)

---

## Contagem e arquivos analisados

**Total de termos documentados:** 87 _(frontmatter `total_termos`)_.

**Arquivos analisados:**

- `backend/src/types/index.ts`
- `frontend/src/types/index.ts`, `calendar.ts`, `integration.ts`, `congregation.ts`, `reports.ts`, `role.ts`
- `backend/bd-structure.sql`
- `backend/src/config/plans.ts`, `utils/planLimits.ts`
- `backend/src/app.ts` (jobs)
- `backend/src/controllers/churchUserController.ts` (labels de roles)
- `frontend/src/components/main/Sidebar.tsx`, `SidebarBrand.tsx`, `SidebarAccount.tsx`, `MobileShellBar.tsx`, `MainNavLinks.tsx`, `MobileNavDrawer.tsx`, `AppAlertStrip.tsx`, `navItems.ts`
- `frontend/src/components/settings/ChurchUsersManagement.tsx`
- `frontend/src/components/integration/*`, `members/ExportMembersModal.tsx`, `public/PublicMemberForm.tsx`
- `docs/01_produto/visao-do-produto.md`, `personas-e-usuarios.md`, `jornadas-de-usuario.md`
- `README.md`
