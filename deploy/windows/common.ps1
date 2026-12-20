# Read by start.ps1, stop.ps1 and create-admin.ps1: loads maui.env and sets
# the paths they share.
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$envFile = if ($env:MAUI_ENV) { $env:MAUI_ENV } else { Join-Path $here 'maui.env' }
if (-not (Test-Path $envFile)) {
    throw "no settings: copy $here\maui.env.example to $envFile and fill it in"
}
foreach ($line in Get-Content $envFile) {
    $t = $line.Trim()
    if ($t -eq '' -or $t.StartsWith('#')) { continue }
    $i = $t.IndexOf('=')
    if ($i -lt 1) { continue }
    Set-Item -Path ("env:" + $t.Substring(0, $i).Trim()) -Value $t.Substring($i + 1).Trim()
}
if (-not $env:MAUI_HOME) { throw "MAUI_HOME is not set in $envFile" }
if (-not $env:MAUI_DATA) { throw "MAUI_DATA is not set in $envFile" }
if (-not $env:MAUI_PORT) { $env:MAUI_PORT = '28090' }
if (-not $env:MAUI_USER_HEADER) { $env:MAUI_USER_HEADER = 'X-Maui-User' }
if (-not $env:MAUI_MAX_PAGES) { $env:MAUI_MAX_PAGES = '200' }
if (-not $env:MAUI_MONGO_DB) { $env:MAUI_MONGO_DB = 'maui' }
if ($env:ETA_BIN) { $env:PATH = "$($env:ETA_BIN);$($env:PATH)" }
$env:ETA_UI = 'none'
New-Item -ItemType Directory -Force $env:MAUI_DATA | Out-Null
$pidFile = Join-Path $env:MAUI_DATA 'maui.pid'
$logFile = Join-Path $env:MAUI_DATA 'maui.log'
$errFile = Join-Path $env:MAUI_DATA 'maui.err.log'
$admins = Join-Path $env:MAUI_DATA 'maui.admins'
$db = Join-Path $env:MAUI_DATA 'maui.duckdb'

function Get-MauiProcess {
    if (-not (Test-Path $pidFile)) { return $null }
    $p = Get-Process -Id ([int](Get-Content $pidFile)) -ErrorAction SilentlyContinue
    return $p
}

# A process and everything it started.
function Get-ProcessTree([int]$id) {
    $all = Get-CimInstance Win32_Process
    $ids = @($id)
    $more = $true
    while ($more) {
        $children = $all | Where-Object { $ids -contains $_.ParentProcessId -and $ids -notcontains $_.ProcessId }
        $more = [bool]$children
        $ids += @($children | ForEach-Object { [int]$_.ProcessId })
    }
    return $ids
}
