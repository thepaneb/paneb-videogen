# Runbook: túnel ou backend fora

## Sintomas

- App Android: "Sem conexão com a API" / 502.
- `https://<dominio>/videogen/healthz` retorna 502 ou página "endpoint is offline" do ngrok.
- `scripts/check-stack.ps1` falha em uma das camadas.

## Diagnóstico (1 comando)

```powershell
./scripts/check-stack.ps1
```

Ele testa backend `:3100`, Caddy `:8090/videogen` e a URL pública (lida de `tunnel-api.url.txt`).
Para ver o dono de cada porta:

```powershell
Get-NetTCPConnection -LocalPort 3000,3100,8090 -State Listen -ErrorAction SilentlyContinue |
  ForEach-Object { $p = Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue; "$($_.LocalPort) -> $($p.ProcessName)" }
```

## Correção rápida

```powershell
./scripts/check-stack.ps1 -Fix
```

Sobe somente o que estiver caído: backend (`PORT=3100`), Caddy (`Caddyfile.tunel`) e ngrok
(`http 8090 --url=<domínio fixo>`). Não altera `.env` nem o Caddyfile.

### Manual (se `-Fix` não puder ser usado)

```powershell
# backend
$env:PORT="3100"
Start-Process node -ArgumentList "--import","tsx","src/server.ts" -WorkingDirectory "$PWD\backend" `
  -WindowStyle Hidden -RedirectStandardOutput "$PWD\backend\server-3100.log" -RedirectStandardError "$PWD\backend\server-3100.err"

# Caddy
D:\tools\caddy.exe run --config Caddyfile.tunel

# ngrok (use o mesmo domínio de tunnel-api.url.txt)
ngrok http 8090 --url=graceful-fragrance-extrovert.ngrok-free.dev
```

## Detalhes por camada

| Camada | Teste | Se falhar |
|---|---|---|
| backend | `curl http://127.0.0.1:3100/healthz` | ver `backend/server-3100.err` e `.log`; porta 3000 é de outro app local, não use |
| Caddy | `curl http://127.0.0.1:8090/videogen/healthz` | conferir `curl http://127.0.0.1:2019/config/`; reiniciar com `Caddyfile.tunel` |
| ngrok | `curl https://<dominio>/videogen/healthz` | processo `ngrok` vivo? mesmo `--url`? sem túnel extra no plano free |
| público | URL do arquivo `tunnel-api.url.txt` | se o domínio mudou, atualizar o arquivo e o app (`Ajustes`) |

- O vigia (`scripts/watch-tunnel.ps1`, tarefa **VideoGen Tunnel Watch**, a cada 5 min) reinicia Caddy ou
  ngrok quando a origem está de pé e só alerta quando é o backend/Persona que caiu.
- `cloudflared` (`tunnel-apk.url.txt`) só cobre a origem `:8080`; se ela estiver fora, o túnel não é o problema.
- Depois de corrigir, rode `./scripts/check-stack.ps1` de novo e confirme `stack: OK`.
