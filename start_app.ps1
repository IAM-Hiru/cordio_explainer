<#
.SYNOPSIS
    One-click local launcher for CardioExplain AI (FastAPI backend + React Vite frontend).
#>

$ErrorActionPreference = "Stop"

function Test-PortInUse {
    param([int]$Port)
    $conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
    return [bool]$conn
}

$backendPort = if (Test-PortInUse 8000) { 8010 } else { 8000 }
$frontendPort = if (Test-PortInUse 5173) { 5175 } else { 5173 }

Write-Host "Starting CardioExplain AI Backend on http://127.0.0.1:$backendPort ..." -ForegroundColor Cyan
$backendProc = Start-Process -FilePath "python" -ArgumentList "-m", "uvicorn", "backend.main:app", "--host", "127.0.0.1", "--port", "$backendPort" -PassThru

Write-Host "Starting CardioExplain AI Frontend on http://127.0.0.1:$frontendPort ..." -ForegroundColor Cyan
$env:VITE_PORT = "$frontendPort"
$env:VITE_PROXY_TARGET = "http://127.0.0.1:$backendPort"
$frontendCmd = Join-Path $PSScriptRoot "frontend\node_modules\.bin\vite.cmd"
$frontendProc = Start-Process -FilePath $frontendCmd -WorkingDirectory (Join-Path $PSScriptRoot "frontend") -ArgumentList "--host", "127.0.0.1", "--port", "$frontendPort", "--strictPort" -PassThru

Write-Host ""
Write-Host "CardioExplain AI is running!" -ForegroundColor Green
Write-Host "  Web App : http://127.0.0.1:$frontendPort/"
Write-Host "  API Docs: http://127.0.0.1:$backendPort/docs"
Write-Host "Press Enter to stop both servers..."
Read-Host | Out-Null

Stop-Process -Id $backendProc.Id -Force -ErrorAction SilentlyContinue
Stop-Process -Id $frontendProc.Id -Force -ErrorAction SilentlyContinue
Write-Host "Stopped CardioExplain AI servers." -ForegroundColor Yellow
