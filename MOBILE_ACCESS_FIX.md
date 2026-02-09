# Mobile Access Troubleshooting Guide

## Current Status
- ✅ Frontend works on PC at `http://192.168.1.20:8080`
- ❌ Frontend doesn't work on mobile device

## Changes Made
1. ✅ Backend now listens on `0.0.0.0` (all interfaces)
2. ✅ Frontend Vite config set to `host: true` (all interfaces)
3. ✅ CORS updated to allow local network IPs (192.168.x.x)
4. ✅ Firewall rules should be added (check if they exist)

## Critical Steps - DO THESE IN ORDER:

### Step 1: Verify Backend is Restarted
**IMPORTANT:** The backend MUST be restarted after the code change!

1. Stop the backend server completely (Ctrl+C)
2. Start it again: `cd backend && npm run dev`
3. Check the console output - it MUST say:
   ```
   [backend] listening on http://0.0.0.0:3001
   ```
   NOT `localhost:3001`!

4. Run the diagnostic script again:
   ```powershell
   .\test-network-access.ps1
   ```
   Port 3001 should show `LISTENING on 0.0.0.0` or `LISTENING on 192.168.1.20`

### Step 2: Verify Firewall Rules
Run this in PowerShell (as Administrator):
```powershell
Get-NetFirewallRule | Where-Object { $_.DisplayName -like "*8080*" -or $_.DisplayName -like "*3001*" -or $_.DisplayName -like "*Vite*" -or $_.DisplayName -like "*Backend*" } | Format-Table DisplayName, Enabled, Direction
```

If no rules exist, add them:
```powershell
netsh advfirewall firewall add rule name="Vite Dev Server Port 8080" dir=in action=allow protocol=TCP localport=8080
netsh advfirewall firewall add rule name="Backend API Server Port 3001" dir=in action=allow protocol=TCP localport=3001
```

### Step 3: Test Backend Directly from Mobile
On your mobile device, open browser and try:
```
http://192.168.1.20:3001/api/products
```

**Expected Result:**
- ✅ If this works → Backend is accessible, issue is with frontend/proxy
- ❌ If this doesn't work → Backend is not accessible (firewall/network issue)

### Step 4: Test Frontend from Mobile
On your mobile device, try:
```
http://192.168.1.20:8080
```

**What to check:**
1. Does the page load at all?
2. If page loads, open browser DevTools (if possible) or check:
   - Do API calls fail?
   - What error messages appear?
   - Check Network tab for failed requests

### Step 5: Check Router Settings
Some routers have "AP Isolation" or "Client Isolation" enabled:
1. Log into your router admin panel (usually `192.168.1.1` or `192.168.0.1`)
2. Look for "AP Isolation", "Client Isolation", or "Wireless Isolation"
3. **Disable it** - this blocks devices on the same network from talking to each other
4. Save and restart router if needed

### Step 6: Verify Network
1. On mobile, make sure you're on Wi-Fi (not mobile data)
2. Check mobile Wi-Fi settings - should show same network name as PC
3. On PC, run: `ipconfig` and note your IPv4 address
4. On mobile, try pinging the PC IP (if possible) or use a network scanner app

### Step 7: Temporary Firewall Test
To rule out firewall completely:
1. Temporarily disable Windows Firewall (Windows Security → Firewall → Turn off)
2. Try accessing from mobile
3. If it works, firewall was the issue - re-enable and add proper rules
4. If it still doesn't work, it's a network/router issue

## Common Issues:

### Issue: "This site can't be reached" on mobile
**Cause:** Firewall blocking or router isolation
**Fix:** Add firewall rules, check router AP Isolation

### Issue: Page loads but API calls fail
**Cause:** CORS or proxy issue
**Fix:** Backend CORS should now allow network IPs (already fixed)

### Issue: Backend shows "listening on localhost:3001"
**Cause:** Backend wasn't restarted after code change
**Fix:** Restart backend server

### Issue: Port shows "LISTENING on 127.0.0.1" only
**Cause:** Server only bound to localhost
**Fix:** Ensure backend code has `app.listen(port, "0.0.0.0", ...)` and restart

## Quick Test Commands:

```powershell
# Check what's listening
Get-NetTCPConnection -LocalPort 8080,3001 | Select-Object LocalAddress, LocalPort, State

# Test backend from PC
Invoke-WebRequest -Uri "http://192.168.1.20:3001/api/products" -UseBasicParsing

# Test frontend from PC  
Invoke-WebRequest -Uri "http://192.168.1.20:8080" -UseBasicParsing
```

## If Still Not Working:
1. Check mobile browser console for specific errors
2. Try a different mobile device
3. Try accessing from another PC on the same network
4. Check if antivirus is blocking (temporarily disable to test)
5. Verify both devices are on the same subnet (same router, not guest network)
