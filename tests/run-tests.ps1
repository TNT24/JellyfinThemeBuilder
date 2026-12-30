# Runs tests/editor-test.html in headless Chrome and prints the results.
# Usage:  powershell -File tests\run-tests.ps1      (exit code 0 = all passed)

$ErrorActionPreference = 'Stop'
$page = Join-Path $PSScriptRoot 'editor-test.html'
$chrome = @(
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $chrome) { Write-Host 'Chrome or Edge not found.' -ForegroundColor Red; exit 2 }

$work = Join-Path $env:TEMP ("tb-test-" + [guid]::NewGuid())
New-Item -ItemType Directory $work | Out-Null
$url = 'file:///' + ($page -replace '\\', '/' -replace ' ', '%20')
# Start-Process with files, not "2>$null": Chrome logs harmless messages to stderr, which PowerShell 5 turns into errors
# that stop this script.
$chromeArgs = @('--headless=new', '--disable-gpu', '--no-first-run', '--allow-file-access-from-files', "--user-data-dir=`"$work\profile`"",
    '--virtual-time-budget=15000', '--dump-dom', $url)
$process = Start-Process $chrome -ArgumentList $chromeArgs -PassThru -NoNewWindow -RedirectStandardOutput "$work\dom.html" -RedirectStandardError "$work\log.txt"
$null = $process.Handle   # keeps the exit code readable
if (-not $process.WaitForExit(90000)) { $process.Kill(); Write-Host 'Chrome did not finish within 90 seconds.' -ForegroundColor Red; exit 1 }
$dom = Get-Content "$work\dom.html" -Raw -Encoding UTF8
Remove-Item -Recurse -Force $work -ErrorAction SilentlyContinue

$text = [System.Net.WebUtility]::HtmlDecode(([regex]::Match($dom, '(?s)<pre id="out">(.*?)</pre>')).Groups[1].Value)
foreach ($line in $text -split "`n") {
    if ($line -like 'FAIL*') { Write-Host $line -ForegroundColor Red }
    elseif ($line -like 'RESULT*') { Write-Host $line -ForegroundColor Cyan }
    elseif ($line) { Write-Host $line }
}
if ($text -notmatch 'RESULT: \d+ passed, 0 failed') {
    if ($text -notmatch 'RESULT:') { Write-Host 'The tests did not finish.' -ForegroundColor Red }
    exit 1
}
exit 0
