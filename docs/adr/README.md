# ADRs — Architecture Decision Records

Decisões grandes, uma por arquivo, no formato **contexto → decisão → consequências**. Curtas e imutáveis:
se a decisão mudar, crie uma ADR nova que substitui a anterior (não edite a história).

| # | Decisão | Status |
|---|---|---|
| [0001](0001-sse-para-eventos-do-job.md) | SSE para eventos de job (em vez de só polling) | aceita |
| [0002](0002-provedor-agregador-configuravel.md) | Provedor agregador genérico configurável por ambiente | aceita |
| [0003](0003-pool-de-workers.md) | Pool de workers com `WORKER_CONCURRENCY` | aceita |
| [0004](0004-rate-limit-de-criacao.md) | Rate limit de criação por usuário/minuto | aceita |
| [0005](0005-admin-token-e-control-plane.md) | `ADMIN_TOKEN` e control plane do worker | aceita |

Formato sugerido:

```md
# NNNN — Título

- **Status:** aceita | substituída por NNNN | descontinuada
- **Data:** AAAA-MM-DD
- **Contexto:** o problema e as restrições reais (custo, hardware, operação).
- **Decisão:** o que foi escolhido e o que ficou de fora.
- **Consequências:** o que ganhamos, o que perdemos, o que precisa ser vigiado.
```
