# ngrok Setup Script for Local Testing
Write-Host "=== ngrok Setup for Mobile Testing ===" -ForegroundColor Cyan
Write-Host ""

# Check if ngrok exists
$ngrokPath = "C:\ngrok\ngrok.exe"
if (-not (Test-Path $ngrokPath)) {
    Write-Host "❌ ngrok not found at $ngrokPath" -ForegroundColor Red
    Write-Host ""
    Write-Host "📥 Please download ngrok:" -ForegroundColor Yellow
    Write-Host "   1. Go to: https://ngrok.com/download" -ForegroundColor Gray
    Write-Host "   2. Download Windows version" -ForegroundColor Gray
    Write-Host "   3. Extract ngrok.exe to C:\ngrok\" -ForegroundColor Gray
    Write-Host "   4. Or update the path in this script" -ForegroundColor Gray
    Write-Host ""
    Write-Host "💡 Or use portable version - just download and run:" -ForegroundColor Yellow
    Write-Host "   .\ngrok.exe http 8080" -ForegroundColor Gray
    exit 1
}

Write-Host "✅ ngrok found!" -ForegroundColor Green
Write-Host ""

# Check if authtoken is configured
$ngrokConfig = "$env:USERPROFILE\.ngrok2\ngrok.yml"
if (-not (Test-Path $ngrokConfig)) {
    Write-Host "⚠️  ngrok not configured yet" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "📝 Setup steps:" -ForegroundColor Cyan
    Write-Host "   1. Sign up at: https://dashboard.ngrok.com/signup" -ForegroundColor Gray
    Write-Host "   2. Get your authtoken from dashboard" -ForegroundColor Gray
    Write-Host "   3. Run this command:" -ForegroundColor Gray
    Write-Host "      $ngrokPath config add-authtoken YOUR_TOKEN" -ForegroundColor White
    Write-Host ""
    Write-Host "   Then run this script again!" -ForegroundColor Yellow
    exit 1
}

Write-Host "✅ ngrok is configured!" -ForegroundColor Green
Write-Host ""
Write-Host "🚀 Starting ngrok tunnel..." -ForegroundColor Cyan
Write-Host "   This will create a public HTTPS URL for your local server" -ForegroundColor Gray
Write-Host "   Press Ctrl+C to stop" -ForegroundColor Gray
Write-Host ""

# Start ngrok
& $ngrokPath http 8080
