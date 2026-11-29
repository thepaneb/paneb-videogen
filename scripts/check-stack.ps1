<#
.SYNOPSIS
  Checa a stack de deploy: backend (:3100) -> Caddy (:8090) -> URL pública do túnel.
.DESCRIPTION
  Uso: ./scripts/check-stack.ps1 [-Fix] [-TimeoutSec 10]
  -Fix sobe o que estiver caído (backend, Caddy, ngrok) antes de checar.
  Exit code 0 = todas as camadas ok; 1 = alguma falhou.
#>
param(
    [switch]$Fix,
    [int]$TimeoutSec = 10
)

$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent
$backendUrl = "http://127.0.0.1:3100/healthz"
$proxyUrl = "http://127.0.0.1:8090/videogen/healthz"
$urlFile = Join-Path $root "tunnel-api.url.txt"
$publicBase = if (Test-Path $urlFile) { (Get-Content $urlFile -TotalCount 1).Trim().TrimEnd('/') } else { "" }
$publicUrl = if ($publicBase) { "$publicBase/healthz" } else { "" }
$domain = if ($publicBase) { ([uri]$publicBase).Host } else { $env:NGROK_DOMAIN }
$caddy = if ($env:CADDY_BIN) { $env:CADDY_BIN } else { "D:\tools\caddy.exe" }
$ngrok = if ($env:NGROK_BIN) { $env:NGROK_BIN } else { "ngrok" }

function Test-Health([string]$name, [string]$url) {
    if (-not $url) { Write-Output "[SKIP] $name (sem URL configurada)"; return $false }
    try {
        $r = Invoke-WebRequest -Uri $url -TimeoutSec $TimeoutSec -UseBasicParsing -Headers @{ "User-Agent" = "VideoGen-stack/1.0" }
        $ok = $r.StatusCode -eq 200 -and $r.Content -match '"ok"\s*:\s*true'
        if ($ok) { Write-Output "[OK]   $name -> $url" } else { Write-Output "[FAIL] $name -> $url (HTTP $($r.StatusCode))" }
        return $ok
    } catch {
        Write-Output "[FAIL] $name -> $url ($($_.Exception.Message))"
        return $false
    }
}

function Test-Down([string]$url) {
    try {
        $r = Invoke-WebRequest -Uri $url -TimeoutSec $TimeoutSec -UseBasicParsing -Headers @{ "User-Agent" = "VideoGen-stack/1.0" }
        return -not ($r.StatusCode -eq 200 -and $r.Content -match '"ok"\s*:\s*true')
    } catch { return $true }
}

if ($Fix) {
    Write-Output "== -Fix: subindo o que estiver caído =="
    if (Test-Down $backendUrl) {
        Write-Output "backend: subindo em :3100"
        $env:PORT = "3100"
        Start-Process node -ArgumentList "--import", "tsx", "src/server.ts" -WorkingDirectory "$root\backend" -WindowStyle Hidden `
            -RedirectStandardOutput "$root\backend\server-3100.log" -RedirectStandardError "$root\backend\server-3100.err"
        Remove-Item Env:PORT
        for ($i = 0; $i -lt 40; $i++) { if (-not (Test-Down $backendUrl)) { break }; Start-Sleep -Milliseconds 500 }
    }
    if (-not (Get-NetTCPConnection -LocalPort 8090 -State Listen -ErrorAction SilentlyContinue)) {
        if (Test-Path $caddy) {
            Write-Output "caddy: subindo :8090"
            Start-Process $caddy -ArgumentList "run", "--config", (Join-Path $root "Caddyfile.tunel") -WorkingDirectory $root -WindowStyle Hidden
        } else { Write-Output "caddy: binário não encontrado ($caddy)" }
    }
    if (-not (Get-Process -Name ngrok -ErrorAction SilentlyContinue) -and $domain) {
        Write-Output "ngrok: subindo para :8090 ($domain)"
        Start-Process $ngrok -ArgumentList "http", "8090", "--url=$domain" -WindowStyle Hidden
    }
    Start-Sleep -Seconds 3
}

Write-Output "== checagem =="
$ok = @()
$ok += Test-Health "backend  :3100" $backendUrl
$ok += Test-Health "caddy    :8090/videogen" $proxyUrl
$ok += Test-Health "publico  tunel" $publicUrl

if ($ok -contains $false) { Write-Output "stack: FALHA"; exit 1 }
Write-Output "stack: OK"
exit 0
