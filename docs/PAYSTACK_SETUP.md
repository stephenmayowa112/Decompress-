# Paystack Integration Setup Guide

## Overview
Decompress now supports Paystack for processing real payments in Nigeria (NGN). This guide walks you through the complete setup.

## Prerequisites
- Paystack account (sign up at https://paystack.com)
- Business verified with Paystack (required for live payments)
- Access to your Paystack Dashboard

## Step 1: Get Your Paystack API Keys

### For Testing (Test Mode)
1. Log into https://dashboard.paystack.com
2. Click on **Settings** → **API Keys & Webhooks**
3. Copy your **Test Public Key** (starts with `pk_test_`)
4. Copy your **Test Secret Key** (starts with `sk_test_`)

### For Production (Live Mode)
1. Complete KYC verification with Paystack
2. Activate your live account
3. Go to **Settings** → **API Keys & Webhooks**
4. Copy your **Live Public Key** (starts with `pk_live_`)
5. Copy your **Live Secret Key** (starts with `sk_live_`)

⚠️ **Never commit secret keys to git or expose them in client-side code!**

## Step 2: Configure Environment Variables

### Local Development (.env.local)
```bash
# Switch to Paystack provider
PAYMENT_PROVIDER="paystack"

# Paystack API Keys (use test keys for development)
NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY="pk_test_your_public_key_here"
PAYSTACK_SECRET_KEY="sk_test_your_secret_key_here"
```

### Production (.env.production or Vercel)
```bash
# Switch to Paystack provider
PAYMENT_PROVIDER="paystack"

# Paystack API Keys (use LIVE keys for production)
NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY="pk_live_your_public_key_here"
PAYSTACK_SECRET_KEY="sk_live_your_secret_key_here"
```

## Step 3: Configure Paystack Webhooks

Webhooks notify your app when payments are completed.

### Webhook URL (Required)
Your webhook endpoint: `https://www.decompresshub.com/api/payments/webhook`

For testing with ngrok or local: `https://your-ngrok-url.ngrok.io/api/payments/webhook`

### Setup Webhook in Paystack Dashboard
1. Go to **Settings** → **API Keys & Webhooks**
2. Scroll to **Webhook URL** section
3. Enter your webhook URL: `https://www.decompresshub.com/api/payments/webhook`
4. Click **Save Changes**

### Webhook Events to Enable
Make sure these events are enabled:
- ✅ `charge.success` - Payment completed successfully
- ✅ `transfer.success` - Refund completed (if using)
- ✅ `transfer.failed` - Refund failed (if using)

### Test Your Webhook
1. Use Paystack's webhook tester in the dashboard
2. Send a test `charge.success` event
3. Verify your app receives and processes it correctly

## Step 4: Configure Callback URL Whitelist (Optional but Recommended)

The callback URL is where customers return after payment. It's set dynamically per transaction, but Paystack allows you to whitelist approved domains for security.

### Your Callback URLs:
- **Production:** `https://www.decompresshub.com/api/payments/paystack/callback`
- **Alternative (without www):** `https://decompresshub.com/api/payments/paystack/callback`
- **Local Testing:** `http://localhost:3000/api/payments/paystack/callback`

### Whitelist Callback Domains (Recommended)
1. Go to **Settings** → **API Keys & Webhooks**
2. Look for **Callback URL** or **Whitelisted Domains** section
3. Add these domains:
   - `www.decompresshub.com`
   - `decompresshub.com`
   - `localhost` (for testing only)
4. Click **Save**

**Note:** The callback URL is automatically constructed from your `APP_URL` environment variable:
```
APP_URL + "/api/payments/paystack/callback"
```

So when `APP_URL=https://www.decompresshub.com`, callback becomes:
`https://www.decompresshub.com/api/payments/paystack/callback`

## Step 5: Set Environment Variables Correctly

### Using Paystack Test Mode

**Test Cards (Always Use These in Test Mode):**

✅ **Successful Payment:**
- Card Number: `5061 4604 1012 0223 210`
- CVV: `123`
- Expiry: Any future date
- PIN: `1234`
- OTP: `123456`

❌ **Failed Payment (Insufficient Funds):**
- Card Number: `5062 8220 1024 5007 141`
- CVV: `123`
- Expiry: Any future date

🔄 **Timeout Scenario:**
- Card Number: `5060 9902 5000 0000 00`
- CVV: `123`
- Expiry: Any future date

### Testing Flow
1. Create a booking in your app
2. Proceed to payment
3. Use a Paystack test card
4. Complete the payment flow
5. Verify booking status updates to "confirmed"
6. Check Paystack dashboard for the transaction

### Verify Webhook Works
1. Make a test payment
2. Check your app logs for webhook reception
3. Verify payment status updates in database
4. Check Paystack dashboard → Webhooks → Logs for delivery status

## Step 6: Go Live Checklist

Before switching to live mode:

- [ ] Paystack account fully verified (KYC complete)
- [ ] Business documents submitted and approved
- [ ] Live API keys generated
- [ ] Webhook URL configured with HTTPS (not HTTP)
- [ ] SSL certificate valid on your domain
- [ ] Environment variables updated with LIVE keys
- [ ] Test mode thoroughly tested
- [ ] Refund process tested
- [ ] Error handling verified
- [ ] Payment receipts/invoices working
- [ ] Customer support ready for payment issues

### Switch to Live Mode
1. Update `.env.production` with live keys:
   ```bash
   PAYMENT_PROVIDER="paystack"
   NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY="pk_live_your_key"
   PAYSTACK_SECRET_KEY="sk_live_your_key"
   ```

2. Deploy to production (Vercel):
   - Add environment variables in Vercel dashboard
   - Redeploy the application

3. Update Paystack webhook URL to production domain

4. Make a small test payment with a real card

5. Monitor closely for the first few transactions

## Payment Flow Overview

### 1. Customer Initiates Payment
- Customer completes booking form
- System creates pending booking + payment record
- Customer clicks "Pay Now"

### 2. Paystack Checkout
- App calls `/api/payments/paystack/initialize`
- Server creates Paystack transaction
- Customer redirected to Paystack checkout page
- Customer enters card details on Paystack (secure)
- Paystack processes payment

### 3. Payment Completion
- Paystack redirects to callback URL
- App verifies transaction with Paystack API
- Customer sees success/failure message

### 4. Webhook Confirmation
- Paystack sends webhook to your server
- Server verifies webhook signature (HMAC-SHA512)
- Payment status updated in database
- Booking status updated to "confirmed"
- Confirmation email sent to customer

## Code Integration

### Initialize Payment (Client-Side)
```typescript
// When customer clicks "Pay Now"
const response = await fetch('/api/payments/paystack/initialize', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    paymentId: payment.id,
    email: customer.email,
  }),
});

const { checkoutUrl } = await response.json();
window.location.href = checkoutUrl; // Redirect to Paystack
```

### Verify Payment (Server-Side)
```typescript
import { verifyPaystackTransaction } from '@/src/lib/payments/paystack';

const result = await verifyPaystackTransaction(reference);

if (result.status === 'success') {
  // Payment successful - update booking
} else {
  // Payment failed - handle error
}
```

## Environment Variables Reference

| Variable | Description | Example |
|----------|-------------|---------|
| `PAYMENT_PROVIDER` | Active payment provider | `paystack` or `mock_sandbox` |
| `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY` | Paystack public key (client-safe) | `pk_test_...` or `pk_live_...` |
| `PAYSTACK_SECRET_KEY` | Paystack secret key (server-only) | `sk_test_...` or `sk_live_...` |
| `APP_URL` | Your app's URL for callbacks | `https://www.decompresshub.com` |

## API Routes Created

### `/api/payments/paystack/initialize` (POST)
Initialize a Paystack transaction and get checkout URL.

**Request:**
```json
{
  "paymentId": "payment-id",
  "email": "customer@example.com"
}
```

**Response:**
```json
{
  "success": true,
  "checkoutUrl": "https://checkout.paystack.com/...",
  "reference": "BOOKING-REF-timestamp"
}
```

### `/api/payments/paystack/callback` (GET)
Handle customer redirect after payment.

**Query Params:**
- `reference` - Payment reference
- `trxref` - Transaction reference (Paystack sends this too)

**Behavior:**
- Verifies payment with Paystack API
- Redirects to success or error page

### `/api/payments/webhook` (POST)
Receive and process Paystack webhooks.

**Headers:**
- `x-paystack-signature` - HMAC-SHA512 signature for verification

**Security:**
- Verifies webhook signature
- Prevents duplicate processing (idempotency)
- Returns 401 for invalid signatures

## Security Best Practices

1. **Never expose secret keys:**
   - Only use `NEXT_PUBLIC_*` prefix for public keys
   - Keep secret keys in server-side code only

2. **Always verify webhooks:**
   - Webhook handler verifies HMAC signature
   - Prevents fraudulent payment confirmations

3. **Use HTTPS in production:**
   - Paystack requires HTTPS for webhooks
   - SSL certificate must be valid

4. **Validate amounts:**
   - Always verify payment amount matches booking
   - Check currency is correct (NGN)

5. **Handle failures gracefully:**
   - Log payment errors for debugging
   - Show clear error messages to users
   - Provide retry options

## Troubleshooting

### "Invalid API Key" Error
- Check you're using the correct key (test vs live)
- Verify no extra spaces in environment variable
- Restart dev server after changing .env.local

### Webhook Not Received
- Verify webhook URL is publicly accessible
- Check Paystack dashboard → Webhooks → Logs
- Ensure webhook URL uses HTTPS (not HTTP) in production
- Check server logs for incoming requests

### "Amount Mismatch" Error
- Paystack uses kobo (smallest unit): ₦100 = 10000 kobo
- Verify amountMinor is in kobo (multiply Naira by 100)
- Check currency is set to 'NGN'

### Payment Succeeds But Booking Not Updated
- Check webhook is configured correctly
- Verify webhook signature validation passes
- Check database RLS policies allow updates
- Review server logs for errors

### Test Cards Not Working
- Ensure using test mode keys (pk_test_*, sk_test_*)
- Use exact test card numbers from Paystack docs
- Try different test scenarios (success, failure, timeout)

## Support & Resources

- **Paystack Documentation:** https://paystack.com/docs
- **API Reference:** https://paystack.com/docs/api/
- **Test Cards:** https://paystack.com/docs/payments/test-payments/
- **Webhook Guide:** https://paystack.com/docs/payments/webhooks/
- **Paystack Support:** support@paystack.com
- **Dashboard:** https://dashboard.paystack.com

## Next Steps

After Paystack is working:
1. Test thoroughly in test mode
2. Set up refund process (if needed)
3. Configure email notifications for payments
4. Set up payment analytics/reporting
5. Train support team on payment issues
6. Plan go-live date
7. Switch to live keys and deploy
