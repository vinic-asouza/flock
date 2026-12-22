---
type: meta-workflow
titulo: Ledger Flow
ultima_atualizacao: 2026-12-04
versao: "2.0.0"
tags: [meta, linear, cursor, workflow, agentes, ledger-flow]
---

# Ledger Flow

## 1. Propósito

Este documento define como os agentes de IA do Cursor devem atuar dentro do fluxo de desenvolvimento integrado com Linear.

O objetivo do workflow é garantir que:

- O Linear seja a fonte de verdade para o ciclo de vida das demandas.
- O Cursor execute as etapas usando agentes especializados **de ponta a ponta, sem interrupções** entre papéis até `Done`.
- O histórico da demanda permaneça centralizado na própria Issue do Linear.
- O **chat da IDE** seja o canal para **iniciar** a Issue, **Gate de Emergência** (ou Gate de Decisão, se `decision_policy: gate`) e o **fechamento em `Done`** (resumo + PR + merge/validação).
- A base de conhecimento do repositório seja usada como contexto, não como local de registros temporários.
- Atualizações permanentes de documentação sejam feitas apenas quando houver mudança relevante no produto, arquitetura, módulos, integrações ou padrões.

---

## 2. Princípio Central

**Linear é o sistema de registro operacional.**

Toda análise específica de uma demanda deve ser registrada diretamente na Issue do Linear, usando MCP.

Isso inclui:

- Refinamento de produto
- Classificação de impacto visual (UX/UI) e especificação de experiência, quando aplicável
- Análise técnica
- Plano de implementação
- Decisões tomadas durante a execução
- Resultado de code review
- Resultado de QA
- Correções solicitadas
- Status final da demanda
- Necessidade de atualização documental

O repositório **não** deve receber arquivos como:

- `refinamento-[issue].md`
- `analise-tecnica-[issue].md`
- `qa-report-[issue].md`
- `code-review-[issue].md`

Esses conteúdos pertencem à Issue do Linear.

O **chat do Cursor** é o canal para:

- **Iniciar** a execução da Issue (um comando; o pipeline segue até `Done`)
- Responder dúvidas de emergência (Gate de Emergência, §15.1) — única pausa intermediária no padrão `assumed`
- Receber o **resumo final em `Done`** (o que foi feito + URL do PR + opções de validação manual ou merge)
- Confirmar merge do PR e, separadamente, autorizar deploy

Entre etapas do pipeline, o agente **não** para para pedir “ok” ou comando de avanço. Progresso intermediário fica no Linear; o usuário é acionado no chat só em Gate de Emergência (§15.1) ou no fechamento (§15.2 / §15.3).

---

## 3. Papel do Repositório

O repositório deve conter apenas documentações permanentes e reutilizáveis, como:

- Base de conhecimento do produto
- Regras de negócio
- Arquitetura
- Documentação de módulos
- Integrações externas
- Padrões de código, API, banco, testes e Git
- Instruções `.mdc` dos agentes
- Documentação técnica interna que permanece útil além de uma única Issue
- Parâmetros do método em `ledger-flow.yml` (quando o projeto adotar)

A base de conhecimento deve ser consultada pelos agentes para tomada de decisão, mas **não** deve ser usada como histórico de execução de tarefas individuais.

Caminho padrão da KB: `knowledge/`. Se `ledger-flow.yml` definir outro `kb_path` ou `index_name`, todo caminho `knowledge/…` se lê como `<kb_path>/…` e todo índice `README.md` de pasta se lê como `<index_name>`.
Índice e mapa de agentes: `knowledge/README.md`, `knowledge/00_meta/index.md`, `knowledge/00_meta/mapa-de-agentes.md`.
Templates de atualização na Issue: `knowledge/00_meta/templates/` (colar no Linear; não versionar por Issue).

### 3.1 Ledger Flow vs. produto

O Ledger Flow é uma **metodologia reutilizável**. Não descreve um produto específico.

| O que | Onde | Pertence a |
| --- | --- | --- |
| Regras dos agentes (MDCs) | `.cursor/rules/` do projeto | Ledger Flow (instalado no projeto) |
| Parâmetros do método | `ledger-flow.yml` | **Projeto** |
| Fluxo, mapa de agentes, templates | `knowledge/00_meta/` | Ledger Flow |
| Visão, regras, arquitetura, módulos, padrões, integrações, ADRs | `knowledge/01_produto/` … `knowledge/07_decisoes-tecnicas/` | **Projeto que adota o Ledger Flow** |

Os agentes **nunca** devem:

- usar o nome, domínio ou tenants de outro produto;
- assumir stack, pastas de código ou integrações que não estejam na KB ou no código **deste** repositório;
- inventar conteúdo de produto porque um arquivo listado no MDC ainda não existe.

Se um caminho citado nos MDCs (ex.: `knowledge/01_produto/visao-do-produto.md`) não existir, consulte `knowledge/README.md` e o que houver em `knowledge/`. Não invente a visão, as regras ou a arquitetura.

### 3.2 Plataformas padrão do Ledger Flow

O Ledger Flow assume estas ferramentas. Se o projeto usar outras para Git, documente o desvio em `knowledge/03_arquitetura/` e siga o que o projeto documentou.

| Papel | Padrão | Como adaptar |
| --- | --- | --- |
| Ciclo de vida da demanda | Linear (MCP) | Obrigatório neste workflow |
| Código | Git | Host do projeto |
| Conhecimento permanente | `knowledge/` | Convenção da árvore abaixo |
| Parâmetros | `ledger-flow.yml` | Obrigatório quando o projeto parametriza papéis/políticas |

Documentação de usabilidade = **módulo opcional** §13 (`roles.user_docs`). Deploy = **módulo opcional** §14.

A árvore `knowledge/01_produto/` … `knowledge/07_decisoes-tecnicas/` é a **convenção da KB do Ledger Flow**. Cada projeto preenche com o próprio conteúdo.

---

## 4. Estados do Linear

**Pré-requisito:** o time Linear precisa ter os status `Backlog`, `Todo`, `In Progress`, `Review`, `Document`, `Done`. `Canceled` e `Duplicate` podem existir, mas ficam fora do pipeline.

O workflow considera os seguintes estados no Linear:

```
Backlog
└── Backlog

Unstarted
└── Todo

Started
└── In Progress
└── Review          (QA + Code Review)
└── Document        (Technical Writer + User Docs Writer, se ativo)

Completed
└── Done

Canceled
└── Canceled

Duplicate
└── Duplicate
```

Ordem operacional esperada:

```
Backlog → Todo → In Progress → Review → Document → Done
```

Notas:

- O status no Linear chama-se **`Review`** (não “In Review”). Na UI, `Review` aparece na categoria Started, junto de `In Progress` e `Document`. Os agentes operam pelos **nomes dos status**.
- **`Backlog` é só fila.** Ao iniciar a Issue, o **orquestrador** move `Backlog` → `Todo` e segue o refinamento na mesma sessão.
- **`Todo` é a etapa de refinamento:** Product Analyst → UX/UI Designer (se `roles.ux_ui` e §8.3) → Software Architect. Com Gate de Emergência durante o refinamento, a Issue **permanece em `Todo`**.
- Após o SA concluir sem Gate de Emergência pendente, o **orquestrador** move `Todo` → `In Progress` na mesma sessão.
- Na retomada de uma Issue já em `Todo`: se ainda faltar refinamento, roda o refinamento; se já refinada (seções PA e SA com handoff `concluído`), o orquestrador move para `In Progress`.
- Em `Review`, atuam **Tech Lead** (code review) e **QA Analyst** (validação funcional). Com correções **obrigatórias** do TL, a Issue volta aos Engineers **antes do QA** (§10.3). Com obrigatórios do QA, volta aos Engineers e o TL revalida antes do QA. O limíte soma as voltas até `review_loop_max`.
- `Document` vem **antes** de `Done`. Writers entram automaticamente após Review aprovado (ou após loop de correções concluído).
- O PR da Issue abre em `In Progress` (§15.6). A integração GitHub do Linear, ao vincular um PR, tende a mover a Issue para `In Progress`; por isso o primeiro PR **não** se abre em `Review`, `Document` ou `Done`.
- Não existe status `Released`. Publicação em produção é processo manual; se a Issue já está publicada, observar a **marcação** na própria Issue.

Quem move o status: **sempre o orquestrador**, conforme o pipeline contínuo (§15.2) e os critérios do §16. Os papéis fazem handoff; não movem status. O usuário **inicia** a Issue no chat; não se espera que ele mova o status no Linear nem comande cada transição.

---

## 5. Responsabilidade dos Agentes por Etapa

| Etapa Linear | Agente Cursor | Responsabilidade |
| --- | --- | --- |
| Backlog | — | Fila; o orquestrador move para `Todo` ao iniciar |
| Todo | Product Analyst | Refinar valor de produto, escopo, critérios de aceite, regras de negócio, impactos; **classificar impacto visual (UX/UI)** se `roles.ux_ui` |
| Todo | UX/UI Designer (módulo opcional) | **Condicional** (§8.3, se `roles.ux_ui`): especificar experiência/interface quando houver mudança visual que o usuário vê; rigor `menor` ou `maior` |
| Todo | Software Architect | Refinar análise técnica, riscos, arquitetura, dependências e abordagem — **depois** do PA e do UX/UI quando este tiver atuado; handoff; o orquestrador move para `In Progress` |
| In Progress | Backend Engineer | Implementar APIs, regras de negócio, integrações e lógica backend (commit + push; abrir PR se ainda não houver — §15.6) |
| In Progress | Frontend Engineer | Implementar interface, UX/UI e integrações com APIs (commit + push; abrir PR se ainda não houver — §15.6) |
| Review (Code Review) | Tech Lead | Revisar código, arquitetura, padrões, segurança e performance; com obrigatórios → devolve aos Engineers **antes do QA** |
| Review (QA) | QA Analyst | Validar requisitos, fluxos, edge cases e regressões; com obrigatórios → loop; sem obrigatórios → Document |
| Document | Technical Writer | Atualizar documentação técnica interna quando necessário (commit se alterar `knowledge/`); gerar release note quando §11.4 se aplicar |
| Document | User Docs Writer (módulo opcional) | Atualizar documentação de usabilidade quando necessário (`roles.user_docs`) |
| Done | Orquestrador | Move para `Done`; entrega resumo + PR no chat; Gate de merge (§15.3) |

### 5.1 Orquestração no chat (pipeline contínuo)

Quando o usuário pedir para desenvolver / atuar em uma Issue **sem nomear o papel**, o agente sempre ativo deve:

1. Ler a Issue no Linear (status, comentários, labels, milestone) e `ledger-flow.yml` (se existir).
2. **Retomar do status atual** e executar o restante do pipeline **até `Done`**, sem parar entre etapas (exceto Gate de Emergência §15.1, ou Gate de Decisão se `decision_policy: gate`).

| Status ao iniciar ou retomar | Papel(is) | Ação do orquestrador |
| --- | --- | --- |
| `Backlog` | — (fila) | Mover para `Todo` e seguir a linha seguinte na mesma sessão. O modo pontual “atuar como PA” sobre Issue em Backlog também move para `Todo` |
| `Todo` não refinada (falta `## Product Analyst — …` ou `## Software Architect — …` com handoff `concluído`) | PA → UX/UI (se `roles.ux_ui` e §8.3 = `menor`/`maior`) → SA | SA concluído sem Gate de Emergência pendente: mover `Todo` → `In Progress`. Com Gate de Emergência: perguntar no chat e **manter em `Todo`**; após a resposta, registrar e retomar |
| `Todo` já refinada | — | Mover para `In Progress` |
| `In Progress` | BE e/ou FE (só quem tem escopo) | Commit + push por papel (§15.4); abrir o primeiro PR se ainda não existir (§15.6); reler e restaurar `In Progress`; mover para `Review` |
| `Review`: Tech Lead | TL | Sem obrigatórios: seguir para o QA. Com obrigatórios: volta n (n ≤ `review_loop_max`) → `In Progress` → Engineers corrigem (commit + push no mesmo PR, restaurar) → `Review` → TL de novo |
| `Review`: QA | QA | Sem obrigatórios: mover para `Document`. Com obrigatórios: volta n → `In Progress` → Engineers → `Review` → TL → QA. Opcionais são registrados e não bloqueiam |
| Volta n > `review_loop_max` (a 3ª, com o padrão) | — | Não executar a volta. Abrir **Gate de Emergência**: o que falhou, opções (mais um ciclo, aceitar o risco, reduzir escopo) e aguardar |
| `Document` | TW (+ release note do §11.4 se o PR for para a branch de produção) → user-docs (se `roles.user_docs`) | Commit no PR existente; reler e restaurar `Document`; mover para `Done` |
| `Done` | orquestrador | Mensagem de fechamento (§15.2) e §15.3: merge só com “sim” inequívoco. Sem PR, informar o desvio e não perguntar sobre merge. Registrar a resposta no Linear. Deploy só com pedido explícito (§14) |
| Decisão em qualquer status | qualquer papel | Com `assumed`: Decisão Assumida no Linear e segue; Gate de Emergência só nos casos do §15.1 B. Com `gate`: Gate de Decisão |

**Pedido com papel explícito** (“atuar como Backend Engineer”): executar esse papel e, salvo o usuário pedir para parar ali, **continuar o pipeline** a partir do próximo passo até `Done`. No modo pontual, o papel responde com um resumo curto.

**Eficiência (obrigatória na orquestração):**

| Princípio | Comportamento |
| --- | --- |
| Skip inteligente | Pular Backend ou Frontend se o SA/PA indicarem escopo só de um lado; registrar o skip no Linear. `Impacto visual: nenhum` → sem UX/UI |
| Uma leitura densa | No início, ler Issue + comentários + KB relevante; nas etapas seguintes, reler só o necessário |
| Decisão assumida | Preferir resolver ambiguidade com KB/código/padrões e registrar no Linear (§15.1) |
| Diff focado | Review e QA no que mudou na Issue, não no repositório inteiro |
| PR cedo o bastante | Branch + PR prontos antes ou durante Review; atualizar a PR após correções e Document |
| Sem retrabalho | Não reabrir refinamento se já estiver suficiente; não re-documentar o óbvio |
| Paralelismo mental | Planejar backend→frontend em sequência coerente (contrato primeiro); não inventar APIs no front |
| Chat em silêncio | Manter histórico só no Linear entre etapas; **não** pedir confirmação ou comando de avanço no chat entre papéis |
| Loop de Review | Correções **obrigatórias** → loop automático (§10.3); sugestões **opcionais** → registrar e seguir |
| Fechamento | Após Writers: mover para `Done` e só então falar com o usuário (§15.2 / §15.3) |

Pares na mesma etapa rodam sem gate interno: PA → UX/UI (se §8.3) → SA; BE e/ou FE; Tech Lead → QA; Technical Writer → User Docs Writer (se ativo).

---

## 6. Uso Obrigatório do MCP Linear

Sempre que um agente estiver atuando sobre uma Issue, ele deve usar o MCP do Linear para:

1. Ler a Issue atual.
2. Ler título, descrição, comentários, labels, status e links relacionados.
3. Atualizar a Issue com sua análise ou resultado.
4. Adicionar comentários estruturados quando apropriado.
5. **O orquestrador** move status conforme o pipeline contínuo (§15.2) e os critérios do §16 — sem esperar comando de avanço entre etapas. Os papéis **não** movem status; fazem handoff.
6. Preservar histórico no próprio Linear.

Os agentes não devem depender apenas do texto enviado no chat se houver uma Issue Linear associada.

---

## 7. Formato de Atualização no Linear

As atualizações feitas pelos agentes na Issue devem ser estruturadas com headings claros.

Formato recomendado:

```markdown
## [Nome do Agente] — [Tipo de Análise]

### Resumo
[Resumo objetivo da análise realizada]

### Decisões / Recomendações
- [item 1]
- [item 2]

### Critérios / Checklist
- [ ] item verificável
- [ ] item verificável

### Riscos / Pontos de Atenção
- [risco 1]
- [risco 2]

### Próximo Passo
[Indicação clara do próximo agente / próxima etapa do pipeline — sem “aguardar comando no chat”, exceto Gate de Emergência]
```

Cada agente deve assinar sua seção com o nome do papel, não com nome pessoal.

Exemplos de títulos:

- `## Product Analyst — Refinamento de Produto`
- `## UX/UI Designer — Especificação de Experiência` (ou `— Skip`) — opcional, se `roles.ux_ui`
- `## Software Architect — Análise Técnica`
- `## Decisão Assumida — [Agente] — [data]`
- `## Tech Lead — Code Review`
- `## QA Analyst — Validação Funcional`

---

## 8. Fluxo de Refinamento

### 8.1 Entrada

A demanda nasce no Linear em `Backlog`, normalmente como uma ideia, bug, melhoria ou refatoração.

Quando o usuário iniciar o desenvolvimento pelo chat da IDE (Issue provavelmente em `Backlog`), o orquestrador **move `Backlog` → `Todo`**, aciona Product Analyst; em seguida o **UX/UI Designer somente se `roles.ux_ui` e o Gate §8.3 mandarem**; em seguida Software Architect; e **continua o pipeline até `Done`** (§15.2) — mesmo que o pedido seja genérico (“desenvolver esta Issue”).

Pedidos equivalentes (disparam o pipeline completo):

> Refinar esta Issue.  
> Iniciar o desenvolvimento da Issue [ID].  
> Desenvolver esta Issue.

### 8.2 Product Analyst

O Product Analyst deve:

1. Ler a Issue no Linear via MCP.
2. Consultar a base de conhecimento:
   - `knowledge/01_produto/`
   - `knowledge/02_regras-de-negocio/`
   - `knowledge/04_modulos/`
3. Refinar:
   - Contexto de negócio
   - Problema
   - Objetivo
   - Escopo
   - Fora de escopo
   - Personas impactadas
   - Regras de negócio afetadas
   - Critérios de aceite
   - Riscos de produto
   - Perguntas em aberto
4. **Classificar impacto visual (UX/UI)** como `nenhum`, `menor` ou `maior`, com justificativa de uma linha (§8.3) — **somente se `roles.ux_ui: true`**. Com o módulo inativo, o PA não classifica e faz handoff direto ao SA.
5. Atualizar a própria Issue no Linear.
6. Não criar arquivo de refinamento no repositório.
7. Fazer handoff (mesma etapa; sem gate de chat):
   - com `roles.ux_ui` e classificação `menor` ou `maior` → **UX/UI Designer**
   - caso contrário → **Software Architect**

O Product Analyst **não** escreve spec de layout, componentes ou a11y — isso é papel do UX/UI quando o Gate mandar. O orquestrador já moveu a Issue para `Todo`; o PA **não** move status.

### 8.3 Gate de UX/UI (condicional) — módulo opcional

**Aplica-se se `roles.ux_ui: true`; senão PA → SA direto.**

O UX/UI Designer **não** atua em toda Issue. Entra só quando a demanda envolve **implementação ou mudança de elementos visuais no frontend que o usuário vê** (superfícies que o usuário vê, conforme a KB do projeto).

Ordem na mesma sessão (Issue em `Todo`):

```txt
Product Analyst
  → classifica Impacto visual: nenhum | menor | maior
  → se nenhum: Software Architect
  → se menor ou maior: UX/UI Designer (rigor correspondente) → Software Architect
```

O Software Architect **só começa** depois do Product Analyst e, quando o impacto for `menor` ou `maior`, depois do UX/UI (ou de um skip justificado na Issue).

#### 8.3.1 Quem classifica

1. **Product Analyst (obrigatório com o módulo ativo):** toda Issue refinada inclui `Impacto visual (UX/UI)` + justificativa curta.
2. **Orquestrador:** se o PA omitiu a classificação, aplicar as heurísticas abaixo **antes** de pular o UX/UI. Na dúvida, acionar o UX/UI em modo `menor`.
3. **UX/UI Designer:** no início, **confirma ou corrige** a classificação (upgrade, downgrade ou skip). Correção exige justificativa na Issue. Não inflar rigor; não pular tela/seção nova.

Pedido explícito no chat (“atuar como UX/UI Designer”) prevalece sobre `nenhum`.

#### 8.3.2 Quando NÃO entra (`nenhum`)

Use `nenhum` quando **nada** do que o usuário vê muda:

- só backend (API, job, migration, webhook, políticas de dados) sem alteração de tela;
- infra, env, CI, secrets;
- docs de usuário sem mudança de UI;
- testes sem mudança de UI;
- refatoração sem mudança visível ao usuário;
- bugfix que **restaura** comportamento já especificado, sem alterar layout, hierarquia, copy visível, estados de tela ou controles.

Ligar um endpoint novo a um formulário **já existente**, sem campo, estado ou controle novo → `nenhum`.

#### 8.3.3 Quando entra e com que rigor

Entra se houver implementação ou mudança de elemento visual que impacta o usuário.

**`menor` (modo objetivo)** — partes de componentes e alterações visuais pequenas em superfície existente:

- campo, botão, badge, label ou ação em toolbar/modal já existente;
- microcopy de controle existente;
- ajuste pontual de a11y/touch (`min-h-11`, label) sem redesenhar o bloco;
- empty/error em superfície existente sem layout novo;
- mostrar/ocultar controle já previsto por permissão, sem novo padrão de UI.

**`maior` (modo rigoroso)** — telas, seções e componentes grandes:

- nova rota, página ou tela;
- nova seção relevante em tela existente;
- componente grande novo ou redesenho de bloco substancial;
- mudança de IA/navegação (nav, abas, shell);
- jornada nova ou funil público/auth redesenhado;
- formulário ou fluxo substancialmente reestruturado;
- nova superfície ou padrão de UI novo no kit.

Na fronteira (ex.: “mais um campo” vs. “form reestruturado”): `menor` se a IA e o layout do bloco permanecem; `maior` se o usuário passa a cumprir a tarefa de outro jeito.

#### 8.3.4 Rigor da spec na Issue

| Classificação | Profundidade | Output |
| --- | --- | --- |
| `nenhum` | Não atua | PA justifica o skip; SA segue |
| `menor` | Objetivo: o que muda, componente, estados afetados, copy, 1–3 critérios de UX | Seção compacta |
| `maior` | Completo: IA/fluxo, layout mobile+desktop por tela, componentes, estados, a11y/touch, copy, critérios de UX | Spec completa (`template-ux-ui.md`) |

Skip pelo UX/UI (PA marcou `menor`/`maior` mas não há impacto visual): registrar `## UX/UI Designer — Skip` com motivo e handoff ao SA. Não inventar spec.

#### 8.3.5 Como SA e FE usam a spec

- O Software Architect lê a spec (ou o skip) e reflete no plano técnico de frontend (rotas, componentes, estados) **sem contradizer** a direção de UX, salvo risco técnico explícito na análise.
- O Frontend Engineer implementa alinhado à spec quando ela existir.

### 8.4 Software Architect

O Software Architect deve:

1. Ler a Issue já refinada pelo Product Analyst e, se o módulo UX/UI estiver ativo e houver impacto, a spec ou o skip do UX/UI Designer.
2. Se `roles.ux_ui` e o PA classificou `menor` ou `maior` e ainda **não** houver seção de UX/UI nem skip justificado, **não** analisar: o orquestrador deve acionar o UX/UI antes.
3. Consultar a base de conhecimento:
   - `knowledge/03_arquitetura/`
   - `knowledge/04_modulos/`
   - `knowledge/05_padroes/`
   - `knowledge/06_integracoes/`
4. Refinar:
   - Abordagem técnica
   - Impacto arquitetural
   - Módulos afetados
   - Dependências técnicas
   - Riscos técnicos
   - Estratégia de implementação
   - Requisitos de banco/API/infra se aplicável
   - Plano técnico de alto nível (frontend alinhado à spec de UX, se houver)
5. Atualizar a própria Issue no Linear.
6. Não criar arquivo de análise técnica no repositório.
7. Fazer handoff; o orquestrador move `Todo` → `In Progress` (o SA **não** move status).

### 8.5 Saída do Refinamento

Após Product Analyst, UX/UI Designer **quando o Gate §8.3 exigir**, e Software Architect concluírem, sem Gate de Emergência pendente:

1. O SA faz handoff `concluído`.
2. O **orquestrador** move `Todo` → `In Progress` na mesma sessão.
3. Avançar para execução: Engineers (§9). Não parar no chat.

Caso exista Gate de Emergência (de qualquer um dos papéis do refinamento), a Issue **fica em `Todo`** até a resposta (§15.1).

---

## 9. Fluxo de Execução

### 9.1 Entrada

No pipeline contínuo, a execução começa **automaticamente** após o refinamento (ou ao retomar uma Issue já em `Todo` / `In Progress`).

Pedidos que disparam o pipeline (ou o retomam):

> Iniciar o desenvolvimento da Issue [ID].  
> Desenvolver esta Issue.  
> Continuar esta Issue.

Ao entrar na execução:

1. Se a Issue estiver em `Todo` **já refinada**, o orquestrador move para `In Progress`.
2. Se a Issue estiver em `Todo` ainda sem refinamento completo, concluir o refinamento (§8) antes de avançar.
3. Acionar Backend Engineer e/ou Frontend Engineer, conforme o escopo da Issue (pular o papel sem escopo).
4. Ao terminar os Engineers aplicáveis: garantir PR (§15.6) e **seguir para Review** na mesma sessão (§10) — sem aviso de “verifique e diga para iniciar review”.

### 9.2 Backend Engineer

O Backend Engineer deve:

1. Ler a Issue no Linear via MCP.
2. Identificar refinamentos de Product Analyst e Software Architect.
3. Consultar a base de conhecimento relevante:
   - Regras de negócio
   - Arquitetura
   - Módulos
   - Integrações
   - Padrões de API, banco e testes
4. Implementar o backend necessário.
5. **Commitar** as alterações deste passo (§15.4) e **push** na feature branch.
6. Garantir o PR da Issue (§15.6): abrir se ainda não existir; se existir, o push já atualiza.
7. Relê o status no Linear; se a automação GitHub tiver alterado, o orquestrador restaura `In Progress`.
8. Atualizar a Issue no Linear com:
   - O que foi implementado
   - Arquivos principais alterados
   - Testes adicionados ou atualizados
   - URL do PR
   - Pontos pendentes ou decisões tomadas

Se ainda houver frontend no escopo, fazer handoff para o Frontend Engineer na mesma sessão. Se não houver FE, handoff ao orquestrador para Review. O orquestrador já moveu para `In Progress`; o Engineer **não** move status e **não** mergeia.

### 9.3 Frontend Engineer

O Frontend Engineer deve:

1. Ler a Issue no Linear via MCP.
2. Identificar critérios de aceite, fluxos esperados e a **spec de UX/UI** (se o módulo estiver ativo e o Gate §8.3 tiver acionado o designer).
3. Consultar a base de conhecimento relevante:
   - Produto
   - Jornadas
   - Módulos
   - Padrões de código
   - Padrões de API
4. Implementar a interface necessária, alinhada à spec de UX quando ela existir.
5. **Commitar** as alterações deste passo (§15.4) e **push** na feature branch.
6. Garantir o PR da Issue (§15.6): abrir se ainda não existir; se existir, o push já atualiza.
7. Relê o status no Linear; se a automação GitHub tiver alterado, o orquestrador restaura `In Progress`.
8. Atualizar a Issue no Linear com:
   - O que foi implementado
   - Telas/componentes alterados
   - Integrações feitas
   - Estados tratados
   - URL do PR
   - Pontos pendentes ou decisões tomadas

### 9.4 Saída da execução

Após os Engineers concluírem (ou o único papel aplicável):

1. Feature branch no remoto e **um PR aberto** da Issue (§15.6). URL registrada no Linear.
2. O orquestrador move para `Review` e aciona Tech Lead → QA **na mesma sessão**.
3. **Não** parar no chat para verificação manual intermediária. A validação manual do usuário ocorre no fechamento em `Done` (§15.3).
4. **Não** mergear o PR nesta etapa.

---

## 10. Fluxo de Review

O review começa **automaticamente** após os Engineers (pipeline contínuo), ou ao retomar uma Issue já em `Review`.

1. Se a Issue estiver em `In Progress` com implementação concluída, o orquestrador move para `Review`.
2. Acionar Tech Lead e, em seguida (se o TL estiver limpo), QA Analyst na mesma sessão.
3. Decidir o próximo passo pelo resultado (§10.3): loop de correções **ou** avançar para `Document` — sem pedir comando no chat.

O status `Review` concentra code review e QA. Na UI do Linear isso pode aparecer como etapa Started; o nome do status continua `Review`.

### 10.1 Code Review — Tech Lead

O Tech Lead deve:

1. Ler a Issue no Linear.
2. Ler os refinamentos e histórico de implementação.
3. Revisar o diff/código alterado.
4. Validar:
   - Arquitetura
   - Padrões
   - Segurança
   - Performance
   - Testabilidade
   - Consistência com a base de conhecimento
   - Interface respeita a jornada **e a spec de UX/UI da Issue, se existir** (módulo ativo)
5. Atualizar a Issue no Linear com:
   - Resultado da revisão
   - Correções obrigatórias
   - Sugestões opcionais
   - Riscos remanescentes
   - Status: aprovado ou requer ajustes
6. Handoff:
   - **Sem correções obrigatórias:** handoff para o QA Analyst (mesma etapa).
   - **Com correções obrigatórias:** handoff `requer ajustes`. O orquestrador devolve aos Engineers **antes do QA**; a volta conta em `review_loop_max`.
   - **Correções opcionais:** registrar no Linear e seguir para o QA.

### 10.2 QA — QA Analyst

O QA Analyst deve:

1. Ler a Issue no Linear.
2. Validar critérios de aceite.
3. Validar fluxos funcionais.
4. Testar edge cases.
5. Executar ou orientar testes de regressão.
6. Atualizar a Issue no Linear com:
   - Casos testados
   - Resultado
   - Bugs encontrados
   - Evidências quando aplicável
   - Status: aprovado ou requer ajustes
   - Lista explícita de **correções obrigatórias** vs. **opcionais** (próprias + do Tech Lead)

### 10.3 Saída do Review (loop automático)

Após Tech Lead (e QA quando o TL estiver limpo), o orquestrador **não para no chat**. Registra o resultado no Linear e:

| Resultado | Ação automática |
| --- | --- |
| TL sem correções obrigatórias | Seguir para o QA na mesma sessão. |
| TL com correções **obrigatórias** | Volta n → `In Progress` → Engineers corrigem (commit + push no **mesmo** PR, restaurar) → `Review` → TL de novo → QA só depois do TL limpo. |
| QA sem correções obrigatórias | Mover para `Document` → Writers na mesma sessão. Opcionais ficam só no Linear. |
| QA com correções **obrigatórias** | Volta n → `In Progress` → Engineers → `Review` → TL revalida → QA. |
| Gate de Emergência (§15.1) | Pausar e perguntar no chat; não avançar. |

**Limite de loop:** `review_loop_max` (padrão **2**), somando voltas do TL e do QA. Não existe 3ª volta automática: o orquestrador abre **Gate de Emergência** (§15.1): resumir o que falhou, opções (mais um ciclo / aceitar risco / reduzir escopo) e aguardar o usuário.

Sugestões opcionais **nunca** bloqueiam o avanço para `Document`.

---

## 11. Fluxo de Documentação e Done

### 11.1 Document

A documentação começa **automaticamente** após Review sem obrigatórios pendentes (ou após loop de correções aprovado).

1. O orquestrador move de `Review` para `Document`.
2. Acionar Technical Writer e, em seguida, User Docs Writer (se `roles.user_docs`) na mesma sessão.
3. Ao terminar os Writers (critérios §16), **mover para `Done`** e aplicar o fechamento no chat (§11.3 / §15.3).

Neste estado, a implementação já passou por review; falta avaliar (e atualizar, se necessário) a documentação permanente.

#### Regra absoluta de status em Document

Enquanto a Issue estiver na etapa `Document` (Writers atuando):

- O status Linear **deve permanecer `Document`**.
- É **proibido** regredir para `In Progress`, `Review`, `Todo` ou `Backlog`.
- Atualizar a Issue (descrição, comentário, anexos) **não** autoriza mudar o status para trás.
- No MCP `save_issue`: **omitir** o campo `state`, salvo correção explícita de regressão (voltar para `Document`) ou conclusão do pipeline para `Done`.
- **Nunca** passar `state` pelo tipo genérico (`started`, `unstarted`, etc.) — o Linear pode resolver para o status padrão da categoria (em geral `In Progress`). Sempre usar o **nome exato**: `Document`, `Done`, etc.
- Se ao ler a Issue o status tiver regredido para `In Progress` (ex.: automação Git/PR) **durante** Document, o agente deve **restaurar para `Document`** imediatamente e registrar o fato no comentário/handoff. Ver também §15.6.
- **Não** abrir o primeiro PR da Issue nesta etapa. Se o Technical Writer commitar, fazer **push no PR já aberto**.

Única transição válida a partir de `Document` (após Writers): `Document` → `Done` (critérios do §16).

### 11.2 Saída de Document

Após Technical Writer e User Docs Writer (se ativo):

1. Critérios do §16 para `Done` cumpridos (ou justificado “nenhuma alteração documental”).
2. O orquestrador move para `Done` na mesma sessão.
3. Aplicar o fechamento no chat (§11.3 / §15.3). **Não** mergear nem fazer deploy automaticamente.

Com `roles.user_docs` inativo: TW → orquestrador → `Done`.

### 11.3 Done (único retorno obrigatório ao usuário)

Ao concluir o pipeline (critérios do §16):

1. Mover a Issue para `Done`.
2. Relê o status; se a automação GitHub tiver saído de `Done`, restaurar `Done` (§15.6).
3. Emitir no chat o **resumo final** + URL do PR + opções de validação/merge (§15.3).
4. Só mergear se a resposta for um “sim” inequívoco.
5. Deploy continua **separado** e só ocorre com pedido explícito (§14).

Não abrir o primeiro PR da Issue em `Done` (a automação GitHub regressaria para `In Progress`), salvo pedido explícito no chat — e aí restaurar `Done` na hora.

`Done` é o **estado final** do fluxo. Não existe status `Released`.

### 11.4 Release notes por PR

Com `releases.enabled: true` (padrão do método):

- **Quem faz:** o Technical Writer, na etapa `Document`.
- **Quando:** sempre que o PR da Issue tiver como destino a **branch de produção** definida em `git_policy_file`. A nota entra **no mesmo PR**, antes do merge.
- **Uma nota por PR**, não por Issue. Se várias Issues forem no mesmo PR, sai uma nota só, com os IDs do Linear no campo `issues:` do frontmatter.
- **Template:** `knowledge/00_meta/templates/template-release-notes.md`.
- **Destino:** `knowledge/releases/vX.Y.Z-YYYY-MM-DD.md`, mais uma linha no topo do índice `knowledge/releases/README.md`. Os caminhos seguem `releases.path`.
- **Versão (SemVer)**, a partir da última nota publicada:
  - PATCH por padrão;
  - MINOR quando houver funcionalidade visível ao usuário;
  - MAJOR quando houver breaking change.
  - Projeto sem nota anterior começa pela versão declarada em `git_policy_file`. Se não houver, começa em `v0.1.0` e registra uma Decisão Assumida.
- **Sem a nota, o PR para a branch de produção não está pronto.** O §15.3 só pergunta sobre o merge depois que a nota existe.
- Não há automação de CI; o critério é de processo.
- Com `releases.enabled: false`, o §11.4 não se aplica.

---

## 12. Technical Writer

O Technical Writer é responsável por documentação técnica interna.

Ele deve:

1. Ler a Issue no Linear.
2. Analisar o que foi alterado no código.
3. Verificar se alguma documentação permanente da base de conhecimento precisa ser atualizada:
   - Produto
   - Regras de negócio
   - Arquitetura
   - Módulos
   - Integrações
   - Padrões
4. Atualizar os arquivos `.md` relevantes no repositório **somente se** a mudança tiver impacto permanente (produto, regra, arquitetura, módulo, integração, padrão, ADR) — ver proporcionalidade (§15.5).
5. **Commitar** se houver alteração em `knowledge/` (§15.4) e **push** no PR já aberto da Issue (§15.6). Não abrir PR novo.
6. Gerar a release note quando §11.4 se aplicar (PR para a branch de produção).
7. Atualizar a Issue no Linear com:
   - Resultado (atualizado / nenhuma alteração)
   - Justificativa curta
   - Lista de arquivos **alterados** (não inventariar cada ajuste fino de UI)
8. Fazer handoff: com `roles.user_docs`, para o User Docs Writer; sem ele, para o orquestrador fechar em `Done`.

O Technical Writer não deve criar documentação temporária por issue. A etapa `Document` é obrigatória; **escrever** em `knowledge/` não é. Avaliar é obrigatório; escrever não é (§15.5).

O Technical Writer **não altera** o status da Issue para `In Progress`. Preserva `Document` enquanto atua (§11.1). Quem move para `Done` é o orquestrador após o User Docs Writer (ou após o TW, se o módulo estiver inativo).

---

## 13. User Docs Writer — módulo opcional

**Aplica-se se `roles.user_docs: true`.** O provedor vem de `user_docs.provider` (`mintlify` | `folder`).

O User Docs Writer é responsável pela documentação de usabilidade para o usuário final.

Ele deve:

1. Ler a Issue no Linear.
2. Avaliar se o usuário final precisa **aprender, encontrar ou fazer algo diferente** (§15.5). Ajuste visual fino (layout, alinhamento, truncate, empilhamento de elementos já descritos) **não** justifica atualizar docs de usuário.
3. Consultar a documentação atual conforme o provedor — só para verificar se alguma página **fica incorreta**.
4. Atualizar a documentação de usabilidade **somente se necessário**:
   - `provider: folder`: escreve em `user_docs.path` (padrão `knowledge/08_usabilidade/`) e faz **commit no PR já aberto da Issue**. Nunca abre PR novo.
   - `provider: mintlify` com `user_docs.repo` igual ao repositório da aplicação: mesma regra do `folder`.
   - `provider: mintlify` com `user_docs.repo` em **outro** repositório: segue o fluxo do provedor e registra o link no Linear. **Nunca** abre um segundo PR no repositório da aplicação.
5. Atualizar a Issue no Linear com:
   - Resultado (atualizado / nenhuma alteração)
   - Justificativa curta
   - Páginas **alteradas** e links (omitir inventário de polimento visual)
6. Handoff ao orquestrador para fechar em `Done` (§11.3).

O User Docs Writer **não altera** o status da Issue para `In Progress`. Preserva `Document` enquanto atua (§11.1). O orquestrador move para `Done` em seguida.

---

## 14. Deploy — módulo opcional

O deploy é um processo manual e **não possui status próprio** no Linear.

1. Só ocorre com **pedido explícito** no chat. Autorizar `Done` ou mergear o PR **não** é autorização de deploy.
2. O deploy é feito manualmente conforme processo definido pelo projeto.
3. Se a Issue já estiver publicada, isso deve ser observado pela **marcação** na Issue — não por um status `Released`.
4. Os agentes não devem executar deploy automaticamente.

---

## 15. Regras Gerais para Todos os Agentes

### Sempre fazer

- Usar Linear MCP para ler a Issue quando houver Issue associada.
- Registrar análises e decisões na própria Issue do Linear.
- Consultar a base de conhecimento antes de decidir.
- Respeitar o papel do agente invocado e a **Execução Contínua** (§15.2): ao concluir o papel, handoff ao próximo do pipeline (não pedir comando de avanço).
- Manter o histórico centralizado no Linear.
- Ser explícito sobre riscos, dúvidas e bloqueios.
- Diferenciar correção obrigatória de sugestão opcional.
- Seguir a política de decisões (§15.1): Decisão Assumida no padrão; Gate de Emergência só nos casos do §15.1 B (ou Gate de Decisão se `decision_policy: gate`).
- **Commitar** ao final de cada passo que alterar código ou `knowledge/` permanentes (§15.4), quando `commit_per_step` estiver ativo.
- Só retornar ao usuário no chat em: Gate de Emergência (ou Gate de Decisão com política `gate`), ou fechamento em `Done` (resumo + PR + merge).

### Nunca fazer

- Criar arquivos temporários por Issue no repositório.
- Duplicar histórico do Linear em arquivos `.md`.
- **Parar entre etapas** pedindo “ok”, “iniciar review”, “seguir para documentação” ou “concluir” — isso é proibido no pipeline contínuo.
- Pular etapa do pipeline quando o escopo exigir o papel (pular só papéis **sem escopo**, ex.: FE em Issue só-API).
- **Regredir** Issue de `Document` ou `Done` para `In Progress` por engano — nem ao atualizar descrição/comentário, nem por efeito colateral de PR/docs (restaurar na hora — §15.6). Regressão `Review` → `In Progress` **só** no loop automático de correções obrigatórias (§10.3).
- Passar `state` no MCP com tipo genérico (`started`) em vez do nome exato do status.
- Ignorar refinamentos já feitos por agentes anteriores.
- Implementar fora do escopo refinado sem sinalizar.
- Atualizar documentação permanente sem necessidade real (incluindo ajustes visuais finos — §15.5).
- Fazer deploy automaticamente.
- Mergear PR automaticamente ao mover para `Done`.
- Inventar decisão de produto, arquitetura, aceite, merge ou release no lugar do usuário quando for emergência (§15.1 B).
- Concluir a atuação com perguntas de emergência só registradas no Linear, sem perguntar no chat.
- Mover status Linear (isso é papel do orquestrador).

---

## 15.1 Decisões no fluxo contínuo

No modo contínuo, o padrão (`decision_policy: assumed`) é **não interromper o chat**. Ambiguidade se resolve com decisão assumida; o chat só para em emergência real.

### A) Decisão Assumida (padrão)

Quando houver dúvida mas for possível avançar com segurança:

1. Escolher a opção mais alinhada à KB, ao código existente, aos padrões e ao escopo já refinado.
2. Preferir a opção **conservadora** (menor escopo, sem breaking change, sem inventar produto).
3. Registrar na Issue:

```markdown
## Decisão Assumida — [Agente] — [data]

- **Dúvida:** …
- **Opção escolhida:** …
- **Alternativas descartadas:** …
- **Fundamento:** [KB / código / padrão / critério de aceite]
- **Impacto:** [escopo / aceite / implementação]
```

4. Continuar a etapa e o pipeline.

Dúvidas não bloqueantes (nitpick, follow-up, melhoria opcional) vão só na Issue, sem parar nada.

### B) Gate de Emergência (exceção rara)

Interromper o chat **somente** se for impossível continuar com segurança, por exemplo:

- Ação destrutiva irreversível ou perda de dados sem base clara
- Credencial/segredo/ambiente indispensável e ausente
- Conflito irreconciliável entre requisitos com impacto alto e sem base na KB
- Pedido explícito do usuário para pausar
- Loop de Review excedeu `review_loop_max` (§10.3)

**Não** é emergência: wording de UI, nome de campo, escolha entre duas abordagens equivalentes, “qual lib?”, detalhes cobertos por padrões do repo, escopo inferível da Issue + KB.

### Protocolo do Gate de Emergência

1. **Pare** a conclusão da etapa (handoff `bloqueado`).
2. Registre no Linear o progresso parcial + perguntas + handoff bloqueado.
3. Pergunte no chat de forma explícita, numerada e acionável.
4. Aguarde a resposta.
5. Atualize o Linear com a decisão.
6. Retome o pipeline contínuo até Done.

### Formato mínimo no chat (emergência)

```markdown
## Gate de Emergência — Issue [ID]

Não consigo continuar com segurança sem sua decisão.

### Contexto (1–3 linhas)
[por que isso é emergência, não ambiguidade comum]

### Perguntas
1. [pergunta objetiva] — opções: A) … / B) … / C) …

### O que já está pronto
- [etapas concluídas]
```

### Formato mínimo no Linear (após resposta)

```markdown
## Decisões do Usuário — [data]

- **Pergunta:** …
- **Decisão:** …
- **Impacto:** [escopo / aceite / abordagem / review / docs]
```

### Regras

- Chat durante o pipeline = só emergência ou Done (padrão `assumed`).
- Linear = persistir decisões assumidas, bloqueios e decisões do usuário.
- Não mova status (§16) enquanto houver Gate de Emergência sem resposta. No refinamento, a Issue permanece em `Todo`.
- Após a resposta, retomar e ir até Done na mesma sessão, se possível.

### Opção `decision_policy: gate`

Quando `ledger-flow.yml` definir `decision_policy: gate`, o projeto usa o **Gate de Decisão** no lugar da Decisão Assumida: toda dúvida bloqueante pausa no chat. O agente **não inventa** e **não conclui** a atuação até a resposta.

É bloqueante qualquer dúvida sem a qual a etapa atual não pode ser fechada com qualidade, por exemplo:

| Etapa | Exemplos de decisão bloqueante |
| --- | --- |
| Todo (Product Analyst) | Escopo, problema, comportamento esperado, personas, regras de negócio, critérios de aceite, classificação de impacto visual |
| Todo (UX/UI Designer) | Direção de jornada/layout que muda o aceite, padrão visual novo (nav, shell, tokens), conflito a11y vs. estética |
| Todo (Software Architect) | Trade-off técnico com impacto de produto, ADR necessário, dependência externa/config, migration arriscada |
| In Progress (Engineers) | Ambiguidade de escopo/contrato, regra indefinida, mudança fora do plano sem autorização |
| Review (Tech Lead) | Aceitar risco residual, exception a padrão, escopo vs. implementação, ADR pendente |
| Review (QA) | Comportamento esperado ambíguo, “aprovado com ressalvas”, ambiente/dados impossíveis de validar |
| Document (Writers) | Wording/promessa de produto, o que documentar vs. omitir, screenshot/conteúdo obrigatório ausente |

Dúvidas **não bloqueantes** (melhoria opcional, follow-up, nitpick) podem ir só na Issue, sem parar o fluxo.

**Protocolo do Gate de Decisão:**

1. **Pare** a conclusão da etapa (não marque handoff como `concluído`; não recomende/mova status para a próxima etapa).
2. **Registre no Linear** (via MCP) o progresso parcial + seção de perguntas bloqueantes + handoff com `Status: bloqueado` (ou `requer esclarecimento`).
3. **Pergunte no chat do Cursor** de forma explícita, numerada e acionável — este é o canal em que o usuário responde.
4. **Aguarde** a resposta do usuário no chat. Não continue a etapa como se a decisão já existisse.
5. **Após a resposta:** atualize o Linear com as decisões tomadas (o que foi decidido, por quem/quando no fluxo, impacto no escopo/aceite).
6. **Só então** conclua a análise/execução da etapa e faça o handoff definitivo.

Formato mínimo no chat:

```markdown
## Decisão necessária — Issue [ID]

Não consigo concluir [etapa/papel] sem sua decisão.

### Contexto (1–3 linhas)
[por que isso bloqueia]

### Perguntas
1. [pergunta objetiva] — opções: A) … / B) … / C) …
2. …

### Impacto se não decidir agora
- [o que fica parado]
```

Formato mínimo no Linear (após resposta): o mesmo bloco `## Decisões do Usuário — [data]` acima.

Regras da opção `gate`: Chat = obter a decisão. Linear = persistir bloqueio e decisão. Não encerre a atuação com “perguntas em aberto” só no Linear sem espelhar as perguntas no chat. Não mova status (§16) enquanto houver pergunta bloqueante sem resposta registrada. Após a resposta no chat: atualizar o Linear e **retomar o pipeline contínuo** até `Done`.

---

## 15.2 Execução Contínua (pipeline até Done)

### Princípio

Com um comando de início (ou retomada) no chat, o orquestrador executa **todas** as etapas aplicáveis até `Done`, na mesma sessão (ou na sequência de turnos após desbloqueio), **sem** pedir confirmação entre papéis/etapas.

```txt
Backlog → Todo
PA → UX/UI (se §8.3) → SA → In Progress → BE/FE (escopo)
  → Review (TL → [Engineers se TL obrigatórios] → QA)
  → [se obrigatórios do QA: In Progress → Engineers → Review → TL → QA]×≤review_loop_max
  → Document (TW → user-docs se ativo) → Done → resumo + PR no chat
```

Progresso intermediário: **só Linear** (seções + handoffs). Chat intermediário: **apenas** Gate de Emergência (ou Gate de Decisão, com `decision_policy: gate`). O modo pontual continua como exceção (resumo curto do papel pedido).

### Transições (automáticas no pipeline)

| Transição | Quando o orquestrador move |
| --- | --- |
| `Backlog` → `Todo` | Ao iniciar a Issue (antes do refinamento) |
| `Todo` → `In Progress` | Após PA + UX/UI (se §8.3) + SA, sem Gate de Emergência pendente; ou ao retomar `Todo` já refinada |
| `In Progress` → `Review` | Após Engineers aplicáveis concluírem + PR garantido |
| `Review` → `In Progress` | Automaticamente se houver correções **obrigatórias** do TL (antes do QA) ou do QA (§10.3) |
| `Review` → `Document` | Automaticamente se não houver obrigatórios pendentes após TL+QA |
| `Document` → `Done` | Após TW + user-docs (se ativo) avaliarem (§15.5 / §16) |
| Merge do PR | Nunca automático; pergunta no fechamento `Done` (§15.3) |
| Deploy | Nunca sem pedido explícito |

### Template de fechamento no chat (somente em Done)

```markdown
## Issue [ID] — Done

### Resumo
- [o que foi entregue — 3–8 bullets]
- Papéis executados: …
- Docs: atualizado / nenhuma alteração necessária

### PR
[url]

### Próximo passo (você)
1. **Validação manual** — revisar o PR / ambiente e apontar o que quiser
2. **Merge** — responda “sim” para eu mergear agora
3. **Manter PR aberto** — responda “não” (ou ignore o merge)

Deploy continua separado e só ocorre se você pedir explicitamente.
```

Handoff no Linear entre papéis: **Próximo agente recomendado** = próximo do pipeline (nunca “usuário no chat”), exceto Gate de Emergência (`bloqueado`) ou pós-`Done` (merge/deploy).

### Retomada inteligente

Se a Issue já estiver no meio do fluxo, **não** recomeçar do zero: ler Linear, detectar o que falta e continuar até `Done`.

---

## 15.3 Gate de merge e validação ao chegar em `Done`

Ao mover para `Done` pelo pipeline, o agente **não mergeia sozinho**. Entrega o resumo (§15.2) e aguarda.

1. Mover a Issue para `Done` (critérios do §16). Restaurar `Done` se a automação GitHub tiver regressado o status.
2. O PR **já deve estar aberto** desde `In Progress` (§15.6). Incluir a URL no resumo final.
3. Se o PR for para a branch de produção e `releases.enabled`, a release note (§11.4) **já deve existir** no PR antes de perguntar merge.
4. Oferecer no chat: validação manual **ou** confirmação de merge (template §15.2).
5. Só mergear com “sim” (ou equivalente inequívoco).
6. “Não”, silêncio ou resposta ambígua: Issue em `Done`, PR permanece aberto para o usuário validar/mergear quando quiser.
7. Se não houver PR: informar o **desvio** (Engineers deveriam ter aberto em `In Progress`) e **não** perguntar merge. **Não** abrir o PR nesta etapa, salvo pedido explícito no chat — e então abrir, reler e restaurar `Done` (§15.6).
8. Registrar no Linear a resposta (sim / não / sem PR / validação manual).

Chegar em `Done` e recusar o merge é válido. Confirmar merge também é válido. Nenhum dos dois autoriza deploy.

---

## 15.4 Commit por passo de execução

Toda atuação que **altera código** ou documentação permanente em `knowledge/` deve gerar **um commit** ao final daquele passo (quando `commit_per_step` estiver ativo):

- Backend Engineer (implementação ou correção)
- Frontend Engineer (implementação ou correção)
- Correções pós-review pelos Engineers
- Technical Writer (se alterar `knowledge/`)
- User Docs Writer (se `provider: folder` ou docs no mesmo repositório)

Regras:

- Seguir o padrão de mensagem definido em `git_policy_file` (padrão `knowledge/05_padroes/padroes-de-git.md`).
- Não agrupar passos de papéis diferentes no mesmo commit (BE e FE = commits separados).
- User Docs Writer com provedor externo segue o fluxo do provedor; não inventar commit neste repositório se a mudança não for aqui.
- Push da feature branch após cada commit de código/`knowledge/`.
- Abrir o **primeiro** PR da Issue ao final da atuação dos Engineers em `In Progress` (§15.6).
- **Merge** e **deploy** exigem confirmação/pedido no chat. `Done` é automático ao fim do pipeline (§15.2).

---

## 15.5 Proporcionalidade documental (ajustes finos)

A etapa `Document` é **obrigatória** no pipeline: Technical Writer e User Docs Writer (se ativo) **avaliam**. **Escrever** em `knowledge/` ou docs de usuário **não** é automático.

### Quando atualizar

Atualize documentação permanente somente se **pelo menos um** for verdadeiro:

1. A documentação existente **fica incorreta** sem a mudança (contrato, regra, jornada, permissão, limite, API, env var, módulo, fluxo).
2. O usuário final precisa **aprender, encontrar ou fazer algo diferente**.
3. Há decisão técnica/arquitetural **reutilizável** (padrão, ADR, convenção permanente).

### Quando não atualizar

O detalhe permanece **só no Linear**. Não atualize `knowledge/` nem docs de usuário para:

- Ajuste visual fino: alinhamento, espaçamento, truncate, z-index, touch target, empilhamento de elementos já descritos.
- Polimento de CSS/responsividade sem novo fluxo, tela, navegação ou comportamento contratual.
- Rearranjo de UI de elementos **já documentados** (ex.: reposicionar logo e título no cabeçalho) se jornada, ações e regras continuam iguais.
- Bugfix que faz o comportamento já documentado funcionar.
- Nitpick de review sem alterar significado de produto.

### Relato

- **Linear:** resultado + justificativa curta. Listar só arquivos/páginas **alterados**. Não inventariar polimento visual nem listar docs “por cobertura”.
- **Chat:** dizer se houve atualização. **Não** relatar item a item ajustes finos de UI. Só detalhar o que realmente mudou em `knowledge/` ou docs de usuário (impacto técnico ou de usabilidade).

---

## 15.6 PR da Issue (abrir em `In Progress`)

A integração GitHub do Linear, ao **abrir ou vincular** um PR à Issue, move o status para o *started* padrão do time — em geral, `In Progress`. Push em um PR **já vinculado** em geral não dispara de novo. Abrir o **primeiro** PR em `Review`, `Document` ou `Done` **regressa** indevidamente para `In Progress`.

Abrir PR **não** é merge e **não** é deploy. Não autoriza mudar a etapa Linear.

### Quando abrir e quando só atualizar

- **Abrir** o PR (`gh pr create` com `--base` conforme §15.7) ao final da atuação dos Engineers em `In Progress`, depois de commit + push. **Um PR por Issue.**
- **Atualizar** = `git push` na mesma branch. Não criar segundo PR.
- “Voltar ajustes” (Engineers de novo em `In Progress`): commit + push no PR existente; abrir só se ainda não houver PR (desvio).
- Technical Writer / User Docs Writer (mesmo repo), se commitarem em `Document`: **push no PR já aberto**. Não abrir PR novo nesta etapa.
- **Não** abrir o primeiro PR da Issue em `Review`, `Document` ou `Done`.

### Depois de `git push` ou `gh pr create`

1. Relê a Issue no Linear (`get_issue`).
2. Se o status saiu do esperado da etapa, o orquestrador restaura o **nome exato** e registra no Linear:
   - execução → `In Progress`
   - review → `Review`
   - documentação → `Document`
   - já concluída → `Done`
3. Nunca passar `state: "started"` (nem outro tipo genérico).

### Em `Done`

O PR já está aberto e atualizado. O Gate §15.3 pergunta só o **merge** (na base correta definida em §15.7).

---

## 15.7 Base do PR

A base da feature branch e do PR, e a branch de produção, são definidas em `git_policy_file` (padrão `knowledge/05_padroes/padroes-de-git.md`). Leia de lá. Se o arquivo não definir, use a branch padrão do repositório como base e como produção e registre uma Decisão Assumida.

---

## 16. Critérios para Mudar Status no Linear

As transições abaixo são feitas pelo orquestrador **no pipeline contínuo** (§15.2), sem comando de avanço entre etapas. Únicas pausas no chat: Gate de Emergência (§15.1; ou Gate de Decisão com `gate`) e confirmação de merge após `Done` (§15.3).

### Para mover para `Todo`

Permitido quando:

- A Issue foi **iniciada** (comando de início/retomada no chat, ou modo pontual “atuar como PA” sobre Issue em Backlog).

O orquestrador move `Backlog` → `Todo` e inicia o refinamento.

### Para mover de `Todo` para `In Progress`

Permitido quando:

- Product Analyst concluiu refinamento (e, se `roles.ux_ui`, **incluindo classificação de impacto visual** §8.3).
- UX/UI Designer concluiu spec ou skip justificado, **se** o módulo estiver ativo e o impacto for `menor` ou `maior` (omitido se `nenhum` ou módulo inativo).
- Software Architect concluiu análise técnica com handoff `concluído`.
- Não há Gate de Emergência pendente (se houve, foi resolvido via §15.1 e registrado no Linear).
- Critérios de aceite estão claros.
- Escopo e fora de escopo estão definidos.
- Riscos principais estão registrados.

Na retomada: se a Issue já estiver em `Todo` com PA e SA concluídos (handoff `concluído`) e sem Gate pendente, o orquestrador move para `In Progress` sem reexecutar o refinamento.

### Para mover para `In Progress` (loop de Review)

Também permitido quando há loop de correções obrigatórias a partir de `Review` (§10.3).

### Para aprovar Code Review (ainda em `Review`)

Permitido quando:

- Não há problemas obrigatórios pendentes.
- Código segue padrões do projeto.
- Segurança e performance foram consideradas.
- Testes relevantes existem ou a ausência foi justificada.

Aprovar o code review sozinho **não** move a Issue; o QA completa a etapa **somente após** o TL limpo. Com obrigatórios do TL → orquestrador devolve aos Engineers **antes do QA** (§10.1 / §10.3). Sem obrigatórios após TL+QA → orquestrador move para `Document`.

### Para aprovar QA (ainda em `Review`)

Permitido quando:

- Critérios de aceite foram validados.
- Fluxos principais passaram.
- Edge cases relevantes foram testados.
- Regressões críticas foram consideradas.
- Bugs bloqueantes foram resolvidos.

Aprovar QA **sem obrigatórios** → orquestrador move para `Document`. Com obrigatórios → loop §10.3 (Engineers → Review → TL → QA).

### Para mover para `Document`

Permitido quando:

- Code Review e QA da etapa `Review` foram concluídos sem correções obrigatórias pendentes (ou o usuário decidiu avançar via Gate de Emergência — registrar).
- Não há bugs bloqueantes abertos, salvo decisão explícita do usuário no chat (§15.1).

### Para permanecer em `Document` (enquanto Writers atuam)

Enquanto Technical Writer e/ou User Docs Writer estiverem atuando:

- Status permanece `Document`.
- Não mover para `In Progress` ao “iniciar” documentação, editar `knowledge/`, atualizar docs de usuário ou atualizar a Issue.
- Se detectar regressão indevida para `In Progress`, restaurar `Document` (§11.1).

### Para concluir Document e mover para `Done`

Permitido quando:

- Technical Writer avaliou documentação interna (e gerou release note se §11.4 se aplicar).
- User Docs Writer avaliou documentação de usabilidade, se `roles.user_docs`.
- Alterações necessárias foram feitas **ou** a avaliação registrou que nenhuma atualização permanente era necessária (§15.5).
- Caso nada tenha sido alterado, a justificativa foi registrada no Linear.
- A Issue ainda está (ou foi restaurada) em `Document` antes da transição para `Done`.

Após mover para `Done`, emitir resumo + pergunta de merge/validação (§15.3) no chat.

---

## 17. Handoff entre Agentes

Cada agente deve finalizar sua atuação indicando claramente o próximo passo do **pipeline**.

Formato recomendado:

```markdown
## Handoff

**Status:** [concluído / requer ajustes / bloqueado]

**Próximo agente recomendado:** [próximo papel do pipeline]

**Motivo:** [por que este é o próximo passo]

**Pontos de atenção:**
- [item 1]
- [item 2]
```

Cadeia típica: UX/UI Designer após Product Analyst **se** §8.3; Software Architect após PA (e UX/UI quando atuou); Engineers após SA/`In Progress`; Frontend após Backend (se houver UI); Tech Lead após Engineers; **Engineers de novo se o TL apontar obrigatórios** (antes do QA); QA após Tech Lead limpo; Engineers de novo se o QA apontar obrigatórios (TL revalida); Technical Writer após Review limpo; User Docs Writer após TW (se ativo); orquestrador → `Done` após Writers.

Quando o status for `bloqueado`, o próximo passo é **aguardar resposta do usuário no chat** (Gate de Emergência §15.1); após a resposta, retomar o pipeline.

---

## 18. Fonte de Verdade por Tipo de Informação

| Informação | Fonte de Verdade |
| --- | --- |
| Status da demanda | Linear |
| Histórico de refinamento | Linear |
| Histórico de review | Linear |
| Histórico de QA | Linear |
| Implementação | Git / código |
| Conhecimento permanente do produto | Repositório `knowledge/*.md` |
| Arquitetura permanente | Repositório `knowledge/*.md` |
| Regras de negócio permanentes | Repositório `knowledge/*.md` |
| Documentação de usabilidade | `user_docs` (módulo opcional §13) |
| Deploy | Processo do projeto (módulo opcional §14) |

---

## 19. Resumo Operacional

```
[comando único: iniciar desenvolvimento / desenvolver / continuar Issue]

Backlog (fila)
→ orquestrador move para Todo

Todo (refinamento)
→ Product Analyst (classifica impacto visual se roles.ux_ui)
→ UX/UI Designer, **somente se** módulo ativo e `menor` ou `maior` (§8.3)
→ Software Architect
→ orquestrador: Todo → In Progress (sem parar no chat)

In Progress
→ Backend Engineer / Frontend Engineer (só os aplicáveis)
→ commit + push por passo; abrir PR se ainda não houver (§15.6)
→ Review (mesma sessão)

Review
→ Tech Lead → (se obrigatórios TL: Engineers → Review → TL) → QA Analyst
→ se obrigatórios QA: In Progress → Engineers → Review → TL → QA (≤ review_loop_max)
→ se limpo: Document
→ se loop estourado: Gate de Emergência

Document
→ Technical Writer (knowledge/ se necessário; release note se §11.4)
→ User Docs Writer se roles.user_docs
→ Done (mesma sessão)

Done
→ resumo no chat + URL do PR
→ usuário: validação manual OU confirmar merge (sim/não)
→ merge só com confirmação

Única pausa intermediária: Gate de Emergência (§15.1); ou Gate de Decisão se decision_policy: gate

Deploy (manual, fora do status)
→ só com pedido explícito; processo do projeto; marcação na Issue indica se já está publicado
```

---

## 19.1 Templates no repositório

Os arquivos em `knowledge/00_meta/templates/` são **estruturas de texto**, não destinos de arquivo por demanda:

| Template | Destino do conteúdo |
| --- | --- |
| `template-refinamento.md` | Issue Linear (Product Analyst) |
| `optional/template-ux-ui.md` | Issue Linear (UX/UI Designer), se `roles.ux_ui` |
| `template-arquitetura-issue.md` | Issue Linear (Software Architect) |
| `template-qa-report.md` | Issue Linear (QA Analyst) |
| `template-release-notes.md` | `knowledge/releases/` (permanente) |
| `template-modulo.md` | `knowledge/04_modulos/` (permanente) |
| `template-adr.md` | `knowledge/07_decisoes-tecnicas/` (permanente) |

---

## 20. Impacto nos MDCs dos Agentes

A partir deste workflow, todos os MDCs devem seguir estas regras base:

### 20.1 Todo agente deve referenciar o workflow

Cada MDC deve incluir:

```md
Antes de atuar, leia:
- `knowledge/00_meta/linear-cursor-workflow.md`
- `knowledge/00_meta/mapa-de-agentes.md`
- MDC do papel em `.cursor/rules/`
```

### 20.2 Todo agente deve usar Linear como output primário

Em vez de criar arquivos em `knowledge/refinamentos/` (ou similar), o agente deve:

```md
Atualize a Issue no Linear via MCP com sua análise estruturada.
```

### 20.3 Nenhum agente deve criar arquivos temporários por Issue

Documentações permanentes só entram no repositório quando houver **impacto técnico ou de usabilidade reutilizável**:

- Atualizam base de conhecimento
- Atualizam módulos
- Atualizam regras permanentes
- Atualizam arquitetura
- Atualizam padrões
- Atualizam integrações
- Atualizam ADRs

Ajustes visuais finos e polimento de CSS **não** entram (workflow §15.5). A avaliação na etapa `Document` continua obrigatória.

### 20.4 Cada agente deve ter um bloco de “Atualização no Linear”

Exemplo:

```md
Ao concluir sua atuação, atualize a Issue no Linear via MCP com:
- Resumo do que foi analisado ou implementado
- Decisões tomadas
- Riscos ou problemas encontrados
- Próximo passo do pipeline (próximo agente)
```

### 20.5 Handoff vira parte obrigatória dos MDCs

Todo agente deve finalizar com:

```md
## Handoff
Status:
Próximo agente recomendado: [próximo do pipeline]
Pontos de atenção:
```

Não usar “usuário no chat” como próximo passo, exceto Gate de Emergência ou pós-`Done`. Os papéis **não** movem status.

### 20.6 Decisões e Gate nos MDCs

Todo MDC deve instruir o agente a:

```md
Ambiguidade resolvível:
1. Decisão Assumida (KB/código/padrões).
2. Registrar no Linear.
3. Continuar o pipeline.

Só se for Gate de Emergência (§15.1 B):
1. Não concluir a etapa.
2. Registrar bloqueio no Linear.
3. Perguntar no chat e aguardar.
4. Atualizar Linear e retomar até Done.

Se decision_policy: gate — toda dúvida bloqueante pausa no chat (Gate de Decisão, §15.1).
```

Detalhe: workflow §15.1.

### 20.7 Independência de produto

MDCs e templates do Ledger Flow **não** devem citar nome, domínio, tenant ou stack de um produto específico.

Stack, pastas de código, papéis de usuário e integrações vêm da KB e do código **do repositório atual** (`knowledge/03_arquitetura/`, `knowledge/05_padroes/`, `knowledge/06_integracoes/`). Se a KB ainda não existir, descreva o que o código mostra e registre a lacuna documental — não copie o contexto de outro projeto.

### 20.8 Execução Contínua, commit e merge nos MDCs

Todo MDC deve instruir o agente a:

```md
- Ao concluir o papel: handoff ao próximo do pipeline — não parar pedindo comando de avanço.
- Orquestrador move status conforme §15.2 / §16 (Backlog→Todo ao iniciar; Todo→In Progress após SA).
- Commitar cada passo que alterar código ou knowledge/.
- Push após o commit. Engineers: abrir o PR em In Progress se ainda não houver (um por Issue). Writers: só push no PR existente.
- Depois de push/PR: reler o Linear; o orquestrador restaura o status da etapa se a automação GitHub tiver regressado.
- Review: TL com obrigatórios devolve aos Engineers antes do QA; QA com obrigatórios devolve aos Engineers (TL revalida). Loop até review_loop_max; além disso Gate de Emergência (§10.3).
- Em Done: resumo + PR no chat; perguntar merge; só mergear com sim. Não abrir o primeiro PR em Done.
```

Detalhe: workflow §§15.2–15.4 e §15.6.

### 20.9 Proporcionalidade documental nos MDCs de Writers

Os MDCs de Technical Writer e User Docs Writer devem instruir:

```md
- Avaliar na etapa Document é obrigatório; escrever em knowledge/ ou docs de usuário não é.
- Atualizar só se a docs existente ficar incorreta, o usuário precisar fazer algo diferente, ou houver padrão/ADR permanente.
- Não documentar ajuste visual fino, polimento de CSS nem rearranjo de elementos já descritos.
- No Linear e no chat: resultado + justificativa curta; não inventariar polimento.
```

Detalhe: workflow §15.5.

### 20.10 Gate de UX/UI e rigor nos MDCs — módulo opcional

Os MDCs de Product Analyst, UX/UI Designer, Software Architect e Frontend Engineer devem instruir (quando `roles.ux_ui`):

```md
- UX/UI Designer não é obrigatório em toda Issue. Entra só com impacto visual no frontend que o usuário vê (workflow §8.3).
- Product Analyst classifica nenhum | menor | maior. Orquestrador e UX/UI podem corrigir com justificativa.
- menor = spec objetiva; maior = spec completa. Skip justificado vai ao SA sem inventar layout.
- Software Architect só começa depois do UX/UI quando o impacto for menor ou maior.
- Frontend Engineer segue a spec de UX quando ela existir.
- Com roles.ux_ui inativo: PA → SA direto; não classificar impacto visual.
```

Detalhe: workflow §8.3.
