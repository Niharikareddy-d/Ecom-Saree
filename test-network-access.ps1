# Network Access Diagnostic Script
# Run this in PowerShell to diagnose network access issues

Write-Host "=== Network Access Diagnostic ===" -ForegroundColor Cyan
Write-Host ""

# Check current IP addresses
Write-Host "1. Checking network interfaces..." -ForegroundColor Yellow
$adapters = Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -like "192.168.*" -or $_.IPAddress -like "10.*" -or $_.IPAddress -like "172.*" }
foreach ($adapter in $adapters) {
    Write-Host "   IP: $($adapter.IPAddress) on interface $($adapter.InterfaceAlias)" -ForegroundColor Green
}

Write-Host ""
Write-Host "2. Checking if ports are listening..." -ForegroundColor Yellow
$port8080 = Get-NetTCPConnection -LocalPort 8080 -ErrorAction SilentlyContinue
$port3001 = Get-NetTCPConnection -LocalPort 3001 -ErrorAction SilentlyContinue

if ($port8080) {
    Write-Host "   Port 8080: LISTENING on $($port8080.LocalAddress)" -ForegroundColor Green
} else {
    Write-Host "   Port 8080: NOT LISTENING (Frontend server may not be running)" -ForegroundColor Red
}

if ($port3001) {
    Write-Host "   Port 3001: LISTENING on $($port3001.LocalAddress)" -ForegroundColor Green
} else {
    Write-Host "   Port 3001: NOT LISTENING (Backend server may not be running)" -ForegroundColor Red
}

Write-Host ""
Write-Host "3. Checking Windows Firewall rules..." -ForegroundColor Yellow
$fw8080 = Get-NetFirewallRule | Where-Object { $_.DisplayName -like "*8080*" -or $_.DisplayName -like "*Vite*" } | Select-Object DisplayName, Enabled, Direction
$fw3001 = Get-NetFirewallRule | Where-Object { $_.DisplayName -like "*3001*" -or $_.DisplayName -like "*Backend*" } | Select-Object DisplayName, Enabled, Direction

if ($fw8080) {
    Write-Host "   Found firewall rules for port 8080:" -ForegroundColor Green
    $fw8080 | Format-Table
} else {
    Write-Host "   No firewall rules found for port 8080" -ForegroundColor Yellow
}

if ($fw3001) {
    Write-Host "   Found firewall rules for port 3001:" -ForegroundColor Green
    $fw3001 | Format-Table
} else {
    Write-Host "   No firewall rules found for port 3001" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "4. Testing local connectivity..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://127.0.0.1:8080" -TimeoutSec 2 -UseBasicParsing -ErrorAction Stop
    Write-Host "   Frontend (localhost:8080): ACCESSIBLE" -ForegroundColor Green
} catch {
    Write-Host "   Frontend (localhost:8080): NOT ACCESSIBLE - $($_.Exception.Message)" -ForegroundColor Red
}

try {
    $response = Invoke-WebRequest -Uri "http://127.0.0.1:3001/api/products" -TimeoutSec 2 -UseBasicParsing -ErrorAction Stop
    Write-Host "   Backend (localhost:3001): ACCESSIBLE" -ForegroundColor Green
} catch {
    Write-Host "   Backend (localhost:3001): NOT ACCESSIBLE - $($_.Exception.Message)" -ForegroundColor Red
}

Write-Host ""
Write-Host "=== Instructions ===" -ForegroundColor Cyan
Write-Host "1. Make sure both frontend and backend servers are running"
Write-Host "2. Note your network IP address from above (should be 192.168.1.20)"
Write-Host "3. From your mobile device, try accessing: http://[YOUR_IP]:8080"
Write-Host "4. If ports show 0.0.0.0 or ::, they're listening on all interfaces"
Write-Host "5. If ports show 127.0.0.1 only, they're only listening locally"
Write-Host ""
Write-Host "To add firewall rules (run as Administrator):" -ForegroundColor Yellow
Write-Host '  netsh advfirewall firewall add rule name="Vite Dev Server" dir=in action=allow protocol=TCP localport=8080'
Write-Host '  netsh advfirewall firewall add rule name="Backend API Server" dir=in action=allow protocol=TCP localport=3001'
