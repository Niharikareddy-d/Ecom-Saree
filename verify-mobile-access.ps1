# Mobile Access Verification Script
Write-Host "=== Mobile Access Verification ===" -ForegroundColor Cyan
Write-Host ""

# Get network IP
$allIPs = Get-NetIPAddress -AddressFamily IPv4 | Where-Object { 
    $_.IPAddress -like "192.168.*" -or 
    $_.IPAddress -like "10.*" -or 
    ($_.IPAddress -like "172.*" -and $_.IPAddress -notlike "172.0.*")
} | Where-Object { $_.IPAddress -ne "127.0.0.1" }

$networkIP = ($allIPs | Select-Object -First 1).IPAddress

if (-not $networkIP) {
    # Fallback: try ipconfig
    $ipconfig = ipconfig | Select-String "IPv4" | Select-Object -First 1
    if ($ipconfig) {
        $networkIP = ($ipconfig -split ":")[-1].Trim()
    }
}

if (-not $networkIP) {
    Write-Host "⚠️  Could not detect network IP automatically" -ForegroundColor Yellow
    Write-Host "   Please enter your network IP (e.g., 192.168.1.20): " -NoNewline
    $networkIP = Read-Host
}

Write-Host "Your Network IP: $networkIP" -ForegroundColor Yellow
Write-Host ""

# Check ports
Write-Host "Checking Port Status..." -ForegroundColor Cyan
$port8080 = Get-NetTCPConnection -LocalPort 8080 -ErrorAction SilentlyContinue | Select-Object -First 1
$port3001 = Get-NetTCPConnection -LocalPort 3001 -ErrorAction SilentlyContinue | Select-Object -First 1

if ($port8080) {
    $addr8080 = $port8080.LocalAddress
    if ($addr8080 -eq "0.0.0.0" -or $addr8080 -eq $networkIP) {
        Write-Host "✅ Port 8080 (Frontend): LISTENING on $addr8080" -ForegroundColor Green
    } else {
        Write-Host "⚠️  Port 8080 (Frontend): LISTENING on $addr8080 (should be 0.0.0.0 or $networkIP)" -ForegroundColor Yellow
    }
} else {
    Write-Host "❌ Port 8080 (Frontend): NOT LISTENING" -ForegroundColor Red
}

if ($port3001) {
    $addr3001 = $port3001.LocalAddress
    if ($addr3001 -eq "0.0.0.0" -or $addr3001 -eq $networkIP) {
        Write-Host "✅ Port 3001 (Backend): LISTENING on $addr3001" -ForegroundColor Green
    } else {
        Write-Host "❌ Port 3001 (Backend): LISTENING on $addr3001 (should be 0.0.0.0 or $networkIP)" -ForegroundColor Red
        Write-Host "   → Backend needs to be restarted!" -ForegroundColor Yellow
    }
} else {
    Write-Host "❌ Port 3001 (Backend): NOT LISTENING" -ForegroundColor Red
}

Write-Host ""

# Check firewall rules
Write-Host "Checking Firewall Rules..." -ForegroundColor Cyan
$fw8080 = Get-NetFirewallRule | Where-Object { $_.DisplayName -like "*8080*" -or ($_.DisplayName -like "*Vite*" -and $_.LocalPort -eq 8080) } | Select-Object -First 1
$fw3001 = Get-NetFirewallRule | Where-Object { $_.DisplayName -like "*3001*" -or ($_.DisplayName -like "*Backend*" -and $_.LocalPort -eq 3001) } | Select-Object -First 1

if ($fw8080) {
    Write-Host "✅ Firewall rule for port 8080 exists" -ForegroundColor Green
} else {
    Write-Host "⚠️  No firewall rule for port 8080" -ForegroundColor Yellow
    Write-Host "   Run: netsh advfirewall firewall add rule name=`"Vite Dev Server Port 8080`" dir=in action=allow protocol=TCP localport=8080" -ForegroundColor Gray
}

if ($fw3001) {
    Write-Host "✅ Firewall rule for port 3001 exists" -ForegroundColor Green
} else {
    Write-Host "⚠️  No firewall rule for port 3001" -ForegroundColor Yellow
    Write-Host "   Run: netsh advfirewall firewall add rule name=`"Backend API Server Port 3001`" dir=in action=allow protocol=TCP localport=3001" -ForegroundColor Gray
}

Write-Host ""

# Test connectivity
Write-Host "Testing Connectivity..." -ForegroundColor Cyan
try {
    $frontendTest = Invoke-WebRequest -Uri "http://$networkIP:8080" -TimeoutSec 3 -UseBasicParsing -ErrorAction Stop
    Write-Host "✅ Frontend accessible at http://$networkIP:8080" -ForegroundColor Green
} catch {
    Write-Host "❌ Frontend NOT accessible at http://$networkIP:8080" -ForegroundColor Red
    Write-Host "   Error: $($_.Exception.Message)" -ForegroundColor Gray
}

try {
    $backendTest = Invoke-WebRequest -Uri "http://$networkIP:3001/api/products" -TimeoutSec 3 -UseBasicParsing -ErrorAction Stop
    Write-Host "✅ Backend accessible at http://$networkIP:3001/api/products" -ForegroundColor Green
} catch {
    Write-Host "❌ Backend NOT accessible at http://$networkIP:3001/api/products" -ForegroundColor Red
    Write-Host "   Error: $($_.Exception.Message)" -ForegroundColor Gray
}

Write-Host ""
Write-Host "=== Summary ===" -ForegroundColor Cyan
Write-Host "Mobile should access: http://$networkIP:8080" -ForegroundColor Yellow
Write-Host ""
Write-Host "If backend shows 127.0.0.1, RESTART the backend server!" -ForegroundColor Red
Write-Host "If firewall rules are missing, add them as shown above." -ForegroundColor Yellow
