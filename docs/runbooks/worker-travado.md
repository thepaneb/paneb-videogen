# Runbook: worker travado ou fila presa

## Sintomas

- Job fica em `queued`/`running` muito além do normal (`etaSec` estourou).
- `GET /admin/worker/status` mostra `stuck` com um ou mais jobs.
- ComfyUI sem progresso ou fila parada no próprio ComfyUI.

## Diagnóstico

```powershell
$tok = (Select-String '^ADMIN_TOKEN=' backend\.env).Line -replace '^ADMIN_TOKEN=',''
curl.exe -s -H "Authorization: Bearer $tok" http://127.0.0.1:3100/admin/worker/status
```

Campos: `paused` (tick automático), `depth` (ativos), `inFlight` (avançando agora) e `stuck`
(sem `updatedAt` há mais de `WORKER_STUCK_MIN`, padrão 10 min).

Também valem:

- `GET /admin/stats?days=1` — p95 alto e taxa de falha por provedor.
- `GET /metrics` (com `METRICS_TOKEN`) — `videogen_jobs_active`, `provider_errors_total`.
- Logs do backend (`backend/server-3100.log`): `erro ao consultar provedor`, `download falhou`,
  `worker travado: rodada excedeu 180s`.

## Ações (da menos para a mais invasiva)

1. **Rodar uma rodada agora** (não mexe no tick automático; vale mesmo pausado):
   ```powershell
   curl.exe -s -X POST -H "Authorization: Bearer $tok" http://127.0.0.1:3100/admin/worker/run-now
   ```
2. **Pausar durante manutenção** (o provedor continua executando; só o poll para):
   ```powershell
   curl.exe -s -X POST -H "Authorization: Bearer $tok" http://127.0.0.1:3100/admin/worker/pause
   curl.exe -s -X POST -H "Authorization: Bearer $tok" http://127.0.0.1:3100/admin/worker/resume
   ```
3. **Cancelar o job** (provedor com `cancel`; ComfyUI remove da fila/interrompe):
   ```powershell
   curl.exe -s -X POST -H "X-App-Key: <chave>" http://127.0.0.1:3100/jobs/<id>/cancel
   ```
4. **ComfyUI travado de verdade:** verificar `http://127.0.0.1:8188/queue`; reiniciar o ComfyUI se a
   fila não andar. O worker marca `failed` após 5 erros seguidos de poll ou `JOB_TIMEOUT_MIN` (15 min).
5. **Reiniciar o backend** (último caso; jobs ativos são retomados no próximo start):
   pare o `node --import tsx src/server.ts` e suba de novo com `PORT=3100` (ver runbook do túnel).

## Depois

- `stuck` deve esvaziar; `depth` volta ao normal.
- Se o mesmo provedor repetir: olhar `videogen_provider_errors_total` e o guia do provedor; timeout menor
  (`JOB_TIMEOUT_MIN`) ou `WORKER_CONCURRENCY` maior podem ser ajustados no `.env`.
