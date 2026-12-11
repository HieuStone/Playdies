# Chay cloudflared trong vong lap: tu chay lai neu rot mang/loi luc khoi dong
$root = Split-Path $PSScriptRoot -Parent
New-Item -ItemType Directory -Force "$root\logs" | Out-Null
while ($true) {
  & 'C:\Program Files (x86)\cloudflared\cloudflared.exe' tunnel --no-autoupdate --config 'C:\Users\Hieu\.cloudflared\config.yml' --logfile "$root\logs\tunnel.log" run playdies
  Start-Sleep 15
}
