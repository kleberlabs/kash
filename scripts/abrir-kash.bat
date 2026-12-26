@echo off
setlocal
cd /d "%~dp0.."

if not exist ".next\BUILD_ID" (
  echo Compilando Kash para producao...
  call npm run build
)

echo Iniciando Kash em http://localhost:3000 ...
start "Kash Server" cmd /k "npm run start"
timeout /t 3 /nobreak >nul
start "" "http://localhost:3000"
