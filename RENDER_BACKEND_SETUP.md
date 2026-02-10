# Backend Deployment on Render

Guide to deploy your Express backend to Render so the Vercel frontend can fetch real data.

---

## 1. Create a Web Service on Render

1. Go to [dashboard.render.com](https://dashboard.render.com) → **New** → **Web Service**
2. Connect **GitHub** and select the `prashanthspeshway/Ecom` repository
3. Configure as below:

---

## 2. Basic Settings

| Field | Value |
|-------|-------|
| **Name** | `ecom-backend` (or any name) |
| **Region** | Oregon (US West) or closest to you |
| **Branch** | `production` |
| **Root Directory** | `backend` |
| **Runtime** | `Node` |

---

## 3. Build & Start Commands

| Field | Value |
|-------|-------|
| **Build Command** | `npm install` |
| **Start Command** | `npm start` |

**Note:** Your backend uses npm, not yarn. Clear any `$ yarn` and use `npm install`.

---

## 4. Instance Type

- **Free** ($0) – sleeps after 15 min idle, cold starts
- **Starter** ($7/mo) – always on, no cold starts

---

## 5. Environment Variables (Required)

In **Environment** → **Add Environment Variable**, add:

### Required (minimum to run)

```
NODE_ENV=production
PORT=10000
```

*(Render uses `PORT` from env; default is 10000.)*

```
FRONTEND_URL=https://ecom2-teal.vercel.app
ALLOWED_ORIGINS=https://ecom2-teal.vercel.app,https://ecom2-*.vercel.app
PUBLIC_BASE_URL=https://ecom-backend.onrender.com
```

*(Replace `ecom-backend.onrender.com` with your actual Render URL after first deploy.)*

### Security (required for auth)

```
JWT_SECRET=<generate-32-char-string>
ADMIN_INVITE_CODE=<your-secure-code>
```

Generate JWT secret:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Database (optional – uses JSON files if empty)

```
MONGO_URI=
DB_NAME=ecom
```

If you have MongoDB Atlas, use:
```
MONGO_URI=mongodb+srv://user:pass@cluster.mongodb.net/ecom
DB_NAME=ecom
```

### Optional (Razorpay, SMTP, S3)

```
RAZORPAY_KEY_ID=rzp_live_xxxxx
RAZORPAY_KEY_SECRET=your-secret
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
SMTP_FROM=your-email@gmail.com
```

---

## 6. Deploy

1. Click **Create Web Service**
2. Wait for the first deploy to finish
3. Copy your backend URL (e.g. `https://ecom-backend.onrender.com`)
4. Update env vars:
   - `PUBLIC_BASE_URL` = your Render backend URL
   - Add this URL to `ALLOWED_ORIGINS` if needed
5. In **Vercel** (frontend): set `VITE_API_BASE_URL` = your Render backend URL
6. Redeploy the Vercel frontend

---

## 7. Update Frontend (Vercel)

After the backend is live on Render:

1. **Vercel** → **ecom2** → **Settings** → **Environment Variables**
2. Set `VITE_API_BASE_URL` = `https://your-render-backend-url.onrender.com` (no trailing slash)
3. **Deployments** → **Redeploy**

---

## 8. CORS (Backend on Render)

In Render env vars, ensure:

```
ALLOWED_ORIGINS=https://ecom2-teal.vercel.app,https://ecom2-*.vercel.app
```

*(Add all domains where your frontend is served.)*

---

## Quick Reference

| Render Field | Value |
|--------------|-------|
| Root Directory | `backend` |
| Build Command | `npm install` |
| Start Command | `npm start` |
| Branch | `production` |
