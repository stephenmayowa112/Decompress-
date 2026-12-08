# Resend Email Setup Guide

## Overview
This guide walks through setting up Resend for email delivery in Decompress. Resend integration is now complete in the codebase - you just need to configure the API key and verify your domain.

## ✅ Implementation Status

**Completed**:
- ✅ Resend SDK installed (`npm install resend`)
- ✅ Email sending API route created (`app/api/send-email/route.ts`)
- ✅ `recordEmail` function updated to send via Resend
- ✅ Environment variables configured in `.env.local` and `.env.example`
- ✅ Error handling and fallback logic
- ✅ All 8 email templates ready

**Pending**:
- ⏳ Get Resend API key
- ⏳ Verify domain in Resend
- ⏳ Configure DNS records (SPF, DKIM, DMARC)
- ⏳ Add API key to environment variables
- ⏳ Test email delivery

## Step 1: Create Resend Account

1. Go to https://resend.com
2. Sign up for a free account
3. Verify your email address

**Free Tier Limits**:
- 100 emails/day
- 3,000 emails/month
- Perfect for initial testing and low-volume production

## Step 2: Get Your API Key

1. Log in to Resend Dashboard: https://resend.com/api-keys
2. Click **"Create API Key"**
3. Name it: `Decompress Production` or `Decompress Development`
4. Select permissions: **"Full Access"** (or "Sending access" for production)
5. Click **Create**
6. Copy the API key (starts with `re_...`)
7. **Important**: Save it immediately - you won't see it again!

## Step 3: Add Domain to Resend

1. Go to https://resend.com/domains
2. Click **"Add Domain"**
3. Enter: `decompresshub.com`
4. Click **"Add"**

You'll see DNS records that need to be configured.

## Step 4: Configure DNS Records

You need to add these DNS records to your domain (at your domain registrar or DNS provider):

### SPF Record
**Type**: TXT  
**Name**: `@` or `decompresshub.com`  
**Value**: Provided by Resend (looks like `v=spf1 include:amazonses.com ~all`)

### DKIM Records (3 records)
**Type**: CNAME  
**Name**: Each provided by Resend (e.g., `resend._domainkey`)  
**Value**: Provided by Resend (points to AWS SES)

### DMARC Record
**Type**: TXT  
**Name**: `_dmarc` or `_dmarc.decompresshub.com`  
**Value**: `v=DMARC1; p=none; rua=mailto:decompresshub@gmail.com`

**Example for Namecheap/GoDaddy**:
1. Log in to domain registrar
2. Go to DNS Management
3. Add each record type with the values from Resend
4. Save changes
5. Wait for DNS propagation (can take 24-48 hours)

## Step 5: Verify Domain in Resend

1. After adding DNS records, wait 10-30 minutes
2. Return to Resend Domains page
3. Click **"Verify"** next to `decompresshub.com`
4. Status should change from "Pending" to "Verified" (green checkmark)

If verification fails:
- Wait longer (DNS can take up to 48 hours)
- Check DNS records are correct (no typos)
- Use DNS checker tool: https://mxtoolbox.com/

## Step 6: Configure Environment Variables

### Development (`.env.local`)
Add your Resend API key:
```env
RESEND_API_KEY="re_your_actual_api_key_here"
RESEND_FROM_EMAIL="notifications@decompresshub.com"
RESEND_FROM_NAME="Decompress Concierge"
```

### Production (Vercel)
1. Go to Vercel Dashboard → Your Project → Settings → Environment Variables
2. Add these variables:
   - `RESEND_API_KEY` = `re_...` (your API key)
   - `RESEND_FROM_EMAIL` = `notifications@decompresshub.com`
   - `RESEND_FROM_NAME` = `Decompress Concierge`
3. Click **Save**
4. Redeploy your app for changes to take effect

## Step 7: Test Email Delivery

### Development Testing

1. Make sure dev server is running: `npm run dev`
2. Sign in to the app
3. Submit a test booking request
4. Check console logs for: `Email sent successfully via Resend: re_...`
5. Check Resend Dashboard → Logs to see the sent email

### Production Testing

1. Deploy to production
2. Submit a real booking on https://www.decompresshub.com
3. Check recipient's inbox (and spam folder)
4. Monitor Resend Dashboard for delivery status

### Test Checklist

- [ ] **Booking Request Received** - Submit a booking
- [ ] **Booking Approved** - Admin approves a booking
- [ ] **Booking Confirmed** - Complete payment
- [ ] **Review Request** - Admin requests review
- [ ] **Event Request Received** - Submit event planning request
- [ ] **Event Quote Ready** - Admin provides quote

## Step 8: Monitor Email Delivery

### Resend Dashboard
- **Logs**: https://resend.com/logs - View all sent emails
- **Domains**: https://resend.com/domains - Check domain health
- **API Keys**: https://resend.com/api-keys - Manage keys

### Key Metrics to Watch
- **Delivery Rate**: Should be >95%
- **Bounce Rate**: Should be <5%
- **Spam Complaints**: Should be <0.1%
- **Open Rate**: 20-40% is typical for transactional emails

### Admin Email Viewer
Built-in email viewer at `/admin` → Emails tab:
- View all emails sent by the system
- Preview HTML rendering
- See plain text version
- Check delivery status

## Troubleshooting

### "Email service not configured" error
**Cause**: `RESEND_API_KEY` is missing or invalid  
**Fix**: Add valid API key to `.env.local` and restart dev server

### Emails not being delivered
**Cause**: Domain not verified in Resend  
**Fix**: Complete domain verification (Steps 4-5)

### Emails going to spam
**Causes**:
- Domain not verified
- Missing SPF/DKIM/DMARC records
- Content triggers spam filters

**Fixes**:
- Verify all DNS records are correct
- Avoid spam trigger words in subject lines
- Use plain language in email content
- Warm up domain (send gradually increasing volume)

### "Invalid email address" error
**Cause**: Email format validation failed  
**Fix**: Check recipient email is valid format

### Rate limit exceeded
**Cause**: Free tier limit reached (100/day or 3,000/month)  
**Fix**: Upgrade to Pro plan ($20/month for 50,000 emails)

## Security Best Practices

1. **Never commit API keys** to git (already in `.gitignore`)
2. **Use environment variables** for all secrets
3. **Rotate API keys** periodically (every 6-12 months)
4. **Monitor for unauthorized usage** in Resend dashboard
5. **Use different keys** for development and production

## Email Sending Flow

```mermaid
graph LR
    A[User Action] --> B[recordEmail]
    B --> C[buildTransactionalEmail]
    C --> D[POST /api/send-email]
    D --> E[Resend API]
    E --> F[Email Delivered]
    B --> G[Local Log]
    G --> H[Admin Viewer]
```

## Cost Estimation

**Free Tier** (included):
- 100 emails/day = ~3,000/month
- Good for: Testing, initial launch, <30 bookings/day

**Pro Plan** ($20/month):
- 50,000 emails/month
- Good for: Production use, up to ~1,600 bookings/day

**Enterprise** (custom pricing):
- Unlimited volume
- Dedicated IP
- SLA guarantees

## Next Steps After Setup

1. ✅ **Verify domain** - Complete DNS configuration
2. ✅ **Add API key** - To `.env.local` and Vercel
3. ✅ **Test emails** - Send test booking to yourself
4. ✅ **Monitor dashboard** - Check delivery rates
5. 🔄 **Plan upgrade** - When you exceed free tier limits

## Support Resources

- **Resend Docs**: https://resend.com/docs
- **Resend Status**: https://status.resend.com
- **Resend Support**: support@resend.com
- **DNS Setup Help**: https://resend.com/docs/dashboard/domains/introduction

## Alternative: Development-Only Testing

If you just want to test emails in development without full Resend setup:

1. Use Resend's **test mode** (emails only sent to verified addresses)
2. Add your personal email to Resend verified senders
3. All emails will go to your inbox for testing
4. Set up full domain verification before production launch

---

**Last Updated**: January 2025  
**Status**: Code ready, awaiting Resend configuration  
**Files Modified**:
- `app/api/send-email/route.ts` (created)
- `src/context/DecompressContext.tsx` (recordEmail updated)
- `.env.local` and `.env.example` (Resend variables added)
- `package.json` (Resend SDK installed)
