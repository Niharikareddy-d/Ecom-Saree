# Add Firewall Rules for Development Servers
Write-Host "Adding Firewall Rules..." -ForegroundColor Cyan

# Check if running as admin
$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

if (-not $isAdmin) {
    Write-Host "⚠️  This script needs Administrator privileges" -ForegroundColor Yellow
    Write-Host "   Right-click PowerShell and select 'Run as Administrator'" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "Or run these commands manually:" -ForegroundColor Yellow
    Write-Host 'netsh advfirewall firewall add rule name="Vite Dev Server Port 8080" dir=in action=allow protocol=TCP localport=8080' -ForegroundColor Gray
    Write-Host 'netsh advfirewall firewall add rule name="Backend API Server Port 3001" dir=in action=allow protocol=TCP localport=3001' -ForegroundColor Gray
    exit 1
}

# Add rule for port 8080
try {
    netsh advfirewall firewall delete rule name="Vite Dev Server Port 8080" | Out-Null
    netsh advfirewall firewall add rule name="Vite Dev Server Port 8080" dir=in action=allow protocol=TCP localport=8080 | Out-Null
    Write-Host "✅ Added firewall rule for port 8080 (Frontend)" -ForegroundColor Green
} catch {
    Write-Host "❌ Failed to add firewall rule for port 8080" -ForegroundColor Red
    Write-Host "   Error: $($_.Exception.Message)" -ForegroundColor Gray
}

# Add rule for port 3001
try {
    netsh advfirewall firewall delete rule name="Backend API Server Port 3001" | Out-Null
    netsh advfirewall firewall add rule name="Backend API Server Port 3001" dir=in action=allow protocol=TCP localport=3001 | Out-Null
    Write-Host "✅ Added firewall rule for port 3001 (Backend)" -ForegroundColor Green
} catch {
    Write-Host "❌ Failed to add firewall rule for port 3001" -ForegroundColor Red
    Write-Host "   Error: $($_.Exception.Message)" -ForegroundColor Gray
}

Write-Host ""
Write-Host "Firewall rules added successfully!" -ForegroundColor Green
Write-Host "Now restart your servers and run verify-mobile-access.ps1" -ForegroundColor Yellow
