@echo off
cd /d "%~dp0.."
node scripts/limpar-dados-teste.mjs --executar
if errorlevel 1 (
  echo A limpeza nao foi concluida. Confira a mensagem acima.
  pause
  exit /b 1
)
pause
