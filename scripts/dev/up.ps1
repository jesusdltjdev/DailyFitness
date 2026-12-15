# Starts Postgres (Docker), the API and the web app with local defaults. Twin of up.sh.
# Ctrl+C (or closing the script) stops API and web; the DB container keeps running (docker compose down).
$ErrorActionPreference = 'Continue'
$root = Split-Path (Split-Path $PSScriptRoot)
Set-Location $root
function Get-Setting($n, $d) { $v = [Environment]::GetEnvironmentVariable($n); if ($v) { $v } else { $d } }
$dbPort = Get-Setting 'DB_PORT' '5432'; $apiPort = Get-Setting 'API_PORT' '8000'; $webPort = Get-Setting 'WEB_PORT' '5173'
$env:DB_PORT = $dbPort; $env:API_PORT = $apiPort; $env:WEB_PORT = $webPort

if ($env:SKIP_DOCTOR -ne '1') {
    # A running local DB container legitimately owns DB_PORT.
    if (docker compose ps --status running -q db 2>$null) { $env:DOCTOR_SKIP_DB_PORT = '1' }
    & (Join-Path $PSScriptRoot 'doctor.ps1')
    if ($LASTEXITCODE -ne 0) { Write-Host 'Fix the problems above and rerun.'; exit 1 }
}

Write-Host 'Starting database...'
docker compose up -d --wait db
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
docker compose run --rm migrate
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

if (-not ((Test-Path node_modules) -and (Test-Path apps/web/node_modules))) { pnpm install --frozen-lockfile }
Push-Location apps/api; uv sync --frozen; Pop-Location

$appPassword = Get-Setting 'DB_APP_PASSWORD' 'local_app_only'
$env:APP_ENV = 'local'
$env:DATABASE_URL = "postgresql://dailyfitness_app:$appPassword@127.0.0.1:$dbPort/dailyfitness"
$env:CORS_ALLOWED_ORIGINS = "http://localhost:$webPort"
$env:VITE_API_BASE_URL = "http://localhost:$apiPort"

$api = Start-Process -PassThru -NoNewWindow -WorkingDirectory (Join-Path $root 'apps/api') uv "run uvicorn app.main:app --host 127.0.0.1 --port $apiPort"
$web = Start-Process -PassThru -NoNewWindow -WorkingDirectory (Join-Path $root 'apps/web') cmd "/c pnpm exec vite --host 127.0.0.1 --port $webPort --strictPort"
Write-Host ''
Write-Host "Web:  http://localhost:$webPort"
Write-Host "API:  http://localhost:$apiPort  (docs: http://localhost:$apiPort/docs)"
Write-Host 'Ctrl+C stops API and web.'
try { Wait-Process -Id $api.Id, $web.Id -ErrorAction SilentlyContinue }
finally { foreach ($p in $api, $web) { if ($p -and -not $p.HasExited) { taskkill /PID $p.Id /T /F *> $null } } }
