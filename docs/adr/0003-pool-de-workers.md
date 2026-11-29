# 0003 — Pool de workers com `WORKER_CONCURRENCY`

- **Status:** aceita
- **Data:** 2026-11-22
- **Contexto:** o worker avançava os jobs um a um (`for (const j of listActive()) await advance(j)`):
  um job com download lento atrasava o poll de todos os outros, e o app ficava com ETA otimista.
  O ComfyUI serializa a execução de qualquer forma, mas Kling/agregadores podem rodar em paralelo.
- **Decisão:** pool por rodada limitado por `WORKER_CONCURRENCY` (padrão 2), mantendo uma passada de
  4 s, o watchdog de 180 s e a limpeza por rodada. Slots são reservados em memória (`inFlight`) e a
  rodada espera `Promise.allSettled` do lote.
- **Consequências:** melhor latência e menos head-of-line blocking; o worker não abre duas rodadas ao
  mesmo tempo (o watchdog destrava em 180 s); o limite é por processo — múltiplas instâncias exigiriam
  claims/leases no banco (fora do escopo de uma instância única).
