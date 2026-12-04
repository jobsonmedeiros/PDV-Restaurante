@echo off
cd /d "%~dp0.."
if not exist ".next\BUILD_ID" (
  echo Execute npm.cmd run build antes de iniciar.
  pause
  exit /b 1
)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0iniciar-pdv.ps1"
exit /b %errorlevel%
