# CHAY VOI QUYEN ADMIN: tao 3 tac vu SYSTEM chay luc bat may (khong can dang nhap)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$cf = 'C:\Program Files (x86)\cloudflared\cloudflared.exe'
$cfg = 'C:\Users\Hieu\.cloudflared\config.yml'
foreach ($n in 'Playdies-Server','Playdies-Tunnel','Playdies-Backup') { Unregister-ScheduledTask $n -Confirm:$false -ErrorAction SilentlyContinue }
Get-CimInstance Win32_Process -Filter "Name='cloudflared.exe' OR Name='node.exe'" | ? { $_.CommandLine -match 'playdies|server/server.js|server\\server.js' } | % { Stop-Process -Id $_.ProcessId -Force }
$pr = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
$st = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero)
$boot = New-ScheduledTaskTrigger -AtStartup
Register-ScheduledTask Playdies-Server -Principal $pr -Settings $st -Trigger $boot -Action (New-ScheduledTaskAction -Execute powershell.exe -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$root\deploy\serve.ps1`"") | Out-Null
Register-ScheduledTask Playdies-Tunnel -Principal $pr -Settings $st -Trigger $boot -Action (New-ScheduledTaskAction -Execute powershell.exe -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$root\deploy\tunnel.ps1`"") | Out-Null
Register-ScheduledTask Playdies-Backup -Principal $pr -Settings (New-ScheduledTaskSettingsSet -StartWhenAvailable) -Trigger (New-ScheduledTaskTrigger -Daily -At 3am) -Action (New-ScheduledTaskAction -Execute powershell.exe -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$root\deploy\backup.ps1`"") | Out-Null
Start-ScheduledTask Playdies-Server; Start-Sleep 4; Start-ScheduledTask Playdies-Tunnel

