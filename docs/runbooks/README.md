# Runbooks

Procedimentos operacionais para quando algo sai do normal. Cada runbook assume o deploy descrito em
[deployment.md](../deployment.md) (túnel ngrok + Caddy local; Docker Compose como alternativa).

| Runbook | Quando usar |
|---|---|
| [Túnel/backend fora](tunel-e-backend-fora.md) | app sem conexão, `/videogen/*` com 502, URL pública offline |
| [Backup e restore](backup-restore.md) | rodar/agendar backup, restaurar dados |
| [Worker travado](worker-travado.md) | jobs parados em `queued`/`running`, fila presa |
| [Rotação de tokens](rotacao-de-tokens.md) | trocar `APP_KEY`/`APP_KEYS`, `ADMIN_TOKEN`, FCM ou `FILES_SECRET` |

Regra geral: **primeiro diagnostique, depois mexa**. `scripts/check-stack.ps1` cobre a stack de deploy;
`/admin` (com `ADMIN_TOKEN`) cobre a fila.
