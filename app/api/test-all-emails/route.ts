import { NextRequest, NextResponse } from 'next/server';
import { buildTransactionalEmail, EmailTemplateKey } from '@/src/lib/email-templates';

/**
 * GET /api/test-all-emails?to=your-email@example.com
 * Send all 8 email templates to verify complete email integration
 */
export async function GET(request: NextRequest) {
  try {
    // Get recipient email from query params
    const searchParams = request.nextUrl.searchParams;
    const toEmail = searchParams.get('to');

    if (!toEmail) {
      return NextResponse.json(
        { error: 'Missing "to" query parameter. Usage: /api/test-all-emails?to=your-email@example.com' },
        { status: 400 }
      );
    }

    const testRef = 'TEST-' + Date.now().toString().slice(-6);
    const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const results = [];

    // Template 1: Booking Request Received
    const template1 = buildTransactionalEmail('booking_received', {
      recipientName: 'Test User',
      recipientEmail: toEmail,
      reference: testRef + '-1',
      venueName: 'The Rooftop Lounge',
      eventDate: futureDate,
      preferredTime: '7:00 PM',
      guestCount: 4,
      supportEmail: 'decompresshub@gmail.com',
    });

    // Template 2: Booking Approved (with payment link)
    const template2 = buildTransactionalEmail('booking_approved', {
      recipientName: 'Test User',
      recipientEmail: toEmail,
      reference: testRef + '-2',
      venueName: 'The Rooftop Lounge',
      eventDate: futureDate,
      preferredTime: '7:00 PM',
      amountMinor: 5000000, // ₦50,000
      currency: 'NGN',
      payUrl: `http://localhost:3000/pay/test_token_${Date.now()}`,
      supportEmail: 'decompresshub@gmail.com',
    });

    // Template 3: Booking Unavailable
    const template3 = buildTransactionalEmail('booking_unavailable', {
      recipientName: 'Test User',
      recipientEmail: toEmail,
      reference: testRef + '-3',
      venueName: 'The Rooftop Lounge',
      eventDate: futureDate,
      supportEmail: 'decompresshub@gmail.com',
    });

    // Template 4: Booking Confirmed (with invoice)
    const template4 = buildTransactionalEmail('booking_confirmed', {
      recipientName: 'Test User',
      recipientEmail: toEmail,
      reference: testRef + '-4',
      venueName: 'The Rooftop Lounge',
      eventDate: futureDate,
      preferredTime: '7:00 PM',
      amountMinor: 5000000, // ₦50,000
      currency: 'NGN',
      invoiceNumber: 'INV-' + Date.now().toString().slice(-6),
      supportEmail: 'decompresshub@gmail.com',
    });

    // Template 5: Booking Cancelled
    const template5 = buildTransactionalEmail('booking_cancelled', {
      recipientName: 'Test User',
      recipientEmail: toEmail,
      reference: testRef + '-5',
      venueName: 'The Rooftop Lounge',
      cancellationReason: 'Venue requested reschedule due to maintenance',
      supportEmail: 'decompresshub@gmail.com',
    });

    // Template 6: Review Request
    const template6 = buildTransactionalEmail('review_request', {
      recipientName: 'Test User',
      recipientEmail: toEmail,
      reference: testRef + '-6',
      venueName: 'The Rooftop Lounge',
      reviewUrl: `http://localhost:3000/review/test_token_${Date.now()}`,
      supportEmail: 'decompresshub@gmail.com',
    });

    // Template 7: Event Request Received
    const template7 = buildTransactionalEmail('event_request_received', {
      recipientName: 'Test User',
      recipientEmail: toEmail,
      reference: 'EVT-' + Date.now().toString().slice(-6),
      serviceLevelLabel: 'Full Event Planning',
      eventDate: futureDate,
      guestCount: 50,
      supportEmail: 'decompresshub@gmail.com',
    });

    // Template 8: Event Quote Ready
    const template8 = buildTransactionalEmail('event_quote_ready', {
      recipientName: 'Test User',
      recipientEmail: toEmail,
      reference: 'EVT-' + Date.now().toString().slice(-6),
      serviceLevelLabel: 'Full Event Planning',
      amountMinor: 15000000, // ₦150,000
      currency: 'NGN',
      supportEmail: 'decompresshub@gmail.com',
    });

    const templates = [
      { name: 'Booking Request Received', content: template1 },
      { name: 'Booking Approved (Payment Required)', content: template2 },
      { name: 'Booking Unavailable', content: template3 },
      { name: 'Booking Confirmed', content: template4 },
      { name: 'Booking Cancelled', content: template5 },
      { name: 'Review Request', content: template6 },
      { name: 'Event Request Received', content: template7 },
      { name: 'Event Quote Ready', content: template8 },
    ];

    // Send all emails with 2 second delay between each
    for (let i = 0; i < templates.length; i++) {
      const template = templates[i];
      
      try {
        const response = await fetch(new URL('/api/send-email', request.url).toString(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: template.content.to,
            subject: template.content.subject,
            htmlBody: template.content.htmlBody,
            plainTextBody: template.content.plainTextBody,
          }),
        });

        const result = await response.json();

        results.push({
          template: template.name,
          subject: template.content.subject,
          success: response.ok,
          messageId: result.messageId,
          error: result.error,
        });

        // Wait 2 seconds before sending next email
        if (i < templates.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 2000));
        }
      } catch (error: any) {
        results.push({
          template: template.name,
          subject: template.content.subject,
          success: false,
          error: error.message,
        });
      }
    }

    const successCount = results.filter(r => r.success).length;
    const failCount = results.filter(r => !r.success).length;

    return NextResponse.json({
      success: successCount === templates.length,
      message: `Sent ${successCount} of ${templates.length} test emails to ${toEmail}`,
      successCount,
      failCount,
      results,
      checkInbox: `Check your inbox at ${toEmail}`,
      checkResendDashboard: 'https://resend.com/emails',
    });
  } catch (error: any) {
    console.error('Error sending test emails:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Internal server error',
      },
      { status: 500 }
    );
  }
}
