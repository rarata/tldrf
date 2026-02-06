# Final Windows development setup helper for tldrf workspace
# Usage: Run in PowerShell as: .\scripts\setup-dev-final.ps1

function Check-Command($cmd) {
    $null -ne (Get-Command $cmd -ErrorAction SilentlyContinue)
}

Write-Host "Checking Node.js..."
if (-not (Check-Command node)) {
    Write-Host "Node.js not found. Please install Node.js (LTS) from https://nodejs.org/ or use winget:" -ForegroundColor Yellow
    Write-Host "  winget install OpenJS.NodeJS.LTS" -ForegroundColor Yellow
    exit 1
}

Write-Host "Node: $(node -v)"
# Use npm.cmd to avoid PowerShell script execution policy issues
Write-Host "npm:  $(& 'C:\Program Files\nodejs\npm.cmd' -v)"

# Ensure pnpm available
if (-not (Check-Command pnpm)) {
    Write-Host "pnpm not found  installing globally via npm..."
    & 'C:\Program Files\nodejs\npm.cmd' install -g pnpm
    if (-not (Check-Command pnpm)) {
        Write-Host "Failed to install pnpm. You can still use npm, but workspace scripts assume pnpm." -ForegroundColor Yellow
    }
}
else {
    Write-Host "pnpm: $(pnpm -v)"
}

# Install dependencies and run initial build
if (Check-Command pnpm) {
    Write-Host "Running pnpm install (workspace)..."
    pnpm install
    Write-Host "Running workspace build..."
    pnpm -w -r run build
} else {
    Write-Host "Running npm install as fallback..."
    & 'C:\Program Files\nodejs\npm.cmd' install
    Write-Host "To build individual packages, run their build scripts (e.g. packages/core)."
}

Write-Host "Setup complete. If you hit permission errors when installing global packages, re-run PowerShell as Administrator." -ForegroundColor Green
