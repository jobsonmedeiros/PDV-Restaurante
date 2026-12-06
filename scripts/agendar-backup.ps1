param([string]$Horario = '18:00')
$ErrorActionPreference = 'Stop'
$raizProjeto = Split-Path -Parent $PSScriptRoot
$nodeBackup = (Get-Command node.exe).Source
$argumentosBackup = '"' + (Join-Path $PSScriptRoot 'backup-diario.mjs') + '"'
$acaoBackup = New-ScheduledTaskAction -Execute $nodeBackup -Argument $argumentosBackup -WorkingDirectory $raizProjeto
$gatilhoBackup = New-ScheduledTaskTrigger -Daily -At $Horario
$configuracaoBackup = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
Register-ScheduledTask -TaskName 'RestauranteBessa-BackupDiario' -Action $acaoBackup -Trigger $gatilhoBackup -Settings $configuracaoBackup -Description 'Backup diario do PostgreSQL do Restaurante Bessa' -Force | Out-Null
Write-Output ('Backup diario agendado para ' + $Horario + '. O usuario deve estar conectado ao Windows.')
