---
type: regras-modulo
modulo: integracao
ultima_atualizacao: 2026-12-01
versao: "1.4"
total_regras: 17
tags: [regras, modulo:integracao]
ver_tambem:
  - "[[02_regras-de-negocio/regras-gerais]]"
  - "[[04_modulos/integracao/overview]]"
  - ""[[02_regras-de-negocio/regras-por-modulo/membros]]""
---

# Regras de Negócio — Integração de Novos Membros

## Responsabilidade do Módulo
Qualificar pré-membros até conversão ao rol ou descarte.

## Índice de Regras
| ID | Nome | Tipo | Status |
| --- | --- | --- | --- |
| BR-INT-001 | Status inicial em_progresso | Fato | Ativo |
| BR-INT-002 | Nome único | Restrição | Ativo |
| BR-INT-003 | Campos validados | Restrição | Ativo |
| BR-INT-004 | Público sem mentor | Fato | Ativo |
| BR-INT-005 | Mentor deve ser membro | Restrição | Ativo |
| BR-INT-006 | Mentor alinhado à congregação | Restrição | Ativo |
| BR-INT-007 | Congregação prevista válida | Restrição | Ativo |
| BR-INT-008 | Escrita editor+ | Restrição | Ativo |
| BR-INT-009 | Convert só elegível | Restrição | Ativo |
| BR-INT-010 | Convert respeita limite | Restrição | Ativo |
| BR-INT-011 | Convert atômico | Gatilho | Ativo |
| BR-INT-012 | Convert valida Member | Restrição | Ativo |
| BR-INT-013 | Descartar vs Excluir | Gatilho | Ativo |
| BR-INT-014 | Link público válido | Restrição | Ativo |
| BR-INT-015 | Race max_uses | Gatilho | Ativo |
| BR-INT-016 | Questionário só no Integrante | Fato | Ativo |
| BR-INT-017 | Congregação do link público de integração | Restrição | Ativo |

---

## Regras por Categoria

### 📥 Regras de Criação / Cadastro

### BR-INT-001: Status inicial em_progresso
- **Declaração:** Integrante criado autenticado defaulta status em_progresso.
- **Tipo:** Fato
- **Gatilho:** POST integration
- **Comportamento esperado:** Registro criado
- **Comportamento em violação:** —
- **Implementado em:** `integrationController.ts`
- **Testado em:** N/A — sem suite dedicada
- **Depende de:** —

### BR-INT-002: Nome único
- **Declaração:** Nome completo único na igreja (case-insensitive). No **update**, a checagem exclui o próprio `id` do integrante (evita falso positivo quando o payload reenvia o mesmo nome).
- **Tipo:** Restrição
- **Gatilho:** Create/update
- **Comportamento esperado:** OK
- **Comportamento em violação:** 400 Nome já cadastrado
- **Implementado em:** `integrationValidations.ts` (`validateIntegrationMemberNameUniqueness` / `validateIntegrationMemberData`); update em `integrationController.ts` passa sempre o `id` como exclude
- **Testado em:** `utils/__tests__/integrationValidations.nameUniqueness.test.ts`
- **Depende de:** —

### BR-INT-003: Campos validados
- **Declaração:** Nome obrigatório; nascimento não futuro; enums de gênero/estado civil/status válidos; fones se informados; `notes` ≤1000 caracteres. Questionário eclesiástico (12 campos) é opcional: `years_evangelical`, `evangelical_family`, `is_baptized`, `baptism_type` (7 valores: catolica / adulto_nesta_igreja / adulto_outra_igreja / crianca_nesta_igreja / crianca_outra_igreja / novo_convertido / sem_religiao), `baptism_other_church_name`, `previous_religion`, `previous_church_active`, `reason_joining`, `time_attending`, `sunday_attendance` (todos_os_domingos / regularmente / as_vezes / nao — UI expõe 3 opções), `weekly_activities`, `weekly_activities_which`. String vazia é normalizada para omitido.
- **Tipo:** Restrição
- **Gatilho:** Create/update autenticado e POST público
- **Comportamento esperado:** OK
- **Comportamento em violação:** 400
- **Implementado em:** `integrationMemberValidator.ts`
- **Testado em:** `validators/__tests__/integrationMemberValidator.test.ts`
- **Depende de:** [[BR-INT-016]]

### BR-INT-004: Público sem mentor
- **Declaração:** Cadastro público cria `em_progresso` sem mentor, `expected_admission_type` nem notes (forçados nulos). Persiste o questionário eclesiástico. A congregação prevista vem do link (`default_congregation_id` → `expected_congregation_id`), não do visitante (BR-INT-017).
- **Tipo:** Fato
- **Gatilho:** POST public integration
- **Comportamento esperado:** Integrante em_progresso; questionário opcional; `expected_congregation_id` = congregação do link
- **Comportamento em violação:** —
- **Implementado em:** `publicIntegrationController.ts`
- **Testado em:** N/A — sem suite dedicada
- **Depende de:** [[BR-INT-016]], [[BR-INT-017]]

### 📝 Regras de Atualização / Edição

### BR-INT-005: Mentor deve ser membro
- **Declaração:** Mentor, se informado, deve ser membro da mesma igreja.
- **Tipo:** Restrição
- **Gatilho:** Create/update
- **Comportamento esperado:** OK
- **Comportamento em violação:** 400 Mentor inválido
- **Implementado em:** `integrationValidations.ts`
- **Testado em:** N/A — sem suite dedicada
- **Depende de:** —

### BR-INT-006: Mentor alinhado à congregação
- **Declaração:** Com `expected_congregation_id` definido, o mentor deve pertencer a essa congregação. Sem congregação prevista (null = ainda não definida), o mentor pode ser de qualquer congregação da igreja.
- **Tipo:** Restrição
- **Gatilho:** Create/update
- **Comportamento esperado:** OK
- **Comportamento em violação:** 400
- **Implementado em:** `integrationValidations.ts`
- **Testado em:** N/A — sem suite dedicada
- **Depende de:** —

### BR-INT-007: Congregação prevista válida
- **Declaração:** expected_congregation_id pertence à mesma igreja.
- **Tipo:** Restrição
- **Gatilho:** Create/update
- **Comportamento esperado:** OK
- **Comportamento em violação:** 400
- **Implementado em:** `integrationValidations.ts`
- **Testado em:** N/A — sem suite dedicada
- **Depende de:** —

### BR-INT-008: Escrita editor+
- **Declaração:** Mutações exigem editor+; leitura reader+.
- **Tipo:** Restrição
- **Gatilho:** Rotas
- **Comportamento esperado:** —
- **Comportamento em violação:** 403
- **Implementado em:** `routes/integration.ts`
- **Testado em:** N/A — sem suite dedicada
- **Depende de:** —

### 🔄 Regras de Estado / Status

#### Tabela de transições (integrante)

| Estado Atual | Evento | Próximo | Condição | Quem |
| --- | --- | --- | --- | --- |
| em_progresso | convert | integrado | limite OK + validateMember | editor+ |
| em_progresso | PUT status | descartado/outro | validação | editor+ |
| integrado/descartado | convert | — | bloqueado | — |


### BR-INT-009: Convert só elegível
- **Declaração:** Só converter quando status ≠ integrado e ≠ descartado.
- **Tipo:** Restrição
- **Gatilho:** POST convert
- **Comportamento esperado:** Membro criado
- **Comportamento em violação:** 400
- **Implementado em:** `integrationController.ts`
- **Testado em:** N/A — sem suite dedicada
- **Depende de:** —

### BR-INT-010: Convert respeita limite
- **Declaração:** Conversão exige vaga no limite de membros.
- **Tipo:** Restrição
- **Gatilho:** POST convert
- **Comportamento esperado:** OK
- **Comportamento em violação:** 403
- **Implementado em:** `integrationController.ts`
- **Testado em:** N/A — sem suite dedicada
- **Depende de:** [[BR-POL-001]]

### BR-INT-011: Convert atômico
- **Declaração:** Cria Member active=true e marca integrado; falha no status faz rollback.
- **Tipo:** Gatilho
- **Gatilho:** POST convert
- **Comportamento esperado:** 201
- **Comportamento em violação:** Rollback
- **Implementado em:** `integrationController.ts`
- **Testado em:** N/A — sem suite dedicada
- **Depende de:** —

### BR-INT-012: Convert valida Member
- **Declaração:** Payload do membro deve passar `validateMember`. O questionário eclesiástico **não** faz parte desse contrato e é omitido antes da validação (BR-INT-016).
- **Tipo:** Restrição
- **Gatilho:** POST convert
- **Comportamento esperado:** OK
- **Comportamento em violação:** 400
- **Implementado em:** `integrationController.ts`, `omitEcclesiasticalFromMemberPayload.ts`
- **Testado em:** `utils/__tests__/omitEcclesiasticalFromMemberPayload.test.ts`, `validators/__tests__/memberValidator.test.ts`
- **Depende de:** [[BR-INT-016]], [[BR-MEM-004]]

### 🗑️ Regras de Exclusão / Desativação

### BR-INT-013: Descartar vs Excluir
- **Declaração:** **Descartar** (lista ou ficha) só muda `status` para `descartado`; o registro continua consultável/filtrável e pode voltar (ex.: editar status). **Excluir** é hard DELETE permanente, separado, só **admin/owner**, com confirmação. Editor não hard-deleta.
- **Tipo:** Gatilho
- **Gatilho:** PUT status=`descartado`; DELETE `/:id` (admin+)
- **Comportamento esperado:** Soft discard preserva o registro; hard delete remove
- **Comportamento em violação:** 403 sem papel admin+ no DELETE; 404 se inexistente
- **Implementado em:** `integrationController.ts`, `routes/integration.ts`, UI lista/detalhe
- **Testado em:** N/A — sem suite dedicada
- **Depende de:** —

### 🔗 Regras de Relacionamento

### BR-INT-014: Link público válido
- **Declaração:** Token ativo, não expirado, usos restantes.
- **Tipo:** Restrição
- **Gatilho:** Public POST
- **Comportamento esperado:** OK
- **Comportamento em violação:** 403/404
- **Implementado em:** `publicIntegrationAuth.ts`
- **Testado em:** N/A — sem suite dedicada
- **Depende de:** —

### BR-INT-015: Race max_uses
- **Declaração:** Claim falho → apagar integrante (409).
- **Tipo:** Gatilho
- **Gatilho:** Concorrência
- **Comportamento esperado:** 409
- **Comportamento em violação:** Rollback
- **Implementado em:** `publicIntegrationController.ts`
- **Testado em:** N/A — sem suite dedicada
- **Depende de:** —

### BR-INT-016: Questionário só no Integrante
- **Declaração:** Os 12 campos do questionário eclesiástico pertencem a `integration_members`. Create/update autenticado e cadastro público os persistem no integrante. O convert **não** copia esses campos para `members` (`omitEcclesiasticalFromMemberPayload`). Cadastro direto de membro (Painel e link público de registro) não aceita nem armazena o questionário.
- **Tipo:** Fato
- **Gatilho:** Create/update de integrante; POST público; POST convert; create/update de membro
- **Comportamento esperado:** Fonte da verdade = Integrante; membro só guarda recebimento/vínculo (`admission`, `admission_date`, `baptism_date`, `congregation_id`, `active`)
- **Comportamento em violação:** 400 se o payload de membro incluir campos do questionário (Joi strip/reject)
- **Implementado em:** `omitEcclesiasticalFromMemberPayload.ts`, `integrationController.ts` (convert), `memberValidator.ts`, `integrationMemberValidator.ts`
- **Testado em:** `utils/__tests__/omitEcclesiasticalFromMemberPayload.test.ts`, `validators/__tests__/memberValidator.test.ts`, `validators/__tests__/integrationMemberValidator.test.ts`
- **Depende de:** [[BR-INT-003]], [[BR-INT-004]], [[BR-INT-012]], [[BR-MEM-004]]

### BR-INT-017: Congregação do link público de integração
- **Declaração:** A congregação prevista do autocadastro público de Integração é definida na criação/edição do link (`default_congregation_id`, UUID obrigatório). O formulário anônimo não solicita congregação; o POST usa exclusivamente a congregação do link (ignora override do body). Links sem congregação válida são rejeitados no validate/create públicos. Espelho de [[BR-MEM-019]].
- **Tipo:** Restrição
- **Gatilho:** POST/PUT integration-links; GET/POST public integration
- **Comportamento esperado:** Link com congregação da mesma igreja; integrante criado com `expected_congregation_id` do link
- **Comportamento em violação:** 400 (API admin / validate público); POST sem congregação no link falha
- **Implementado em:** `integrationLinkValidator.ts`, `integrationLinkController.ts`, `publicIntegrationController.ts`
- **Testado em:** `validators/__tests__/integrationLinkValidator.test.ts`
- **Depende de:** [[BR-INT-004]], [[BR-INT-007]], [[BR-MEM-019]]

---

## ⚠️ Regras Inferidas (Aguardando Confirmação)

- 🔍 PUT pode setar status sem convert — confirmar com produto.

---

*Gerado em 2026-07-13.*
