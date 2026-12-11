---
type: index
secao: 00_meta
ultima_atualizacao: 2026-12-04
versao: "2.0.0"
tags: [meta, índice, workflow, ledger-flow]
---

# 00 · Meta — Ledger Flow

Documentação sobre **como o time e os agentes trabalham** no Ledger Flow — não sobre um produto específico.

Índice da KB do projeto: [`knowledge/README.md`](../README.md).

| Arquivo | Uso |
| --- | --- |
| [[00_meta/linear-cursor-workflow]] | Fonte de verdade do Ledger Flow |
| [[00_meta/mapa-de-agentes]] | Etapa Linear → agente → output |
| [[00_meta/templates/]] | Estruturas para colar na Issue / docs permanentes |

---

## Templates

| Template | Destino do conteúdo preenchido |
| --- | --- |
| `template-refinamento.md` | **Issue Linear** (Product Analyst) |
| `template-arquitetura-issue.md` | **Issue Linear** (Software Architect) |
| `template-qa-report.md` | **Issue Linear** (QA Analyst) |
| `optional/template-ux-ui.md` | **Issue Linear** (UX/UI Designer), se `roles.ux_ui` |
| `template-release-notes.md` | `knowledge/releases/` (artefato permanente de release) |
| `template-modulo.md` | `knowledge/04_modulos/[nome].md` (KB permanente) |
| `template-adr.md` | `knowledge/07_decisoes-tecnicas/` (KB permanente) |

Regra: templates de **demanda** → Linear. Templates de **conhecimento permanente** → `knowledge/`.

---

## Leitura obrigatória para agentes

1. [`linear-cursor-workflow.md`](linear-cursor-workflow.md)
2. [`mapa-de-agentes.md`](mapa-de-agentes.md)
3. MDC do papel em `.cursor/rules/`
