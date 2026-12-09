@echo off
chcp 65001 >nul
setlocal

cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js is required. Install from https://nodejs.org
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo [ERROR] npm is required. Install Node.js from https://nodejs.org
  pause
  exit /b 1
)

if not exist ".env" (
  if exist ".env.example" (
    copy /y ".env.example" ".env" >nul
    echo [INFO] Created .env from .env.example
  )
)

if not "%~1"=="" (
  set "VITE_API_PROXY_TARGET=%~1"
  echo [INFO] API proxy target: %VITE_API_PROXY_TARGET%
)

if not exist "node_modules" (
  echo [INFO] Installing dependencies ^(npm install^)...
  call npm install
  if errorlevel 1 (
    echo [ERROR] npm install failed.
    pause
    exit /b 1
  )
)

echo [INFO] Starting SafeLog Admin Web on http://localhost:3000 ...
call npm run dev -- --host
endlocal
