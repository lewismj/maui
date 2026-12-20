# Stop Maui's hosted service. Runs being played stop where they are; they
# carry on from there at the next start.
. (Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) 'common.ps1')
$p = Get-MauiProcess
if (-not $p) {
    Write-Output "Maui is not running"
    Remove-Item -ErrorAction SilentlyContinue $pidFile
    exit 0
}
# eta run starts the program as a child of its own; stop both.
foreach ($id in (Get-ProcessTree $p.Id)) { Stop-Process -Id $id -Force -ErrorAction SilentlyContinue }
Remove-Item -ErrorAction SilentlyContinue $pidFile
Write-Output "Maui has stopped"
