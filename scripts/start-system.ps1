$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

Write-Host '=== ExamPrep: Starting Local System ===' -ForegroundColor Cyan

if (-not (Test-Path '.env')) {
    Write-Warning '.env not found. Copying from .env.example...'
    Copy-Item '.env.example' '.env'
}

docker info *> $null
if ($LASTEXITCODE -eq 0) {
    Write-Host 'Starting Docker services (Postgres & Valkey)...'
    docker compose up -d
} else {
    Write-Warning 'Docker Desktop is not running. Skipping local Postgres/Redis containers.'
}

foreach ($port in @(3000, 4000)) {
    Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue |
        ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }
}

Write-Host ''
Write-Host 'Student Portal : http://localhost:3000' -ForegroundColor Green
Write-Host 'Admin Console  : http://localhost:3000/admin' -ForegroundColor Green
Write-Host 'API Health     : http://localhost:4000/api/v1/health' -ForegroundColor Green
Write-Host 'Swagger Docs   : http://localhost:4000/api/docs' -ForegroundColor Green
Write-Host ''

pnpm dev
