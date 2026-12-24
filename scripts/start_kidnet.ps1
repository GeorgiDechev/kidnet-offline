<#
.SYNOPSIS
    Launches the Offline KidNet local static HTTP server on Windows 11.
.DESCRIPTION
    Checks for Python 3.12+ (via `python` or `py -3`), validates that the
    server script exists, and starts scripts/serve_local.py on 0.0.0.0:8765.
#>
[CmdletBinding()]
param(
    [int]$Port = 8765,
    [string]$BindHost = '0.0.0.0'
)

$ErrorActionPreference = 'Stop'

function Resolve-PythonCommand {
    $candidates = @(
        @{ Exe = 'python'; Prefix = @() },
        @{ Exe = 'py';     Prefix = @('-3.12') },
        @{ Exe = 'py';     Prefix = @('-3') }
    )

    foreach ($candidate in $candidates) {
        $cmd = Get-Command $candidate.Exe -ErrorAction SilentlyContinue
        if (-not $cmd) {
            continue
        }
        try {
            $argsCheck = $candidate.Prefix + @('--version')
            $versionOutput = (& $candidate.Exe @argsCheck 2>&1 | Out-String).Trim()
            if ($LASTEXITCODE -eq 0 -and $versionOutput -match 'Python\s+(\d+)\.(\d+)') {
                $major = [int]$Matches[1]
                $minor = [int]$Matches[2]
                if ($major -gt 3 -or ($major -eq 3 -and $minor -ge 12)) {
                    return @{
                        Exe = $candidate.Exe
                        Prefix = $candidate.Prefix
                        Version = "$major.$minor"
                    }
                }
            }
        } catch {
            Write-Warning "Skipping '$($candidate.Exe)' due to version check error: $($_.Exception.Message)"
        }
    }
    return $null
}

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$serverScript = Join-Path $scriptDir 'serve_local.py'

if (-not (Test-Path -LiteralPath $serverScript)) {
    Write-Error "Server script not found: $serverScript"
    exit 1
}

$python = Resolve-PythonCommand
if (-not $python) {
    Write-Error 'Python 3.12 or newer was not found in PATH. Please install Python 3.12+ and re-run this script.'
    exit 1
}

Write-Host "Starting Offline KidNet with $($python.Exe) $($python.Version)..." -ForegroundColor Cyan
$launchArgs = $python.Prefix + @($serverScript, '--host', $BindHost, '--port', "$Port")
& $python.Exe @launchArgs
exit $LASTEXITCODE
