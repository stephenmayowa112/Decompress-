# Admin Accounts Configuration

## Overview
Admin accounts have full access to the Admin Operations Console (`/admin`), where they can manage bookings, settlements, event planning requests, reviews, support enquiries, venue settings, and site configuration.

## Current Admin Accounts

The following email addresses are configured as admin accounts in the platform:

1. **stephenmayowa112@gmail.com** (Developer)
2. **onwukavivian9@gmail.com** (Product Manager)
3. **decompresshub@gmail.com** (Support Email)

## How Admin Access Works

Admin access is determined in `src/context/DecompressContext.tsx` through the `SUPER_ADMIN_EMAILS` Set:

```typescript
const SUPER_ADMIN_EMAILS = new Set([
  'stephenmayowa112@gmail.com',
  'onwukavivian9@gmail.com',
  'decompresshub@gmail.com',
]);
```

### Requirements for Admin Access

1. **Email must be in the SUPER_ADMIN_EMAILS set** (case-insensitive)
2. **Email must be verified** via Supabase Auth confirmation
3. User must be signed in to the platform

### Admin Privileges

Once signed in with an admin account, users have access to:

- **Bookings Management**: Approve/reject booking requests, generate payment links
- **Finance & Settlements**: Track payments, create invoices, manage settlements
- **Event Planning**: Review event briefs, provide quotations, update request status
- **CMS**: Publish/unpublish FAQ items, moderate reviews, manage support enquiries
- **Venue & Settings**: Edit venue details, update site-wide settings
- **Email Logs**: View all transactional emails sent by the system

## Adding New Admin Accounts

To add a new admin account:

1. Open `src/context/DecompressContext.tsx`
2. Locate the `SUPER_ADMIN_EMAILS` Set (around line 420)
3. Add the new email address to the Set:
   ```typescript
   const SUPER_ADMIN_EMAILS = new Set([
     'stephenmayowa112@gmail.com',
     'onwukavivian9@gmail.com',
     'decompresshub@gmail.com',
     'newemail@example.com', // Add here
   ]);
   ```
4. Commit and deploy the changes
5. The user must register/sign in and verify their email to gain admin access

## Admin Account Setup

### For Existing Accounts (decompresshub@gmail.com)
1. Sign in at `https://www.decompresshub.com/login`
2. Navigate to `/admin` to access the Admin Console
3. Admin privileges are active immediately

### For New Accounts (onwukavivian9@gmail.com)
1. Register at `https://www.decompresshub.com/register`
2. Verify email address via the confirmation link sent by Supabase
3. Sign in and navigate to `/admin`
4. Admin privileges activate after email verification

## Security Considerations

- Admin emails are checked **case-insensitively** (lowercase normalization)
- Email verification is **required** before admin access is granted
- Admin status is checked on **every admin operation**
- Use of the `SUPER_ADMIN_EMAILS` Set ensures consistent admin checks throughout the codebase

## Technical Details

### Admin Check Logic

The platform uses two admin checks:

1. **`isAdminUser`** (reactive state):
   ```typescript
   const isAdminUser = Boolean(
     currentUser && 
     (currentUser.email_confirmed_at || currentUser.confirmed_at) &&
     SUPER_ADMIN_EMAILS.has((currentUser.email || '').trim().toLowerCase())
   );
   ```

2. **`userIsAdmin`** (during user hydration):
   ```typescript
   const userIsAdmin =
     (user.email_confirmed_at || user.confirmed_at) &&
     SUPER_ADMIN_EMAILS.has(normalizedEmail);
   ```

Both checks ensure:
- Email is verified via Supabase Auth
- Email exists in the SUPER_ADMIN_EMAILS set
- Case-insensitive matching

### Admin-Only Data Loading

When an admin user signs in, the platform automatically loads:
- All bookings (not just the user's own)
- All event planning requests
- All reviews and support enquiries
- Full operational queue for dashboard KPIs

This data is used to populate the Admin Console with real-time information.

## Production Configuration

No additional configuration needed in:
- Supabase Dashboard
- Google Console
- Vercel Environment Variables

Admin access is **code-based** and determined solely by the `SUPER_ADMIN_EMAILS` set in the application code.

---

**Last Updated**: January 2025  
**Modified Files**: `src/context/DecompressContext.tsx`  
**Git Commit**: `272f193` - feat: Add admin accounts and UI polish
