# Email Notifications with Resend Integration

## Overview
Decompress uses transactional emails to keep customers and admins informed throughout the booking and event planning lifecycle. The platform currently has template-based emails that need to be integrated with Resend for actual delivery.

## Email Templates (8 Total)

### 1. **Booking Request Received** (`booking_received`)
**When**: User submits a booking request
**To**: Guest customer
**Purpose**: Confirm receipt and set expectations
**Contains**:
- Booking reference
- Venue name
- Date and preferred time
- Guest count
- Note: No payment taken yet

### 2. **Booking Approved** (`booking_approved`)
**When**: Admin approves booking (availability confirmed)
**To**: Guest customer
**Purpose**: Request payment
**Contains**:
- Booking reference
- Venue name and date
- Confirmed amount due
- Payment link (or wallet notice)
- CTA button to complete payment

### 3. **Booking Unavailable** (`booking_unavailable`)
**When**: Admin marks booking as unavailable
**To**: Guest customer
**Purpose**: Inform of unavailability, suggest alternatives
**Contains**:
- Booking reference
- Venue name and requested date
- Reason (venue unavailable)
- Invitation to browse alternatives

### 4. **Booking Confirmed** (`booking_confirmed`)
**When**: Payment successfully received
**To**: Guest customer
**Purpose**: Confirm completed booking with invoice
**Contains**:
- Booking reference
- Invoice number
- Venue name, date, time
- Amount paid
- Note: PDF invoice available

### 5. **Booking Cancelled** (`booking_cancelled`)
**When**: Admin or user cancels booking
**To**: Guest customer
**Purpose**: Confirm cancellation
**Contains**:
- Booking reference
- Venue name
- Cancellation reason (if provided)
- Support contact info

### 6. **Review Request** (`review_request`)
**When**: Admin triggers after booking is complete/fulfilled
**To**: Guest customer
**Purpose**: Request verified review
**Contains**:
- Booking reference
- Venue name
- Review link (with token)
- CTA button to leave review

### 7. **Event Request Received** (`event_request_received`)
**When**: User submits event planning request
**To**: Guest customer
**Purpose**: Acknowledge event planning enquiry
**Contains**:
- Event request reference
- Service level (Coordination / Full Planning / Premium)
- Preferred date
- Guest count
- Note: Team will follow up with quote

### 8. **Event Quote Ready** (`event_quote_ready`)
**When**: Admin provides quote for event request
**To**: Guest customer
**Purpose**: Share custom event quote
**Contains**:
- Event request reference
- Service level
- Quoted amount
- Instructions to confirm/proceed

## Email Branding

All emails use consistent Decompress branding:
- **Brand colors**: Deep Navy header (#123B60), Teal CTAs (#13A6A3), Gold buttons (#D8A31E)
- **Logo**: "Decompress" text header with tagline "Curated Social Experiences & Venue Concierge"
- **Layout**: Rounded white card on light gray background
- **Footer**: Teal background with support email contact
- **Fonts**: System fonts for compatibility (-apple-system, BlinkMacSystemFont, Segoe UI, Roboto)

## Current Implementation

### Email Template Builder
Location: `src/lib/email-templates.ts`

The `buildTransactionalEmail()` function:
- Takes template key and payload
- Generates HTML and plain text versions
- Applies consistent branding
- Returns email metadata for logging

### Email Recording (Local Logging)
Location: `src/context/DecompressContext.tsx`

Currently emails are:
- Built using templates
- Logged to `emailLogs` state (localStorage)
- Viewable in Admin Console → Emails tab
- **NOT actually sent** (no SMTP/API integration)

### Admin Email Viewer
Location: `app/admin/page.tsx` → Emails tab

Admins can:
- View all triggered emails
- Preview HTML rendering
- See plain text version
- Filter by template type

## Resend Integration Requirements

### 1. Install Resend SDK
```bash
npm install resend
```

### 2. Environment Variables
Add to `.env.local` and `.env.production`:
```env
RESEND_API_KEY=re_xxxxxxxxxxxxxxxxxxxx
RESEND_FROM_EMAIL=notifications@decompresshub.com
RESEND_FROM_NAME=Decompress Concierge
```

### 3. Verify Domain in Resend
- Add `decompresshub.com` to Resend
- Configure DNS records (SPF, DKIM, DMARC)
- Verify domain ownership
- Wait for DNS propagation (~24-48 hours)

### 4. Create Email Sending API Route

**File**: `app/api/send-email/route.ts`

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

export async function POST(request: NextRequest) {
  try {
    const { to, subject, htmlBody, plainTextBody } = await request.json();

    const data = await resend.emails.send({
      from: `${process.env.RESEND_FROM_NAME} <${process.env.RESEND_FROM_EMAIL}>`,
      to: [to],
      subject,
      html: htmlBody,
      text: plainTextBody,
    });

    return NextResponse.json({ success: true, messageId: data.id });
  } catch (error) {
    console.error('Error sending email:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to send email' },
      { status: 500 }
    );
  }
}
```

### 5. Update Email Recording Function

**File**: `src/context/DecompressContext.tsx`

Modify the `recordEmail` callback to actually send emails:

```typescript
const recordEmail = useCallback(
  async (template: EmailTemplateKey, payload: Omit<EmailTemplatePayload, 'supportEmail'>) => {
    const built = buildTransactionalEmail(template, {
      ...payload,
      supportEmail: siteSettings.supportEmail,
    });

    const log: EmailNotificationLog = {
      id: generateSecureToken('email'),
      ...built,
      sentAtUtc: new Date().toISOString(),
      provider: 'resend',
    };

    // Send via Resend API (server-side only)
    if (typeof window !== 'undefined') {
      try {
        const response = await fetch('/api/send-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: built.to,
            subject: built.subject,
            htmlBody: built.htmlBody,
            plainTextBody: built.plainTextBody,
          }),
        });

        if (!response.ok) {
          console.error('Failed to send email via Resend');
        }
      } catch (error) {
        console.error('Error calling send-email API:', error);
      }
    }

    // Keep local log for admin viewing
    setEmailLogs((prev) => [log, ...prev]);
  },
  [siteSettings.supportEmail]
);
```

### 6. Optional: Store Email Logs in Supabase

If you want email logs persisted in the database (not just localStorage):

**Add to `src/lib/supabase/data.ts`**:
```typescript
export async function createEmailLog(log: Partial<EmailNotificationLog>) {
  const supabase = createClient();
  const dbLog = buildInsertPayload(log);
  
  const { data, error } = await supabase
    .from('email_logs')
    .insert(dbLog)
    .select()
    .single();

  if (error) throw error;
  return fromDatabase<EmailNotificationLog>(data);
}

export async function getEmailLogs(): Promise<EmailNotificationLog[]> {
  const supabase = createClient();
  
  const { data, error } = await supabase
    .from('email_logs')
    .select('*')
    .order('sent_at', { ascending: false });

  if (error) {
    console.error('Error fetching email logs:', error);
    return [];
  }

  return fromDatabaseArray<EmailNotificationLog>(data);
}
```

**Add migration** (optional):
```sql
-- supabase/migrations/20250111000000_email_logs.sql
CREATE TABLE email_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  template VARCHAR(50) NOT NULL,
  recipient_email VARCHAR(255) NOT NULL,
  subject VARCHAR(500) NOT NULL,
  preview_text TEXT,
  html_body TEXT NOT NULL,
  plain_text_body TEXT NOT NULL,
  related_reference VARCHAR(50),
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  provider VARCHAR(50) NOT NULL,
  message_id VARCHAR(255),
  status VARCHAR(30) DEFAULT 'sent',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_email_logs_reference ON email_logs(related_reference);
CREATE INDEX idx_email_logs_sent_at ON email_logs(sent_at DESC);
```

## Testing Email Delivery

### Development Testing
1. Use Resend's test mode (emails sent to your verified email only)
2. Check Resend dashboard for delivery status
3. View emails in Admin Console → Emails tab

### Production Testing Checklist
- [ ] Domain verified in Resend
- [ ] DNS records configured (SPF, DKIM, DMARC)
- [ ] Environment variables set in Vercel
- [ ] Test booking flow end-to-end
- [ ] Verify all 8 email templates render correctly
- [ ] Check spam folder (adjust content if needed)
- [ ] Monitor Resend dashboard for bounces/complaints

## Email Triggers Summary

| Trigger Point | Email Template | Recipient | Sent By |
|---------------|----------------|-----------|---------|
| User submits booking | `booking_received` | Customer | System (immediate) |
| Admin approves booking | `booking_approved` | Customer | Admin action |
| Admin marks unavailable | `booking_unavailable` | Customer | Admin action |
| Payment completed | `booking_confirmed` | Customer | System (after payment) |
| Booking cancelled | `booking_cancelled` | Customer | Admin or system |
| Admin requests review | `review_request` | Customer | Admin action |
| Event request submitted | `event_request_received` | Customer | System (immediate) |
| Admin provides quote | `event_quote_ready` | Customer | Admin action |

## Admin Notifications (Future Enhancement)

Consider adding admin notifications for:
- **New booking received** → Email to `decompresshub@gmail.com`
- **New event request** → Email to `decompresshub@gmail.com`
- **Payment received** → Email to `decompresshub@gmail.com`
- **Review submitted** → Email to admins

These would use the same Resend integration but target admin emails.

## Rate Limits & Costs

**Resend Pricing** (as of 2024):
- Free tier: 100 emails/day, 3,000 emails/month
- Pro plan: $20/month for 50,000 emails
- Scales with volume

**Recommended Plan**: Start with free tier, upgrade to Pro once you exceed 100 bookings/day.

## Deliverability Best Practices

1. **Domain Authentication**: Complete SPF, DKIM, DMARC setup
2. **From Address**: Use `notifications@decompresshub.com` (not noreply@)
3. **Subject Lines**: Clear, non-spammy (avoid ALL CAPS, excessive punctuation)
4. **Plain Text Version**: Always include (required for accessibility)
5. **Unsubscribe Link**: Not required for transactional emails, but consider for marketing
6. **Monitor Metrics**: Track open rates, bounce rates, spam complaints in Resend dashboard

## Security Considerations

- **API Key**: Store in environment variables, never in code
- **Rate Limiting**: Implement on `/api/send-email` route to prevent abuse
- **Validation**: Verify email addresses before sending
- **Logging**: Keep email logs for audit trail (but don't log full HTML to database)

## Implementation Steps

1. **Install Resend SDK** (`npm install resend`)
2. **Add environment variables** (`.env.local`, Vercel)
3. **Verify domain in Resend** (configure DNS)
4. **Create API route** (`app/api/send-email/route.ts`)
5. **Update `recordEmail` function** to call API
6. **Test all 8 email templates** in development
7. **Deploy to production** and monitor Resend dashboard
8. **(Optional) Add email logs table** to Supabase schema

## Support & Documentation

- **Resend Docs**: https://resend.com/docs
- **Resend Dashboard**: https://resend.com/dashboard
- **Email Template Code**: `src/lib/email-templates.ts`
- **Email Triggers**: `src/context/DecompressContext.tsx`

---

**Last Updated**: January 2025  
**Status**: Email templates complete, Resend integration pending  
**Priority**: High (required for production launch)
