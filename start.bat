@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>&1 || (
  echo Node.js 22.12 or newer is required.
  pause
  exit /b 1
)

node -e "const [a,b]=process.versions.node.split('.').map(Number); process.exit(a>22 || (a===22 && b>=12) ? 0 : 1)" >nul 2>&1
if errorlevel 1 (
  echo AniDL requires Node.js 22.12 or newer.
  node -v
  pause
  exit /b 1
)

if not exist node_modules (
  call npm ci || goto :error
)
if not exist tools\yt-dlp.exe (
  call npm run setup || goto :error
)
call npm run build || goto :error
call npm start
goto :eof

:error
echo.
echo AniDL stopped because setup or startup failed.
pause
exit /b 1
