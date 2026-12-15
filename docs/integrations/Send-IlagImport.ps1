<#
.SYNOPSIS
    Sends a people or unit file to ilag's import (docs/integrations/).

.DESCRIPTION
    Posts the CSV file as it is to /api/personer/import or /api/enheter/import,
    then follows the import run until it is applied, held or failed. Exits
    with 1 when the file is refused or the import fails.
    Works in Windows PowerShell 5.1 and PowerShell 7. The file is ASCII, so
    Windows PowerShell 5.1 reads it correctly without a byte order mark.

.PARAMETER Kind
    people for the people file, units for the unit file.

.PARAMETER Path
    The CSV file, at most 5 MB. ilag takes UTF-8; a file in UTF-16
    ("Unicode") or Windows-1252 ("ANSI") is sent converted to UTF-8.

.PARAMETER BaseUrl
    ilag's address. tt02 unless given.

.PARAMETER ApiKey
    The integration user's API key. If left out, the script uses the
    environment variable ILAG_API_KEY, and otherwise asks for it.

.PARAMETER NoWait
    Only send the file; don't follow the import run.

.EXAMPLE
    .\Send-IlagImport.ps1 -Kind units -Path C:\eksport\enheter.csv

.EXAMPLE
    $env:ILAG_API_KEY = '...'
    .\Send-IlagImport.ps1 -Kind people -Path C:\eksport\personer.csv
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [ValidateSet('people', 'units')]
    [string] $Kind,

    [Parameter(Mandatory)]
    [string] $Path,

    [string] $BaseUrl = 'https://ilag.tt02.dis.altinn.cloud',

    [string] $ApiKey,

    [switch] $NoWait,

    [int] $TimeoutSeconds = 120
)

$ErrorActionPreference = 'Stop'

# Windows PowerShell 5.1 may otherwise offer TLS 1.0 only.
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

$collection = @{ people = 'personer'; units = 'enheter' }[$Kind]
$uri = "$($BaseUrl.TrimEnd('/'))/api/$collection/import"

# The file. ilag reads it as UTF-8. A file saved as UTF-16 ("Unicode") or in
# Windows' own encoding (Windows-1252, "ANSI") is converted to UTF-8 first;
# otherwise ilag can't read the header of a UTF-16 file, and Norwegian
# letters in a Windows-1252 file arrive garbled.
$file = Get-Item -LiteralPath $Path
$bytes = [IO.File]::ReadAllBytes($file.FullName)

$source = $null
if ($bytes.Length -ge 2 -and $bytes[0] -eq 0xFF -and $bytes[1] -eq 0xFE) {
    $source = 'UTF-16 LE'; $text = [Text.Encoding]::Unicode.GetString($bytes, 2, $bytes.Length - 2)
}
elseif ($bytes.Length -ge 2 -and $bytes[0] -eq 0xFE -and $bytes[1] -eq 0xFF) {
    $source = 'UTF-16 BE'; $text = [Text.Encoding]::BigEndianUnicode.GetString($bytes, 2, $bytes.Length - 2)
}
elseif ($bytes.Length -ge 2 -and $bytes[0] -ne 0 -and $bytes[1] -eq 0) {
    $source = 'UTF-16 LE'; $text = [Text.Encoding]::Unicode.GetString($bytes)
}
elseif ($bytes.Length -ge 2 -and $bytes[0] -eq 0 -and $bytes[1] -ne 0) {
    $source = 'UTF-16 BE'; $text = [Text.Encoding]::BigEndianUnicode.GetString($bytes)
}
else {
    $strictUtf8 = New-Object Text.UTF8Encoding($false, $true)
    try { [void]$strictUtf8.GetString($bytes) }
    catch {
        $source = 'Windows-1252'; $text = [Text.Encoding]::GetEncoding(1252).GetString($bytes)
    }
}

$sendPath = $file.FullName
$tempPath = $null
if ($source) {
    $bytes = (New-Object Text.UTF8Encoding($false)).GetBytes($text)
    $tempPath = [IO.Path]::GetTempFileName()
    [IO.File]::WriteAllBytes($tempPath, $bytes)
    $sendPath = $tempPath
    Write-Host "The file is $source, not UTF-8. Sending it converted to UTF-8; the file itself is unchanged." -ForegroundColor Yellow
}

if ($bytes.Length -gt 5MB) {
    if ($tempPath) { Remove-Item -LiteralPath $tempPath }
    throw "The file is $([math]::Round($bytes.Length / 1MB, 1)) MB as UTF-8; ilag takes at most 5 MB."
}

# The key
if (-not $ApiKey) { $ApiKey = $env:ILAG_API_KEY }
if (-not $ApiKey) {
    $secure = Read-Host -AsSecureString "API key for ilag's integration user"
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    try { $ApiKey = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
}
$headers = @{ Authorization = "brukere API-Key $ApiKey" }

function Get-ErrorBody($err) {
    $status = $null
    if ($err.Exception.Response) { $status = [int]$err.Exception.Response.StatusCode }
    $body = $err.ErrorDetails.Message
    [pscustomobject]@{ Status = $status; Body = $body }
}

# Send
Write-Host "Sending $($file.Name) ($([math]::Round($bytes.Length / 1KB)) KB) to $uri"
try {
    # -InFile sends the file's bytes as they are. A string in -Body can be
    # re-encoded by Windows PowerShell 5.1, and Norwegian letters are lost.
    $run = Invoke-RestMethod -Method Post -Uri $uri -Headers $headers `
        -ContentType 'text/csv; charset=utf-8' -InFile $sendPath
}
catch {
    if ($tempPath) { Remove-Item -LiteralPath $tempPath }
    $e = Get-ErrorBody $_
    switch ($e.Status) {
        400 {
            Write-Host 'ilag refused the file. Nothing changed. Errors:' -ForegroundColor Red
            ($e.Body | ConvertFrom-Json).errors |
                Format-Table line, column, message -AutoSize -Wrap | Out-String | Write-Host
        }
        401 { Write-Host 'The key is missing or wrong (401).' -ForegroundColor Red }
        403 { Write-Host 'The key belongs to a user that may not import (403). Use the integration user.' -ForegroundColor Red }
        413 { Write-Host 'The file is larger than 5 MB (413).' -ForegroundColor Red }
        415 { Write-Host 'ilag did not get the file as text/csv (415).' -ForegroundColor Red }
        default { Write-Host "The request failed ($($e.Status)): $($_.Exception.Message) $($e.Body)" -ForegroundColor Red }
    }
    exit 1
}
if ($tempPath) { Remove-Item -LiteralPath $tempPath }

$counted =if ($Kind -eq 'people') { $run.people } else { $run.units }
Write-Host "Accepted: import run $($run.importRunId), $($run.rows) lines, $counted $Kind, status $($run.status)" -ForegroundColor Green

if ($run.status -eq 'held') {
    Write-Host 'The file has fewer than half as many as ilag has active, so it is held until an administrator confirms it in the admin panel.' -ForegroundColor Yellow
    exit 0
}
if ($NoWait) {
    Write-Host "Follow it at $($run.statusUrl)"
    exit 0
}

# Follow the import run
$deadline = (Get-Date).AddSeconds($TimeoutSeconds)
do {
    Start-Sleep -Seconds 2
    $state = Invoke-RestMethod -Method Get -Uri $run.statusUrl -Headers $headers
    Write-Host "  $($state.status)"
} while ($state.status -in @('queued', 'running') -and (Get-Date) -lt $deadline)

switch ($state.status) {
    'succeeded' {
        Write-Host 'Applied. Result:' -ForegroundColor Green
        $state.result | ConvertTo-Json -Depth 5 | Write-Host
    }
    'failed' {
        Write-Host "The import failed and nothing changed; ilag tries it again up to three times. Error: $($state.error)" -ForegroundColor Red
        exit 1
    }
    'superseded' { Write-Host 'A newer file arrived before this one was applied.' -ForegroundColor Yellow }
    'held' { Write-Host 'Held until an administrator confirms it in the admin panel.' -ForegroundColor Yellow }
    default { Write-Host "Still $($state.status) after $TimeoutSeconds seconds. Follow it at $($run.statusUrl)" -ForegroundColor Yellow }
}
