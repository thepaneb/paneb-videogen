# 0001 — SSE para eventos de job

- **Status:** aceita
- **Data:** 2026-11-22
- **Contexto:** o app atualiza o histórico a cada 4 s (30 s quando ocioso) e o `progress`/`etaSec` é
  estimado no servidor. Isso funciona, mas gera tráfego constante e atrasa a percepção de conclusão —
  especialmente no ComfyUI, que leva minutos. WebSocket exigiria mais estado/negociação no app Android
  e no proxy; SSE é HTTP puro, com reconexão simples e suporte nos proxies atuais (ngrok/Caddy).
- **Decisão:** expor `GET /jobs/:id/events` como SSE (`text/event-stream`), com o estado atual no
  abertura e um evento a cada mudança de `updatedAt`; o cliente fecha e refaz `GET /jobs/:id` se cair.
  Sem mudança de modelo/SQLite e sem nova dependência.
- **Consequências:** o app pode trocar polling por stream quando quiser (o polling continua válido);
  a rota é autenticada por `X-App-Key` e isolada por dono; o servidor mantém um `setInterval` por
  conexão (1,5 s) — aceitável para uso pessoal, mas com muitas conexões o próximo passo seria um
  hub de eventos no worker (e aí sim WebSocket/Postgres `LISTEN`).
