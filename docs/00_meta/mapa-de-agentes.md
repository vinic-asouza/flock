---
type: meta-mapa-agentes
titulo: Mapa de Agentes — Ledger Flow
ultima_atualizacao: 2026-12-04
versao: "2.0.0"
tags: [meta, agentes, linear, cursor, ledger-flow]
---

# Mapa de Agentes — Ledger Flow

Cheat sheet operacional. Detalhe completo: [[00_meta/linear-cursor-workflow]].

---

## Fluxo resumido (pipeline contínuo até Done)

```
[comando: iniciar desenvolvimento / desenvolver / continuar Issue]

Backlog (fila)
  → orquestrador move para Todo

Todo (refinamento)
  → Product Analyst (classifica impacto visual se roles.ux_ui: nenhum | menor | maior)
  → UX/UI Designer **somente se** módulo ativo e menor ou maior (workflow §8.3)
  → Software Architect
  → orquestrador: Todo → In Progress (sem parar no chat)

In Progress
  → Backend Engineer e/ou Frontend Engineer (só os aplicáveis)
  → commit + push; abrir PR se ainda não houver (§15.6)
  → Review (mesma sessão)

Review (QA + Code Review)   ← status Linear: Review
  → Tech Lead (Code Review)
  → se TL com obrigatórios: In Progress → Engineers → Review → TL (antes do QA)
  → QA Analyst (após TL limpo)
  → se QA com obrigatórios: In Progress → Engineers → Review → TL → QA
  → voltas somam até review_loop_max; além disso: Gate de Emergência
  → se limpo: Document

Document (Technical Writer + User Docs Writer se ativo)
  → Technical Writer avalia knowledge/ (commit + push no PR existente se alterar)
  → gera release note por PR se §11.4 se aplicar
  → User Docs Writer avalia docs de usuário (se roles.user_docs)
  → atualizar só com impacto técnico ou de usabilidade real (§15.5)
  → Done (mesma sessão)

Done
  → resumo no chat + URL do PR
  → usuário: validação manual OU confirmar merge (sim/não)
  → merge só com confirmação

Única pausa intermediária: Gate de Emergência (§15.1); ou Gate de Decisão se decision_policy: gate

Deploy (manual)
  → só com pedido explícito; processo do projeto; marcação na Issue (sem status Released)
```

O usuário **inicia/retoma** no chat; o **orquestrador** move o status Linear ao longo do pipeline (§15.2). Retomar Issue a meio = continuar do status atual até `Done`.

---

## Execução Contínua (rápido)

Um comando dispara o pipeline até `Done`. **Não** pedir “iniciar review / seguir docs / concluir” entre etapas.

Progresso intermediário: só Linear. Chat: Gate de Emergência (ou Gate de Decisão com `gate`) ou fechamento em `Done`.

Detalhe: workflow §15.2.

---

## Gate de UX/UI (rápido) — módulo opcional

Não é obrigatório em toda Issue. Heurística completa: workflow §8.3. Só com `roles.ux_ui: true`.

| Classificação | Quando | O que o designer entrega |
| --- | --- | --- |
| `nenhum` | Nada do que o usuário vê muda (API, job, infra, docs, bugfix que só restaura) | Não atua; SA segue |
| `menor` | Parte de componente, copy, botão/campo em tela existente | Spec **objetiva** |
| `maior` | Tela, seção ou componente grande novo/redesenhado; IA; jornada | Spec **completa** |

PA classifica. Orquestrador aplica a heurística se o PA omitir (na dúvida: `menor`). UX/UI pode corrigir com justificativa. Pedido explícito no chat prevalece sobre `nenhum`.

---

## Decisões (rápido)

| Situação | Ação |
| --- | --- |
| Ambiguidade resolvível | **Decisão Assumida** → registrar no Linear → continuar |
| Impossível seguir com segurança | **Gate de Emergência** → perguntar no chat → retomar |
| Etapa concluída | Handoff automático para o próximo papel |
| Correção obrigatória no Review (TL) | Voltar `In Progress` → Engineers → Review → TL (antes do QA) |
| Correção obrigatória no Review (QA) | Voltar `In Progress` → Engineers → Review → TL → QA |
| Done | Relatório no chat; **não** mergear sem confirmação |

Detalhe: workflow §15.1 e §2.

---

## Fechamento em `Done` + merge (rápido)

Ao terminar Writers:

1. Mover para `Done` (critérios §16).
2. Entregar no chat: **resumo + URL do PR** + opções (validação manual / merge sim / manter aberto).
3. Merge **só** com confirmação inequívoca.
4. Sem PR: informar o desvio; **não** abrir PR em `Done` (salvo pedido explícito + restaurar `Done`).
5. Deploy continua pedido à parte.

Detalhe: workflow §15.3.

---

## Loop de Review (rápido)

- **TL com correções obrigatórias** → automático: `Review` → `In Progress` → Engineers → `Review` → TL de novo (**antes do QA**).
- **QA com correções obrigatórias** → automático: `Review` → `In Progress` → Engineers → `Review` → TL → QA.
- Voltas do TL e do QA somam até `review_loop_max` (padrão 2). Depois disso: **Gate de Emergência**.

Sugestões **opcionais** não bloqueiam `Document`.

Detalhe: workflow §10.3.

---

## Proporcionalidade documental (rápido)

Etapa `Document` **avalia** sempre. **Escrever** em `knowledge/` ou docs de usuário **não** é automático.

Atualize só se a docs existente ficar incorreta, o usuário precisar fazer algo diferente, ou houver padrão/ADR permanente.

**Não** documente ajuste visual fino, polimento de CSS nem rearranjo de elementos já descritos. Detalhe fica no Linear. No chat final, não inventariar polimento.

Detalhe: workflow §15.5.

---

## Release notes por PR (§11.4)

Uma nota por PR para a branch de produção (`git_policy_file`), gerada pelo Technical Writer em `Document`, no mesmo PR. Sem a nota, o PR para produção não está pronto. Detalhe: workflow §11.4.

---

## PR da Issue (rápido)

Abrir o PR em `In Progress` (um por Issue). Depois só **push** na mesma branch.

**Base do PR:** `git_policy_file` do projeto (§15.7).

Não abrir o primeiro PR em `Review`, `Document` ou `Done` — a automação GitHub do Linear regressa para `In Progress`.

Depois de push/`gh pr create`: reler a Issue; o orquestrador restaura o status da etapa se tiver mudado.

Em `Done`: só merge com “sim” no chat.

Detalhe: workflow §15.6 e §15.7.

---

## Tabela etapa → agente

| Etapa Linear | Agente | MDC | Output |
| --- | --- | --- | --- |
| Backlog | — | — | Fila; orquestrador → `Todo` |
| Todo | Product Analyst | `.cursor/rules/product-analyst.mdc` | Seção na Issue + classificação visual (se `roles.ux_ui`) + handoff para UX/UI **ou** SA |
| Todo | UX/UI Designer | `.cursor/rules/optional/ux-ui-designer.mdc` | **Condicional** (§8.3): spec ou skip na Issue + handoff para SA |
| Todo | Software Architect | `.cursor/rules/software-architect.mdc` | Seção na Issue + handoff; orquestrador → `In Progress` |
| In Progress | Backend Engineer | `.cursor/rules/backend-engineer.mdc` | Código + commit + push + PR (§15.6) + resumo na Issue |
| In Progress | Frontend Engineer | `.cursor/rules/frontend-engineer.mdc` | Código + commit + push + PR (§15.6) + resumo na Issue |
| Review (Code Review) | Tech Lead | `.cursor/rules/tech-lead.mdc` | Code review na Issue; limpo → QA; obrigatórios → Engineers (antes do QA) |
| Review (QA) | QA Analyst | `.cursor/rules/qa-analyst.mdc` | Relatório QA na Issue + handoff (loop ou Document) |
| Document | Technical Writer | `.cursor/rules/technical-writer.mdc` | Avalia `knowledge/`; atualiza + commit + push no PR existente só se necessário (§15.5 / §15.6); release note se §11.4 |
| Document | User Docs Writer | `.cursor/rules/optional/user-docs-writer.mdc` | Avalia docs de usuário (se `roles.user_docs`); atualiza só se necessário (§15.5) + handoff a Done |
| Done | Orquestrador | — | Resumo + PR no chat; merge só se o usuário confirmar |

---

## Templates de texto (colar no Linear)

| Agente | Template |
| --- | --- |
| Product Analyst | [[00_meta/templates/template-refinamento]] |
| UX/UI Designer | [[00_meta/templates/optional/template-ux-ui]] |
| Software Architect | [[00_meta/templates/template-arquitetura-issue]] |
| QA Analyst | [[00_meta/templates/template-qa-report]] |

Formato mínimo de toda atualização (workflow §7):

```markdown
## [Nome do Agente] — [Tipo]

### Resumo
...

### Decisões / Recomendações
- ...

### Critérios / Checklist
- [ ] ...

### Riscos / Pontos de Atenção
- ...

### Próximo Passo
...

## Handoff
**Status:** concluído | requer ajustes | bloqueado
**Próximo agente recomendado:** [próximo do pipeline]
**Motivo:** ...
**Pontos de atenção:**
- ...
```

---

## Fontes de verdade

| Informação | Fonte |
| --- | --- |
| Status / histórico da demanda | Linear |
| Implementação | Git |
| Conhecimento permanente | `knowledge/` |
| Usabilidade | `user_docs` (módulo opcional §13) |
| Deploy / publicação | Processo do projeto (módulo opcional §14); marcação na Issue |

---

## Proibições rápidas

- Criar arquivo por Issue em `knowledge/`
- Duplicar histórico do Linear no repositório
- **Parar entre etapas** pedindo comando de avanço no chat
- Pular etapa com escopo (omitir só papel sem escopo)
- Acionar UX/UI em demanda sem impacto visual (ou pular UX/UI quando §8.3 exigir), se o módulo estiver ativo
- **Regredir `Document` / `Done` → `In Progress`** indevidamente (automação Git/PR: restaurar na hora, §15.6). `Review` → `In Progress` só no loop de obrigatórios (§10.3)
- Abrir o primeiro PR da Issue fora de `In Progress`
- Passar `state` genérico (`started`) no MCP — usar nome exato do status
- Mergear PR automaticamente ao chegar em `Done`
- Deploy automático sem pedido explícito do usuário
- Tratar publicação como status (`Released` não existe)
- Inventar decisão de emergência no lugar do usuário
- Concluir passo com pergunta de emergência só no Linear, sem perguntar no chat
- Atualizar `knowledge/` ou docs de usuário por ajuste visual fino / polimento sem impacto técnico ou de usabilidade
- Papéis moverem status Linear (só o orquestrador move)
