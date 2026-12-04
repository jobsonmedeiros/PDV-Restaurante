@echo off
cd /d "%~dp0.."
node scripts\backup-diario.mjs
exit /b %errorlevel%
