# 0004 — Rate limit de criação por usuário/minuto

- **Status:** aceita
- **Data:** 2026-11-22
- **Contexto:** `DAILY_LIMIT` protege o custo no dia, mas não impede um pico de dezenas de jobs em
  segundos (toque repetido, script, retry). Cada job pode custar dinheiro no Kling e ocupar a GPU.
- **Decisão:** janela deslizante em memória de 60 s por usuário, aplicada em `POST /jobs` e em cada
  item de `POST /jobs/:id/repeat` (`RATE_JOBS_PER_MINUTE`, padrão 10; `0` desliga). Excesso devolve
  **429** com `Retry-After`; falha de criação devolve o slot; uso ≥ 50% emite log de alerta e a
  rejeição incrementa `videogen_rate_limit_rejected_total{route}`.
- **Consequências:** picos ficam controlados sem tocar no banco; o estado zera no restart (aceitável
  para instância única) e é por processo. Com múltiplas instâncias, migrar para um contador
  compartilhado (Redis/Postgres) ou um gateway.
