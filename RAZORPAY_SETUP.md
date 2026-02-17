# Razorpay "Authentication Failed" (401) Fix

If you see **"Failed to create payment order"** and your backend logs show `401 Authentication failed`, your Razorpay API credentials are invalid or missing.

## Quick fix

1. **Get your Razorpay keys**
   - Go to [Razorpay Dashboard → API Keys](https://dashboard.razorpay.com/app/keys)
   - Create test keys (or use live keys for production)
   - Copy the **Key ID** (starts with `rzp_test_` or `rzp_live_`) and **Key Secret**

2. **Add to `backend/.env`**
   ```env
   RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxx
   RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxxxxxxxxxxxx
   ```
   - No quotes or extra spaces
   - Key ID and Key Secret must be from the same Razorpay account

3. **Restart the backend**
   ```bash
   # Stop the server (Ctrl+C), then:
   npm run dev
   ```

## Alternative: Cash on Delivery

Until Razorpay is configured, you can use **Cash on Delivery** on the checkout page to place orders without online payment.
