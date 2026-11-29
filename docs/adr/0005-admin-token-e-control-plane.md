# 0005 — `ADMIN_TOKEN` e control plane do worker

- **Status:** aceita
- **Data:** 2026-11-22
- **Contexto:** operar o worker exigia reiniciar o processo para destravar uma fila; não havia como
  pausar durante manutenção nem ver o que estava travado. As chaves de usuário (`X-App-Key`) isolam
  jobs, mas não deveriam dar poder de operação.
- **Decisão:** rotas `/admin/*` autenticadas por `Authorization: Bearer ADMIN_TOKEN` (sem o token no
  ambiente, respondem 404 — mesmo padrão do `/metrics`): `worker/status`, `pause`, `resume`, `run-now`,
  `stats` e o painel HTML `GET /admin`. Métrica `videogen_worker_admin_total{action}`; travados usam
  `WORKER_STUCK_MIN` (padrão 10 min).
- **Consequências:** operação sem reinício e visibilidade de fila/latência; o token é estático e único
  (rotacione no `.env` + restart) e o painel guarda o token no `localStorage` do navegador — adequado
  para uso pessoal/rede confiável; para público, o caminho é login/OAuth (roadmap).
