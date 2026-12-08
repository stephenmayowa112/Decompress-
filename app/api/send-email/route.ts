import { NextRequest, NextResponse } from 'next/server';
import { Resend } from 'resend';

// Initialize Resend with API key
const resend = new Resend(process.env.RESEND_API_KEY);

/**
 * POST /api/send-email
 * Send transactional emails via Resend
 */
export async function POST(request: NextRequest) {
  try {
    // Verify API key is configured
    if (!process.env.RESEND_API_KEY) {
      console.error('RESEND_API_KEY is not configured');
      return NextResponse.json(
        { success: false, error: 'Email service not configured' },
        { status: 500 }
      );
    }

    // Parse request body
    const { to, subject, htmlBody, plainTextBody } = await request.json();

    // Validate required fields
    if (!to || !subject || !htmlBody) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields: to, subject, htmlBody' },
        { status: 400 }
      );
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(to)) {
      return NextResponse.json(
        { success: false, error: 'Invalid email address' },
        { status: 400 }
      );
    }

    // Get from email configuration
    const fromName = process.env.RESEND_FROM_NAME || 'Decompress Concierge';
    const fromEmail = process.env.RESEND_FROM_EMAIL || 'notifications@decompresshub.com';

    // Send email via Resend
    const { data, error } = await resend.emails.send({
      from: `${fromName} <${fromEmail}>`,
      to: [to],
      subject,
      html: htmlBody,
      text: plainTextBody || undefined,
    });

    if (error) {
      console.error('Error sending email via Resend:', error.message);
      return NextResponse.json(
        { success: false, error: error.message },
        { status: error.statusCode ?? 502 }
      );
    }

    console.log(`Email sent successfully: ${data.id} to ${to}`);

    return NextResponse.json({
      success: true,
      messageId: data.id,
    });
  } catch (error: any) {
    console.error('Error sending email via Resend:', error);
    
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Failed to send email',
      },
      { status: 500 }
    );
  }
}
