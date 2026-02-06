`# Windows development setup helper for tldrf workspace
# Usage: Run in PowerShell as: .\scripts\setup-dev.ps1

function Check-Command($cmd) {
    $null -ne (Get-Command $cmd -ErrorAction SilentlyContinue)
}

Write-Host "Checking Node.js..."
if (-not (Check-Command node)) {
    Write-Host "Node.js not found. Please install Node.js (LTS) from https://nodejs.org/ or use winget:"
    Write-Host "  winget install OpenJS.NodeJS.LTS"
    exit 1
}

Write-Host "Node: $(node -v)"
Write-Host "npm:  $(npm -v)"

# Ensure pnpm available
if (-not (Check-Command pnpm)) {
    Write-Host "pnpm not found — installing globally via npm..."
    npm install -g pnpm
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
    npm install
    Write-Host "To build individual packages, run their build scripts (e.g. packages/core)."
}

Write-Host "Setup complete. If you hit permission errors when installing global packages, re-run PowerShell as Administrator."
