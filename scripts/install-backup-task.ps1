<#
.SYNOPSIS
  Instala (ou remove) as tarefas agendadas de backup do VideoGen.
.DESCRIPTION
  Uso:
    ./scripts/install-backup-task.ps1                 # diário 03:15 + verify domingo 04:15
    ./scripts/install-backup-task.ps1 -At "02:30" -Keep 14
    ./scripts/install-backup-task.ps1 -Remove
  Roda como o usuário atual (RunLevel Limited; sem elevação). O backup grava em
  <repo>/backups (fora do Git) e o log de auditoria fica em backups/audit.jsonl.
#>
param(
    [string]$At = "03:15",
    [int]$Keep = 7,
    [switch]$Remove
)

$ErrorActionPreference = "Stop"
$repo = Split-Path $PSScriptRoot -Parent
$daily = "VideoGen Backup"
$weekly = "VideoGen Backup Verify"

if ($Remove) {
    foreach ($name in @($daily, $weekly)) {
        $t = Get-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue
        if ($t) { Unregister-ScheduledTask -TaskName $name -Confirm:$false }
        Write-Output "removida: $name"
    }
    return
}

function New-Task([string]$name, [string]$extraArgs, $trigger, [string]$description) {
    $cmd = "Set-Location '$repo\backend'; node --import tsx scripts/backup.ts --out '$repo\backups' --keep $Keep $extraArgs"
    $action = New-ScheduledTaskAction -Execute "powershell.exe" `
        -Argument "-NoProfile -ExecutionPolicy Bypass -Command `"$cmd`""
    $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -DontStopOnIdleEnd `
        -ExecutionTimeLimit (New-TimeSpan -Hours 2)
    Register-ScheduledTask -TaskName $name -Action $action -Trigger $trigger `
        -Settings $settings -RunLevel Limited -Description $description | Out-Null
    Write-Output "agendada: $name"
}

New-Task $daily "" (New-ScheduledTaskTrigger -Daily -At $At) "Backup diário do VideoGen (SQLite + inputs + vídeos)"
New-Task $weekly "--verify" (New-ScheduledTaskTrigger -Weekly -DaysOfWeek Sunday -At "04:15") "Backup com verificação (restore em banco scratch) do VideoGen"

Write-Output "OK. Conferir: Get-ScheduledTask -TaskName 'VideoGen Backup*'"
Write-Output "Rodar agora: cd backend; node --import tsx scripts/backup.ts --out ..\backups --verify"
