# Start Maui's hosted service: make MongoDB ready (its collections and
# indexes, if MAUI_MONGO_URI is set), then serve on 127.0.0.1:MAUI_PORT, in
# the background. .\stop.ps1 ends it.
. (Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) 'common.ps1')
$running = Get-MauiProcess
if ($running) { Write-Output "Maui is running already (process $($running.Id))"; exit 0 }
Set-Location $env:MAUI_HOME

if ($env:MAUI_MONGO_URI) {
    & eta run --quiet -- setup --mongo-db $env:MAUI_MONGO_DB
    if ($LASTEXITCODE -ne 0) { throw "MongoDB setup failed" }
} else {
    Write-Output "MAUI_MONGO_URI is empty: MongoDB setup skipped"
}

Remove-Item -ErrorAction SilentlyContinue $logFile, $errFile
$serveArgs = @('run', '--quiet', '--', 'serve', '--port', $env:MAUI_PORT, '--user-header', $env:MAUI_USER_HEADER,
               '--admins', "`"$admins`"", '--max-pages', $env:MAUI_MAX_PAGES)
# Where runs are kept: MAUI_STORE if set, else the Database page's choice.
if ($env:MAUI_STORE) { $serveArgs += @('--db', $env:MAUI_STORE) }
if ($env:MAUI_SIGN_IN_URL) { $serveArgs += @('--sign-in-url', $env:MAUI_SIGN_IN_URL) }
$p = Start-Process -FilePath 'eta' -PassThru -WindowStyle Hidden -WorkingDirectory $env:MAUI_HOME `
    -RedirectStandardOutput $logFile -RedirectStandardError $errFile -ArgumentList $serveArgs
Set-Content -Path $pidFile -Value $p.Id

# Its address, with the token Caddy needs (MAUI_TOKEN in the Caddyfile).
$url = $null
for ($i = 0; $i -lt 150 -and -not $url; $i++) {
    Start-Sleep -Milliseconds 200
    if (Test-Path $logFile) {
        $m = Select-String -Path $logFile -Pattern 'http://\S+' | Select-Object -First 1
        if ($m) { $url = $m.Matches[0].Value }
    }
    if ($p.HasExited) {
        Get-Content $logFile, $errFile -ErrorAction SilentlyContinue | Select-Object -Last 5
        throw "Maui stopped while starting; see $logFile"
    }
}
if (-not $url) { throw "Maui did not say its address; see $logFile" }
Set-Content -Path (Join-Path $env:MAUI_DATA 'token') -Value ($url -replace '.*\?t=', '')
Write-Output "Maui is running (process $($p.Id)) at $url"
Write-Output "Its token is in $env:MAUI_DATA\token; the log is $logFile"
