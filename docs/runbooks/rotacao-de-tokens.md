# Runbook: rotação de tokens e chaves

## O que existe

| Segredo | Onde | Efeito ao trocar |
|---|---|---|
| `APP_KEY` / `APP_KEYS` | `backend/.env` | invalida o app até atualizar a chave em **Ajustes** |
| `ADMIN_TOKEN` | `backend/.env` | invalida o painel/rotas `/admin` até reconectar |
| `FILES_SECRET` | `backend/.env` | invalida **todos** os links `/files` (inclusive compartilhados) |
| Conta de serviço FCM | `FIREBASE_SERVICE_ACCOUNT` | push para de sair até conta/JSON válidos |
| Chaves de provedor | `.env` (`KLING_*`, `ANTHROPIC_*`, etc.) | jobs novos falham; jobs já submetidos continuam no provedor |

## Rotacionar `APP_KEY`/`APP_KEYS`

1. Gere chaves longas: `openssl rand -hex 24` (uma por usuário).
2. Edite `backend/.env` (`APP_KEYS=alice:chaveNova,bob:chaveNova` ou `APP_KEY=...`).
3. Reinicie o backend (`PORT=3100`; ver runbook do túnel).
4. No app de cada usuário: **Ajustes → chave da API** e salve (reconecta).
5. Confira: `curl -H "X-App-Key: <nova>" localhost:3100/capabilities` (200) e a antiga (401).
6. Sem `FILES_SECRET` fixo, os links de vídeo existentes passam a falhar (a assinatura deriva das
   chaves); com `FILES_SECRET` definido, eles continuam válidos.

## Rotacionar `ADMIN_TOKEN`

1. Gere um token novo (48+ hex) e substitua a linha no `backend/.env`.
2. Reinicie o backend; as rotas `/admin/*` passam a exigir o novo valor.
3. No painel `/admin`, clique **Esquecer** e conecte com o token novo (o antigo fica inválido).
4. Confira: sem header → 401; com o novo → 200.

## Conta de serviço FCM

1. Gere uma chave nova no console GCP (IAM → contas de serviço → chaves).
2. Atualize `FIREBASE_SERVICE_ACCOUNT` (JSON inline ou caminho) e, se mudou, `FCM_PROJECT_ID`.
3. Reinicie; confira `GET /capabilities` → `"push": true`.
4. Teste um job até terminar e verifique a notificação; tokens mortos são removidos sozinhos no envio.

## Verificação final

```powershell
./scripts/check-stack.ps1
$tok = (Select-String '^ADMIN_TOKEN=' backend\.env).Line -replace '^ADMIN_TOKEN=',''
curl.exe -s -H "Authorization: Bearer $tok" http://127.0.0.1:3100/admin/worker/status
```

Nunca commite o `.env` (o `.gitignore` cobre) e prefira um gerenciador de segredos quando o deploy
sair desta máquina.
