@echo off
setlocal
cd /d "%~dp0.."

curl -fsS http://localhost:3000/login >nul 2>&1
if errorlevel 1 (
  start "Kash Server" /min cmd /c "npm run start"
  timeout /t 3 /nobreak >nul
)

set "URL=http://localhost:3000/widget"
where msedge >nul 2>&1 && (start "" msedge --app=%URL% --window-size=420,680 & exit /b 0)
where chrome >nul 2>&1 && (start "" chrome --app=%URL% --window-size=420,680 & exit /b 0)
start "" "%URL%"
