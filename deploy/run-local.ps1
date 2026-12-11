# Chay server production (an cua so). Dung: powershell -File deploy\run-local.ps1
$root = Split-Path $PSScriptRoot -Parent
New-Item -ItemType Directory -Force "$root\logs" | Out-Null
$env:PORT='3010'; $env:TRUST_PROXY='1'; $env:COOKIE_SECURE='1'
Start-Process node -ArgumentList 'server/server.js' -WorkingDirectory $root -WindowStyle Hidden `
  -RedirectStandardOutput "$root\logs\server.log" -RedirectStandardError "$root\logs\server.err.log"
