# Alternative Ways to Test Locally

Since accessing via local IP isn't working, here are several alternatives:

## Option 1: Use localhost on PC (Simplest)

**For testing on the same PC:**
1. Open browser on your PC
2. Go to: `http://localhost:8080`
3. This works immediately, no network needed

**Note:** This only works on the PC where the server is running, not on mobile devices.

---

## Option 2: Use ngrok (Recommended for Mobile Testing)

**ngrok** creates a secure tunnel to your local server, making it accessible from anywhere.

### Setup Steps:

1. **Download ngrok:**
   - Go to: https://ngrok.com/download
   - Download for Windows
   - Extract `ngrok.exe` to a folder (e.g., `C:\ngrok\`)

2. **Sign up (Free):**
   - Create free account at https://dashboard.ngrok.com/signup
   - Get your authtoken from dashboard

3. **Configure ngrok:**
   ```powershell
   # In PowerShell, navigate to ngrok folder
   cd C:\ngrok
   
   # Authenticate (replace YOUR_TOKEN with your actual token)
   .\ngrok.exe config add-authtoken YOUR_TOKEN
   ```

4. **Start ngrok tunnel:**
   ```powershell
   # This creates a public URL that forwards to your localhost:8080
   .\ngrok.exe http 8080
   ```

5. **Access from mobile:**
   - ngrok will show a URL like: `https://abc123.ngrok-free.app`
   - Open this URL on your mobile device (anywhere, even on mobile data!)
   - The Web Share API will work because it's HTTPS!

### Benefits:
- ✅ Works from anywhere (mobile data, different WiFi)
- ✅ HTTPS (Web Share API will work!)
- ✅ No firewall/router configuration needed
- ✅ Free tier available

### Note:
- Free tier shows a warning page (click "Visit Site" to continue)
- URLs change each time you restart ngrok (unless you pay for static domain)

---

## Option 3: Use VS Code Port Forwarding

If you're using VS Code:

1. Open VS Code
2. Press `Ctrl+Shift+P`
3. Type "Port Forwarding" or "Forward a Port"
4. Enter port `8080`
5. VS Code will create a tunnel URL you can access

---

## Option 4: Use USB Tethering + ADB (Android)

If you have an Android device:

1. **Enable USB Debugging** on your Android device:
   - Settings → About Phone → Tap "Build Number" 7 times
   - Settings → Developer Options → Enable "USB Debugging"

2. **Connect phone via USB** to your PC

3. **Install ADB** (Android Debug Bridge):
   ```powershell
   # Using Chocolatey (if installed)
   choco install adb
   
   # Or download from: https://developer.android.com/studio/releases/platform-tools
   ```

4. **Forward port:**
   ```powershell
   adb reverse tcp:8080 tcp:8080
   ```

5. **Access on phone:**
   - Open browser on phone
   - Go to: `http://localhost:8080`
   - It will connect to your PC's server!

### Benefits:
- ✅ Works even if WiFi is different
- ✅ No network configuration needed
- ✅ Secure (USB connection)

---

## Option 5: Use Cloudflare Tunnel (Free, Permanent URL)

Similar to ngrok but with permanent free URLs:

1. **Sign up:** https://one.dash.cloudflare.com/
2. **Install cloudflared:**
   ```powershell
   # Download from: https://github.com/cloudflare/cloudflared/releases
   ```

3. **Create tunnel:**
   ```powershell
   cloudflared tunnel --url http://localhost:8080
   ```

4. **Access via the provided URL**

---

## Option 6: Use a Different Port

Sometimes port 8080 might be blocked. Try a different port:

1. **Edit `frontend/vite.config.ts`:**
   ```typescript
   server: {
     host: "0.0.0.0",
     port: 3000, // Change from 8080 to 3000
     // ... rest of config
   }
   ```

2. **Restart frontend server**

3. **Access:** `http://YOUR_IP:3000`

---

## Option 7: Use Windows Mobile Hotspot

Create a mobile hotspot from your PC:

1. **Settings → Network & Internet → Mobile Hotspot**
2. **Turn on "Mobile Hotspot"**
3. **Connect your phone to this hotspot**
4. **Find the hotspot IP** (usually shown in hotspot settings)
5. **Access:** `http://HOTSPOT_IP:8080`

---

## Quick Comparison:

| Method | Setup Time | Works on Mobile | HTTPS | Best For |
|--------|------------|-----------------|-------|----------|
| **localhost** | Instant | ❌ No | ❌ No | PC testing only |
| **ngrok** | 5 min | ✅ Yes | ✅ Yes | Quick mobile testing |
| **USB + ADB** | 10 min | ✅ Yes | ❌ No | Android devices |
| **Cloudflare** | 10 min | ✅ Yes | ✅ Yes | Permanent solution |
| **Different Port** | 2 min | ✅ Maybe | ❌ No | Port conflicts |

---

## Recommended: Use ngrok

For quick mobile testing with Web Share API support, **ngrok is the easiest**:

```powershell
# 1. Download ngrok.exe
# 2. Sign up at ngrok.com
# 3. Run:
.\ngrok.exe config add-authtoken YOUR_TOKEN
.\ngrok.exe http 8080

# 4. Use the https:// URL shown on your mobile device
```

The HTTPS URL from ngrok will make the Web Share API work perfectly!

---

## Troubleshooting

### If ngrok shows "Visit Site" warning:
- This is normal on free tier
- Click "Visit Site" button to continue
- Or upgrade to paid plan for no warning

### If USB ADB doesn't work:
- Make sure USB Debugging is enabled
- Try different USB cable
- Check if device drivers are installed

### If port forwarding doesn't work:
- Make sure backend is running on port 3001
- Check firewall isn't blocking the port
- Verify servers are listening on `0.0.0.0` not `127.0.0.1`
