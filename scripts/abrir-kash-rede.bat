@echo off
setlocal
cd /d "%~dp0.."

if not exist ".next\BUILD_ID" (
  echo Compilando Kash para producao...
  call npm run build
)

echo ==========================================
echo  Kash em rede local / Tailscale (porta 3000)
echo  Local: http://localhost:3000
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /i "IPv4"') do echo  IP:    http://%%a:3000
echo ==========================================
call npm run start:network
