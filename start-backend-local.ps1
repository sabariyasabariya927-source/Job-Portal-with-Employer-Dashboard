# Loads backend/.env into the current PowerShell process (without printing secret values)
# and starts the Spring Boot backend locally on port 8080.

$envFile = Join-Path $PSScriptRoot "backend\.env"
if (-not (Test-Path $envFile)) {
    Write-Error "Missing backend\.env. Copy backend\.env.example to backend\.env and fill in your TiDB Cloud values."
    exit 1
}

Get-Content $envFile | ForEach-Object {
    $line = $_.Trim()
    if ($line -eq "" -or $line.StartsWith("#")) { return }
    $idx = $line.IndexOf("=")
    if ($idx -lt 1) { return }
    $key = $line.Substring(0, $idx).Trim()
    $val = $line.Substring($idx + 1).Trim()
    [Environment]::SetEnvironmentVariable($key, $val, "Process")
}

# Safety guard: prevent accidental schema modification
if (-not $env:DDL_AUTO) { $env:DDL_AUTO = "none" }
if (-not $env:PORT) { $env:PORT = "8080" }

foreach ($req in @("DB_HOST", "DB_USERNAME", "DB_PASSWORD")) {
    $v = [Environment]::GetEnvironmentVariable($req, "Process")
    if (-not $v -or $v -like "your-*" -or $v -like "replace-*") {
        Write-Error "Please set a real value for $req in backend\.env before starting the backend."
        exit 1
    }
}

if (-not $env:JAVA_HOME -and (Test-Path "C:\Program Files\Java\jdk-21.0.12.1")) {
    $env:JAVA_HOME = "C:\Program Files\Java\jdk-21.0.12.1"
    $env:PATH = "$env:JAVA_HOME\bin;$env:PATH"
}

Write-Host "Starting Spring Boot backend on port $env:PORT (DB=$env:DB_NAME, DDL_AUTO=$env:DDL_AUTO, SSL=$env:DB_SSL_MODE)..."
mvn -f (Join-Path $PSScriptRoot "backend\pom.xml") spring-boot:run
