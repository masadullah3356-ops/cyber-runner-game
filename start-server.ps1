# Launches the 3D Neon Cyber Runner local Python server (uses existing Python only).
$ErrorActionPreference = "Stop"

Set-Location -Path $PSScriptRoot

if (-not (Get-Command python -ErrorAction SilentlyContinue)) {
    Write-Host "Python was not found on PATH. Please ensure your installed Python is accessible." -ForegroundColor Red
    exit 1
}

Write-Host "Starting local server with auto-save to Session-08\scores.csv..." -ForegroundColor Cyan
python server.py --open
