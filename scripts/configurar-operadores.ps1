$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
$nomeOperador = Read-Host 'Nome do gerente (Enter para Gerente)'
if ($nomeOperador) { $env:PDV_NOME_GERENTE = $nomeOperador }
$segredoOperador = Read-Host 'Escolha um PIN de 4 a 8 digitos' -AsSecureString
$ponteiroOperador = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($segredoOperador)
try {
  $env:PDV_PIN_GERENTE = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ponteiroOperador)
  & node --import ./scripts/registrar-typescript.mjs scripts/configurar-operadores.ts
  if ($LASTEXITCODE -ne 0) { throw 'A configuracao nao foi concluida.' }
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ponteiroOperador)
  Remove-Item Env:PDV_PIN_GERENTE -ErrorAction SilentlyContinue
  Remove-Item Env:PDV_NOME_GERENTE -ErrorAction SilentlyContinue
}
