import { NextRequest, NextResponse } from 'next/server';
import { buildTransactionalEmail } from '@/src/lib/email-templates';

/**
 * GET /api/test-email?to=your-email@example.com
 * Send a test booking email to verify Resend integration
 */
export async function GET(request: NextRequest) {
  try {
    // Get recipient email from query params
    const searchParams = request.nextUrl.searchParams;
    const toEmail = searchParams.get('to');

    if (!toEmail) {
      return NextResponse.json(
        { error: 'Missing "to" query parameter. Usage: /api/test-email?to=your-email@example.com' },
        { status: 400 }
      );
    }

    // Build a test booking received email
    const emailContent = buildTransactionalEmail('booking_received', {
      recipientName: 'Test User',
      recipientEmail: toEmail,
      reference: 'TEST-' + Date.now().toString().slice(-6),
      venueName: 'The Rooftop Lounge',
      eventDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      preferredTime: '7:00 PM',
      guestCount: 4,
      supportEmail: 'decompresshub@gmail.com',
    });

    // Send via our email API
    const response = await fetch(new URL('/api/send-email', request.url).toString(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: emailContent.to,
        subject: emailContent.subject,
        htmlBody: emailContent.htmlBody,
        plainTextBody: emailContent.plainTextBody,
      }),
    });

    const result = await response.json();

    if (response.ok) {
      return NextResponse.json({
        success: true,
        message: `Test email sent successfully to ${toEmail}`,
        messageId: result.messageId,
        subject: emailContent.subject,
        checkResendDashboard: 'https://resend.com/emails',
      });
    } else {
      return NextResponse.json(
        {
          success: false,
          error: result.error || 'Failed to send test email',
        },
        { status: 500 }
      );
    }
  } catch (error: any) {
    console.error('Error sending test email:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Internal server error',
      },
      { status: 500 }
    );
  }
}
