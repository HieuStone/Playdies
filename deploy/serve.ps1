# Chay server o foreground (dung cho tac vu SYSTEM luc khoi dong may)
$root = Split-Path $PSScriptRoot -Parent
New-Item -ItemType Directory -Force "$root\logs" | Out-Null
$env:PORT='3010'; $env:TRUST_PROXY='1'; $env:COOKIE_SECURE='1'
Set-Location $root
& 'C:\Program Files\nodejs\node.exe' server/server.js *>> "$root\logs\server.log"
