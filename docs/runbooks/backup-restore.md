# Runbook: backup e restore

> Verificado em **2026-11-28**.

## O que entra no backup

Uma pasta `backups/videogen-AAAAMMDD-HHMMSS/` com:

- `videogen.db` — SQLite consistente, gerado com `VACUUM INTO` (funciona com o servidor rodando);
- `inputs/` — imagens de entrada dos jobs (necessárias para repetir/ajustar);
- `videos/` — MP4s servidos por `/files` (pule com `--skip-videos` se o storage já é replicado);
- `manifest.json` — contagens e tamanhos no momento do backup;
- `backups/audit.jsonl` — trilha de auditoria (uma linha por backup).

Rotação: mantém os `--keep` (padrão 7) backups mais recentes; o resto é apagado.

## Rodar manualmente

```powershell
cd backend
node --import tsx scripts/backup.ts --out ..\backups --keep 7 --verify
```

`--verify` restaura o banco do backup, roda `PRAGMA integrity_check` e compara a contagem de jobs com o banco vivo.
Falha alto (exit 1) se o dump não abrir ou divergir.

## Agendar (Windows)

```powershell
./scripts/install-backup-task.ps1              # diário 03:15; verify domingo 04:15
./scripts/install-backup-task.ps1 -Keep 14     # retenção maior
./scripts/install-backup-task.ps1 -Remove      # remove as duas tarefas
```

Conferir: `Get-ScheduledTask -TaskName 'VideoGen Backup*'` e `Get-Content backups\audit.jsonl -Tail 5`.

## Restore

1. Pare o servidor (o `SIGTERM`/Ctrl+C encerra limpo).
2. Guarde o estado atual (por segurança): `Move-Item backend\data backend\data.old`.
3. Restaure o backup escolhido:
   ```powershell
   Copy-Item backups\videogen-AAAAMMDD-HHMMSS\* backend\data\ -Recurse
   ```
   O `data/` restaurado precisa de `videogen.db`, `inputs/` e `videos/` na mesma estrutura do original.
4. Suba o servidor e confira: `GET /healthz`, `GET /capabilities` (com `X-App-Key`) e `GET /jobs`.
5. Rode `node --import tsx scripts/backup.ts --out ..\backups --verify` de novo para validar a cópia restaurada.
6. Só apague `backend\data.old` depois de confirmar que os jobs/vídeos abrem no app.

## Notas

- Backup no mesmo disco **não** protege contra perda de hardware: copie `backups/` para outro disco/NAS/nuvem.
- O `.env` (chaves/FCM) não entra no backup; guarde-o separado.
- Se o banco estiver em uso intenso, o `busy_timeout` de 5 s evita falha por lock; em caso de erro recorrente, rode o backup fora do horário de geração.
