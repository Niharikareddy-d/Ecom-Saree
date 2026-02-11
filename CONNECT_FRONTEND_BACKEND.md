# Connect Frontend (Vercel) & Backend (Render)

---

## 1. Vercel (Frontend) – point to backend

1. Go to **Vercel** → **ecom2** → **Settings** → **Environment Variables**
2. Add or update:

| Name | Value |
|------|-------|
| `VITE_API_BASE_URL` | `https://ecom-9o23.onrender.com` |

*(Use your real Render backend URL if different.)*

3. **Deployments** → **Redeploy** (env vars are applied only on new builds)

---

## 2. Render (Backend) – allow frontend CORS

1. Go to **Render** → **Ecom** → **Environment**
2. Add or update (use your current Vercel domains):

| Name | Value |
|------|-------|
| `FRONTEND_URL` | `https://ecom2-git-production-prashi4515-gmailcoms-projects.vercel.app` |
| `ALLOWED_ORIGINS` | `https://ecom2-git-production-prashi4515-gmailcoms-projects.vercel.app,https://ecom2-8di3lar6z-prashi4515-gmailcoms-projects.vercel.app` |

*(Vercel domains can change. Check your deployment's Domains section and add all listed URLs.)*

3. **Manual Deploy** if needed (Render may redeploy automatically)

---

## 3. Verify

1. Open the Vercel site (e.g. https://ecom2-git-production-prashi4515-gmailcoms-projects.vercel.app) and check products load
2. Open DevTools → **Network** → filter by "Fetch/XHR"
3. API requests should go to `https://ecom-9o23.onrender.com/api/...`

---

## Quick copy-paste

**Vercel**
```
VITE_API_BASE_URL=https://ecom-9o23.onrender.com
```

**Render**
```
FRONTEND_URL=https://ecom2-git-production-prashi4515-gmailcoms-projects.vercel.app
ALLOWED_ORIGINS=https://ecom2-git-production-prashi4515-gmailcoms-projects.vercel.app,https://ecom2-8di3lar6z-prashi4515-gmailcoms-projects.vercel.app
```
