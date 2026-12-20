# Name an admin, or give one a new password:  .\create-admin.ps1 NAME
# NAME is the person as the sign-in names them (their GitHub name). The
# password, at least 12 characters, is asked for twice and not shown. It is
# kept only as a slow hash, in MAUI_DATA\maui.admins. A running Maui sees the
# change at once.
param([Parameter(Mandatory = $true)][string]$Name)
. (Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) 'common.ps1')

function Read-Secret([string]$prompt) {
    $s = Read-Host -Prompt $prompt -AsSecureString
    $b = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)
    try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b) }
}
$first = Read-Secret "Admin password for $Name"
$second = Read-Secret 'Again'
if ($first -ne $second) { throw 'the two passwords differ' }
# Not `eta run`, which would refresh the modules that a running Maui has
# open: tools\admin.eta, run by etai, needs only the admins file's code.
Set-Location $env:MAUI_HOME
$stdlib = Join-Path (Split-Path -Parent (Get-Command eta).Source) '..\stdlib'
$paths = @('src') + @(Get-ChildItem '.eta\modules' -Directory | ForEach-Object { Join-Path $_.FullName 'src' }) + @($stdlib)
$out = "$first`n$second`n" | & etai --path ($paths -join ';') 'tools\admin.eta' -- $Name $admins
if ($LASTEXITCODE -ne 0) { throw ($out -join ' ') }
$out -join ' '
