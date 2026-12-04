$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
function Testar-Pdv {
  try { $resposta = Invoke-WebRequest 'http://localhost:3000/login' -UseBasicParsing -TimeoutSec 2; return $resposta.StatusCode -eq 200 } catch { return $false }
}
New-Item -ItemType Directory -Path '.dados' -Force | Out-Null
if (-not (Testar-Pdv)) {
  $node = (Get-Command node.exe).Source
  Start-Process -FilePath $node -ArgumentList 'node_modules/next/dist/bin/next', 'start', '--hostname', '0.0.0.0' -WorkingDirectory (Get-Location).Path -WindowStyle Hidden -RedirectStandardOutput '.dados/servidor.log' -RedirectStandardError '.dados/servidor-erro.log'
}
$limite = (Get-Date).AddSeconds(60)
while (-not (Testar-Pdv)) {
  if ((Get-Date) -gt $limite) { throw 'O PDV não respondeu. Confira .dados/servidor-erro.log e o PostgreSQL.' }
  Start-Sleep -Milliseconds 500
}
Start-Process 'http://localhost:3000/login'
