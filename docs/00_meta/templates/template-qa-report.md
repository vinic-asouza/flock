---
type: template-linear
agente: QA Analyst
destino: Issue Linear via MCP
versao: "2.0.0"
ultima_atualizacao: 2026-12-04
---

# Template — Relatório de QA (Linear)

> **Não salve este conteúdo como arquivo no repositório.**  
> Publique na **Issue do Linear** após Code Review aprovado.  
> Critérios de aceite: seção do Product Analyst na mesma Issue.

```markdown
## QA Analyst — Validação Funcional

### Resumo
_Resultado geral: aprovado / aprovado com ressalvas / reprovado._

### Escopo do Teste
**Critérios de aceite:** ler seção Product Analyst na Issue.

#### Incluído
- 

#### Fora de escopo
- 

### Ambiente
| Item | Valor |
| --- | --- |
| Ambiente | development / staging |
| Branch | |
| Backend URL | |
| Frontend URL | |
| Papéis / perfis usados | _(os do projeto — ver `knowledge/01_produto/` e `knowledge/03_arquitetura/seguranca.md`)_ |
| Tenant / contexto isolado | _(se o produto for multi-tenant)_ |

### Casos de Teste
| ID | Cenário | Resultado Esperado | Resultado Obtido | Status |
| --- | --- | --- | --- | --- |
| TC-001 | | | | Passou / Falhou / Parcial / Pulado |

### Edge Cases
| Edge case | Resultado | Observação |
| --- | --- | --- |
| Campos vazios | | |
| Role inadequada | | |
| Isolamento entre tenants / contas _(se aplicável)_ | | |
| Payload inválido | | |

### Bugs Encontrados
| Severidade | Descrição | Bloqueante? |
| --- | --- | --- |
| | | Sim / Não |

### Correções obrigatórias
- [nenhuma / listar]

### Sugestões opcionais
- [nenhuma / listar]

### Regressão
- Fluxos críticos considerados:
- 

### Evidências
- _(links, screenshots, logs — anexos no Linear)_

### Status
aprovado | aprovado com ressalvas | requer ajustes

### Próximo Passo
Document · ou retorno aos Engineers (In Progress)

## Handoff
**Status:** concluído | requer ajustes | bloqueado
**Próximo agente recomendado:** Technical Writer / User Docs Writer (se ativo) / Backend Engineer / Frontend Engineer
**Motivo:**
**Pontos de atenção:**
- 
```
