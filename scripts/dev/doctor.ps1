# Checks the local toolchain and prints the exact fix for every failure. Twin of doctor.sh.
# Usage: scripts/dev/doctor.ps1   (ports can be changed with $env:DB_PORT, API_PORT, WEB_PORT)
$ErrorActionPreference = 'Continue'
$script:failures = 0
function Write-Ok($m) { Write-Host "  OK   $m" }
function Write-Fail($m, $fix) { Write-Host "  FAIL $m`n       fix: $fix"; $script:failures++ }
function Test-Cmd($n) { [bool](Get-Command $n -ErrorAction SilentlyContinue) }

Write-Host 'DailyFitness doctor'

if (Test-Cmd uv) {
    Write-Ok "uv $((uv --version) -replace '^uv ','' -replace ' .*$','')"
    $null = uv python find 3.14 2>&1
    if ($LASTEXITCODE -eq 0) { Write-Ok 'Python 3.14 (via uv)' } else { Write-Fail 'Python 3.14 not found' 'uv python install 3.14' }
} else {
    Write-Fail 'uv not found' 'winget install --id astral-sh.uv   (or: powershell -c "irm https://astral.sh/uv/install.ps1 | iex")'
}

if (Test-Cmd node) {
    $v = (node --version)
    if ([int]($v.TrimStart('v').Split('.')[0]) -ge 22) { Write-Ok "Node $v" } else { Write-Fail "Node $v is older than 22" 'winget install OpenJS.NodeJS.LTS   (Node 22 or newer)' }
} else {
    Write-Fail 'Node not found' 'winget install OpenJS.NodeJS.LTS   (Node 22 or newer)'
}

if (Test-Cmd pnpm) { Write-Ok "pnpm $(pnpm --version)" } else { Write-Fail 'pnpm not found' 'corepack enable; corepack prepare pnpm@10.34.9 --activate' }

if (Test-Cmd docker) {
    docker info *> $null
    if ($LASTEXITCODE -eq 0) { Write-Ok 'Docker running' } else { Write-Fail 'Docker is installed but not running' 'start Docker Desktop and rerun' }
} else {
    Write-Fail 'Docker not found' 'winget install Docker.DockerDesktop'
}

$ports = [ordered]@{ DB_PORT = 5432; API_PORT = 8000; WEB_PORT = 5173 }
if ($env:DOCTOR_SKIP_DB_PORT -eq '1') { $ports.Remove('DB_PORT') }
foreach ($name in @($ports.Keys)) {
    $envValue = [Environment]::GetEnvironmentVariable($name)
    $port = if ($envValue) { [int]$envValue } else { $ports[$name] }
    $busy = Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue
    if ($busy) {
        Write-Fail "port $port is in use ($name)" "stop the process using it, or pick another port: `$env:$name = <free port>; scripts/dev/up.ps1"
    } else { Write-Ok "port $port free ($name)" }
}

if ($script:failures -eq 0) { Write-Host 'All good. Run scripts/dev/up.ps1' } else { Write-Host "$script:failures problem(s) found."; exit 1 }
