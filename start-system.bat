@echo off
setlocal
cd /d "%~dp0"

echo ========================================
echo   ExamPrep - Starting Local System
echo ========================================

if not exist ".env" (
  echo [WARN] .env not found. Copying from .env.example...
  copy ".env.example" ".env" >nul
  echo [WARN] Please update .env with your Supabase credentials.
)

echo [1/3] Checking Docker services (Postgres & Valkey)...
docker info >nul 2>&1
if %ERRORLEVEL% EQU 0 (
  docker compose up -d
) else (
  echo [WARN] Docker Desktop is not running. Skipping local Postgres/Redis containers.
  echo        Start Docker Desktop if you need local Redis/Valkey for BullMQ jobs.
)

echo [2/3] Freeing ports 3000 and 4000 if occupied...
powershell -NoProfile -Command "3000,4000 | ForEach-Object { Get-NetTCPConnection -LocalPort $_ -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue } }"

echo [3/3] Starting web (:3000), api (:4000), and worker...
echo.
echo   Student Portal : http://localhost:3000
echo   Admin Console  : http://localhost:3000/admin
echo   API Health     : http://localhost:4000/api/v1/health
echo   Swagger Docs   : http://localhost:4000/api/docs
echo.
call pnpm dev
