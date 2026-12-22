---
type: modulo
nome: ensino
status: Ativo
complexidade: Alta
ultima_atualizacao: 2026-10-02
versao: "1.6"
owner: (não identificado no código)
tags: [módulo, ensino, teaching]
depende_de: [auth, igreja-config, congregacoes, membros]
integracoes: [Supabase PostgreSQL]
---

# Módulo — Ensino

> Programas → Turmas → Inscritos → Aulas/Chamada → Estatísticas → Materiais → Certificados (PDF efêmero), com match N/W/D ao rol, fila de possível membro e link público da turma.  
> Regras: [[02_regras-de-negocio/regras-por-modulo/ensino]] · Índice: [[04_modulos/index]] · Schema: [[03_arquitetura/banco-de-dados]].

---

## 1. 📌 Visão Geral

Organiza ciclos formativos da igreja (**EBD**, cursos, estudos, treinamentos): catálogo de **Programas**, **Turmas** por congregação, **matrículas** (membro, convidado ou possível membro), **cronograma de aulas** (avulsas e séries), **chamada** por encontro, **estatísticas de frequência da turma**, **materiais da turma** (links e anotações) e **certificados** em PDF ao encerrar a turma.

Resolve o problema de gerenciar ofertas formativas, inscrição e presença sem planilha — e sem misturar com **Grupos** (estrutura permanente, tipo `Classe`) nem com **Calendário** (agenda global; Ensino tem calendário próprio da turma).

Consome [[04_modulos/membros]] e [[04_modulos/congregacoes]]; **não** cria `members` para convidados (fora da cota).  
Produto: [[01_produto/visao-do-produto]] · Glossário: Programa / Turma / Aluno / Aula · Jornada [[01_produto/jornadas-de-usuario]] J13.

---

## 2. ⚖️ Bounded Context

### ✅ Este módulo É responsável por:

- CRUD de `teaching_programs` e `teaching_classes` no tenant
- Escopo de congregação do programa (uma unidade **ou** todas) e consistência com a turma
- Responsável (1) + professores (0..N) via `teaching_class_teachers`
- Matrículas `teaching_enrollments` (`member` | `guest` | `possible_member`)
- Match servidor N/W/D (`teachingMatchService`) e fila de possível membro
- Políticas de skip/dismiss de fila (`teachingEnrollmentPolicy`)
- Link público da turma (`teaching_public_links`) + GET/POST `/api/public/teaching/:token`
- Cronograma de aulas (`teaching_lessons` / `teaching_lesson_series`) com recorrência materializada e escopos `single` \| `following`
- Chamada por aula (`teaching_lesson_attendance`) com elegibilidade temporal da matrícula
- Estatísticas de frequência de uma turma (sem tabela nova; agrega matrículas, aulas e chamada)
- Materiais da turma (`teaching_materials`: `link` | `note`) — referência rápida da equipe no Painel
- Emissão de certificados PDF multipágina (efêmera; sem storage/histórico) para turma `closed`
- Listagens autenticadas com filtros/paginação (classes, enrollments, lessons, attendance) e seletor de visão por congregação
- Permissões: GET ≥ reader; mutações ≥ editor (export de certificados = editor+)

### ❌ Este módulo NÃO é responsável por:

- CRUD de membros/congregações (só consome FKs)
- Converter convidado → Integrante/Membro (fase futura)
- PDF de chamada, capacidade/lista de espera, LMS, upload de arquivos, materiais por aula, área do aluno, branding global da igreja
- Persistência de template/histórico de certificados ou envio por e-mail / portal do aluno
- Sync turma/aulas → Calendário global; migrar GroupType `Classe` → Ensino
- Login do professor / app do aluno; billing / feature flag por plano

---

## 3. 📁 Estrutura de Arquivos

```
backend/src/
├── routes/
│   └── teaching.ts                 → programs / classes / lessons / attendance / enrollments / materials / certificates / public-link
├── controllers/
│   ├── teachingProgramController.ts
│   ├── teachingClassController.ts
│   ├── teachingLessonController.ts
│   ├── teachingEnrollmentController.ts
│   ├── teachingMaterialController.ts
│   ├── teachingCertificateController.ts
│   ├── teachingStatisticsController.ts
│   └── teachingPublicLinkController.ts
├── middlewares/
│   └── uploadCertificateImages.ts  → multer memória (PNG/JPEG, ≤2 MB, ≤3 arquivos)
├── services/
│   ├── teachingMatchService.ts
│   ├── teachingEnrollmentPolicy.ts
│   ├── teachingLessonRecurrenceService.ts
│   ├── teachingAttendanceEligibility.ts
│   ├── teachingStatisticsService.ts
│   └── teachingCertificateService.ts
├── utils/pdf/
│   └── renderTeachingCertificate.ts
├── validators/
│   └── teachingValidator.ts
└── (público) rotas em router public + rate limit

frontend/src/
├── app/(main)/teaching/
│   ├── page.tsx                    → hub
│   ├── [programId]/page.tsx
│   └── [programId]/[classId]/page.tsx
├── app/public/teaching/[token]/page.tsx
└── components/teaching/            → UI, filtros, detalhe (abas), inscritos, aulas/chamada, materiais, certificados, modais

Testes: match, enrollment policy, validators (incl. materiais/URL), recurrence, attendance eligibility, statistics, certificate service/PDF
Schema: Supabase live + espelho parcial em `backend/bd-structure.sql` (seção Ensino)
RPCs (service_role): create/update/delete lesson series scope, save attendance
```

---

## 4. 🗄️ Entidades e Models

### teaching_programs

Catálogo formativo (ex.: “EBD 2026”).

| Campo | Tipo | Nullable | Default | Descrição |
| --- | --- | --- | --- | --- |
| id | uuid | NOT NULL | gen_random_uuid() | PK |
| church_id | uuid | NOT NULL | — | Tenant CASCADE |
| name | text | NOT NULL | — | 2–100 |
| description | text | NULL | — | Opcional |
| congregation_id | uuid | NULL | — | null = todas; UUID = escopo |
| created_at / updated_at | timestamptz | NOT NULL | now() | Auditoria |

**Relacionamentos:** N turmas (`teaching_classes`, CASCADE).

### teaching_classes (Turma)

Edição com matrícula.

| Campo | Tipo | Nullable | Default | Descrição |
| --- | --- | --- | --- | --- |
| id | uuid | NOT NULL | gen_random_uuid() | PK |
| church_id | uuid | NOT NULL | — | Tenant |
| program_id | uuid | NOT NULL | — | FK programa CASCADE |
| congregation_id | uuid | NOT NULL | — | Onde a aula acontece |
| name | text | NOT NULL | — | 2–100 |
| location / schedule | text | NULL | — | Local / horário (texto livre) |
| status | text | NOT NULL | `draft` | draft\|open\|in_progress\|closed\|archived |
| responsible_id | uuid | NOT NULL | — | Membro responsável RESTRICT |
| start_date | date | NOT NULL | — | Início |
| end_date | date | NULL | — | Fim ≥ start se presente |
| created_at / updated_at | timestamptz | NOT NULL | now() | Auditoria |

### teaching_class_teachers

PK `(class_id, member_id)`; CASCADE com turma. Membros distintos do responsável (validação app).

### teaching_enrollments

| Campo | Tipo | Nullable | Default | Descrição |
| --- | --- | --- | --- | --- |
| id | uuid | NOT NULL | gen_random_uuid() | PK |
| church_id / class_id | uuid | NOT NULL | — | Tenant + turma CASCADE |
| kind | text | NOT NULL | — | member\|guest\|possible_member |
| member_id | uuid | NULL | — | Obrigatório se member; UNIQUE parcial por turma |
| full_name / whatsapp / birth_date | — | NULL* | — | Obrigatórios se guest/possible_member |
| email | text | NULL | — | Fora do match |
| match_meta | jsonb | NULL | — | Sinais/candidatos (não expor no público) |
| attendance_eligible_from | date | NULL* | — | Início inclusivo da elegibilidade à chamada (obrigatório se member/guest) |
| removed_at | timestamptz | NULL | — | Soft-remove; histórico de presença anterior permanece |
| display_name_snapshot | text | NULL | — | Nome congelado para chamada após remoção |
| created_at / updated_at | timestamptz | NOT NULL | now() | Auditoria |

### teaching_lesson_series

Regra de recorrência materializada (`weekly` \| `monthly` \| `interval_days`) com `starts_on` / `ends_on`, weekdays / day_of_month / interval_days conforme o tipo.

### teaching_lessons

Ocorrência de aula (avulsa ou da série). Campos: `lesson_date`, `start_time`, `title`, `description`, `series_id` + `occurrence_key` (ambos null se avulsa; ambos NOT NULL se recorrente). UNIQUE `(class_id, lesson_date, start_time)` e `(series_id, occurrence_key)`.

### teaching_lesson_attendance

Presença por aula × matrícula. `status`: `unregistered` \| `present` \| `absent`. UNIQUE `(lesson_id, enrollment_id)`. `enrollment_id` é `ON DELETE RESTRICT` para o soft-remove preservar histórico; o DELETE de turma/programa limpa essas linhas antes do cascade.

### teaching_public_links

Um link por turma (`UNIQUE class_id`); `token` UNIQUE; `expires_at`, `max_uses`, `current_uses`, `is_active`, `created_by`.

### teaching_materials

Referências gerais da turma (não por aula). Regras: BR-ENS-026/027. `type`: `link` \| `note`. Link exige `url` (http/https) e `content` null; anotação exige `content` e `url` null. Título 2–120. Ordenação padrão: `updated_at DESC`. Cascade ao excluir a turma.

**Soft delete:** matrícula usa `removed_at` (histórico de chamada preservado); aulas/séries usam hard delete via RPC de escopo.  
**Auditoria:** timestamps; mutações sensíveis via `audit_logs` (entidades de aula/série/presença).

---

## 5. 🌐 Interface Pública (API)

Router autenticado: `authMiddleware` + `requireRole('reader')`; mutações `editor+`.

| Método | Rota | Role | Descrição |
| --- | --- | --- | --- |
| GET/POST | `/api/teaching/programs` | reader / editor | Lista (+ `class_count`) / cria |
| GET/PATCH/DELETE | `/api/teaching/programs/:id` | reader / editor | Detalhe / atualiza / remove (cascade; limpa chamada antes) |
| GET/POST | `/api/teaching/classes` | reader / editor | Lista paginada / cria |
| GET | `/api/teaching/classes/:id/statistics` | reader | Frequência da turma (rota registrada antes de `GET /classes/:id`) |
| GET/PATCH/DELETE | `/api/teaching/classes/:id` | reader / editor | Detalhe (+ teachers) / atualiza / remove (limpa chamada antes do cascade) |
| PUT | `/api/teaching/classes/:id/teachers` | editor | Substitui conjunto de professores |
| GET/POST | `/api/teaching/classes/:id/enrollments` | reader / editor | Lista `{ data, queue, pagination }` / cria |
| PATCH | `/api/teaching/enrollments/:id/resolve` | editor | `link_member` \| `keep_guest` |
| DELETE | `/api/teaching/enrollments/:id` | editor | Soft-remove matrícula (`removed_at`) |
| GET | `/api/teaching/classes/:id/lessons` | reader | Lista por intervalo (`from`/`to`, máx. 366 dias) |
| POST | `/api/teaching/classes/:id/lessons` | editor | Cria aula avulsa |
| POST | `/api/teaching/classes/:id/lesson-series/preview` | editor | Prévia de recorrência (datas, conflitos, meses ignorados) |
| POST | `/api/teaching/classes/:id/lesson-series` | editor | Materializa série |
| PATCH | `/api/teaching/lessons/:lessonId` | editor | Edita `scope=single\|following` |
| DELETE | `/api/teaching/lessons/:lessonId` | editor | Exclui com escopo; confirma presença se necessário |
| GET | `/api/teaching/lessons/:lessonId/attendance` | reader | Chamada paginada + resumo |
| PUT | `/api/teaching/lessons/:lessonId/attendance` | editor | Salva mudanças / marcar não registradas presentes |
| GET/POST/PATCH | `/api/teaching/classes/:id/public-link` | reader*/editor | Meta / gerar / ativar-desativar |
| GET/POST | `/api/teaching/classes/:id/materials` | reader / editor | Lista (`updated_at DESC`) / cria link ou anotação |
| PATCH/DELETE | `/api/teaching/materials/:materialId` | editor | Atualiza (sem mudar type) / remove |
| POST | `/api/teaching/classes/:id/certificates/export` | editor | Multipart: logos + cores + `enrollmentIds` → PDF multipágina |

\* GET do link: autenticado reader+ (token não é secreto no Painel; POST público usa o token).

**Export de certificados (multipart):** `churchLogo` (obrigatório, PNG/JPEG ≤2 MB) + até 2 `extraLogos`; `primaryColor` / `secondaryColor` `#RRGGBB`; `enrollmentIds` (JSON/CSV, máx. 50). Turma deve estar `closed`; elegíveis só `member`/`guest` ativos. Sem Storage — buffers só no request. Resposta `application/pdf`.

| Método | Rota | Auth | Descrição |
| --- | --- | --- | --- |
| GET | `/api/public/teaching/:token` | token | Meta turma/igreja (sem PII de match) |
| POST | `/api/public/teaching/:token` | token + rate limit | Inscrição; `{ outcome: confirmed\|submitted }` |

**Busca:** filtros `ilike` sanitizados (`buildIlikeContainsOrFilter`) — evita quebra PostgREST com caracteres especiais.

---

## 6. 🔁 Fluxos principais

1. **CRUD Programa/Turma** — editor+; seletor de congregação no hub filtra visão.
2. **Matrícula Painel** — vincular membro ou criar convidado; remoção lógica preserva presença passada.
3. **Link público** — visitante preenche form único → match → `confirmed` ou `submitted`.
4. **Fila** — editor+ vê candidatos (contato completo + máscara auxiliar), Vincular ou Manter convidado; skip/dismiss se já inscrito.
5. **Aulas** — criar avulsa ou série (prévia obrigatória); editar/excluir `single` \| `following`; calendário/lista mensal na aba Aulas.
6. **Chamada** — estados Não registrada / Presente / Ausente; o estado ativo volta a Não registrada; marcar todos presentes (sobrescrita de ausentes com confirmação); dirty guard na UI; reader com controles desabilitados.
7. **Estatísticas** — aba `?tab=estatisticas`: taxa ignora não registrada; lista da menor frequência à maior; sem cruzar turmas (BR-ENS-028).
8. **Materiais** — aba `?tab=materiais`: CRUD de links e anotações da turma (reader consulta; editor+ mantém); sem upload.
9. **Certificados** — só com turma `closed`; editor+ configura logos/cores (efêmero), seleciona elegíveis (com a frequência da turma) e gera PDF multipágina; reader consulta sem gerar; sem histórico no servidor.
10. **Status** — editor+ troca pelo controle do cabeçalho; confirmação ao encerrar, arquivar ou sair de Encerrada.

```mermaid
flowchart LR
  Visitante -->|POST token| Match
  Match -->|N+W+D único| Member
  Match -->|parcial| Fila
  Match -->|sem N / só N| Guest
  Fila -->|link_member| Member
  Fila -->|keep_guest| Guest
```

---

## 7. 🖥️ Frontend

| Rota | Papel |
| --- | --- |
| `/teaching` | Hub (programas / turmas + seletor congregação) |
| `/teaching/[programId]` | Contexto do programa |
| `/teaching/[programId]/[classId]` | Detalhe da turma: `EntityDetailLayout` — aside (Sobre / Equipe / Link) + abas **Inscritos**, **Aulas**, **Estatísticas**, **Materiais**, **Certificados** (`?tab=`) |
| `/public/teaching/[token]` | Form público brand full-bleed |

Nav: label **Ensino**, ícone `GraduationCap`, entre Calendário e Configurações.  
UI: matrículas e fila ficam na aba **Inscritos** (termo de negócio **Aluno** = matrícula; ver glossário). Inscritos `kind=member` usam `MemberCardCompact` (paridade visual com Ministérios/Congregações); convidados mantêm card próprio. Aba **Aulas** cobre calendário/lista, detalhe e chamada (`?tab=aulas&lessonId=`). Aba **Estatísticas** (`?tab=estatisticas`) mostra a frequência da turma. Aba **Materiais** (`?tab=materiais`). Aba **Certificados** (`?tab=certificados`): emissão PDF após Encerrada, com a frequência de cada elegível. Status da turma no cabeçalho (editor+); a lista do programa mantém badge estático.

---

## 8. 🔐 Segurança e multi-tenant

- Todas as queries autenticadas filtram `church_id`.
- Público: sem `match_meta`, sem lista do rol; mensagens genéricas se link/turma inválidos.
- Rate limit no POST público (padrão dos outros links).
- Escopo de congregação do usuário respeitado nos listadores (padrão Grupos/Relatórios).
- RPCs de série/presença: `SECURITY INVOKER`, execute só `service_role`; gate de congregação/role no controller.

---

## 9. 🧪 Testes

| Suite | Foco |
| --- | --- |
| `teachingMatchService.test.ts` | Normalização nome/WhatsApp; matriz N/W/D |
| `teachingEnrollmentPolicy.test.ts` | Skip fila; dismiss `already_enrolled` |
| `teachingValidator.test.ts` | Status, datas, nomes, aulas/presença, materiais (tipo/URL) |
| `teachingLessonRecurrenceService.test.ts` | Expand weekly/monthly/interval + teto |
| `teachingAttendanceEligibility.test.ts` | Lifecycle + filtro PostgREST same-day |
| `teachingStatisticsService.test.ts` | Taxa (não registrada fora do denominador), removidos, possível membro |
| `teachingCertificateService.test.ts` | Parse IDs, hex, magic bytes PNG/JPEG, rejeição WebP, elegibilidade |
| `renderTeachingCertificate.test.ts` | Stream PDF multipágina |

---

## 10. 📝 Notas para Agentes

- Código EN (`teaching_*`); UI PT (**Ensino / Programa / Turma / Inscritos / Aulas / Chamada / Estatísticas / Materiais / Certificados**).
- Não confundir Turma com GroupType **Classe**.
- Convidado **nunca** vira `members` neste módulo.
- Calendário de Ensino **não** sincroniza com o módulo Calendário global.
- Em edição `single` de série, a **data** da ocorrência não é alterável (`occurrence_key` permanece alinhado).
- Certificados: só PNG/JPEG (PDFKit); template efêmero; sem tabela/histórico; limite 50 páginas/request.
- Documentar mudanças permanentes em `BR-ENS-*` + este arquivo + glossário/jornadas.
- Dump: seção Ensino em `backend/bd-structure.sql`; fonte de verdade = Supabase live.
