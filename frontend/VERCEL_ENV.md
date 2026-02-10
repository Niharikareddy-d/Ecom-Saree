# Vercel Environment Variables

Add these in **Vercel** → **Project** → **Settings** → **Environment Variables**.

Use **Production** (and **Preview** if you want them in preview deploys).

---

## Required

| Name | Value |
|------|-------|
| `VITE_API_BASE_URL` | `https://ecomb.speshwayhrms.com` |

Replace with your actual backend URL if different. **No trailing slash.**

---

## Optional (recommended)

| Name | Value |
|------|-------|
| `VITE_APP_NAME` | `Saree Elegance` |
| `VITE_API_BASE` | `/api` |
| `VITE_BASE_URL` | `/` |
| `VITE_RAZORPAY_KEY_ID` | `rzp_live_xxxxx` (from Razorpay Dashboard) |

---

## Copy-paste (Production)

```
VITE_API_BASE_URL=https://ecomb.speshwayhrms.com
VITE_APP_NAME=Saree Elegance
VITE_API_BASE=/api
VITE_BASE_URL=/
```

**Important:** After adding, **redeploy** so new values are applied.
