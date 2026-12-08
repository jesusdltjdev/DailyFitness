# Shared throwaway Postgres for workers. Twin of worker-db.sh.
# Usage: worker-db.ps1 up | create <name> | drop <name> | list | down
param(
    [Parameter(Mandatory)][ValidateSet('up', 'create', 'drop', 'list', 'down')][string]$Command,
    [string]$Name = ''
)
# Exit codes are checked by hand: with 'Stop', docker's progress on stderr can abort the script.
$ErrorActionPreference = 'Continue'
$root = Split-Path (Split-Path $PSScriptRoot)
$container = 'dfshared-db-1'
$compose = @('compose', '-p', 'dfshared', '-f', (Join-Path $PSScriptRoot 'worker-db.compose.yaml'))

function Invoke-Docker {
    docker @args
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

if ($Command -eq 'down') {
    Invoke-Docker @compose down
    exit
}

# Second try covers two workers creating the container at the same moment.
docker @compose up -d --no-recreate --wait
if ($LASTEXITCODE -ne 0) { Invoke-Docker @compose up -d --no-recreate --wait }

$stage = "/tmp/worker-db.$([guid]::NewGuid().ToString('N'))"
Invoke-Docker exec $container mkdir -p "$stage/local"
$files = 'migrations', 'seed_base.sql', 'seed_demo_prescriptions.sql',
    'local/002_local_app_login.sh', 'local/migrate.sh'
foreach ($path in $files) {
    Invoke-Docker cp (Join-Path $root "apps/api/db/$path") "${container}:$stage/$path" | Out-Null
}
Invoke-Docker cp (Join-Path $PSScriptRoot 'worker-db-container.sh') "${container}:$stage/worker-db-container.sh" | Out-Null
# The lock serialises template builds and copies between workers.
Invoke-Docker exec $container flock /tmp/worker-db.lock sh "$stage/worker-db-container.sh" $stage $Command $Name
