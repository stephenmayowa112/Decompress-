-- Seed FAQ Topics and Items
-- This seeds the FAQ data into the database with some items pre-published

-- Insert FAQ Topics (if not exists)
INSERT INTO public.faq_topics (id, title, slug, display_order, created_at)
VALUES 
  ('11111111-1111-1111-1111-000000000001', 'Bookings', 'bookings', 1, NOW()),
  ('11111111-1111-1111-1111-000000000002', 'Accounts', 'accounts', 2, NOW()),
  ('11111111-1111-1111-1111-000000000003', 'Payments and invoices', 'payments-and-invoices', 3, NOW()),
  ('11111111-1111-1111-1111-000000000004', 'Refunds and booking changes', 'refunds-and-booking-changes', 4, NOW()),
  ('11111111-1111-1111-1111-000000000005', 'Event planning', 'event-planning', 5, NOW()),
  ('11111111-1111-1111-1111-000000000006', 'Support', 'support', 6, NOW())
ON CONFLICT (title) DO NOTHING;

-- Insert FAQ Items (some published, some unpublished)
INSERT INTO public.faq_items (id, topic_id, topic_slug, question, answer, display_order, is_published, requires_policy_confirmation, created_at, updated_at)
VALUES 
  -- Bookings (all published for immediate use)
  (
    '22222222-1111-1111-1111-000000000001',
    '11111111-1111-1111-1111-000000000001',
    'bookings',
    'How do I make a booking?',
    'Browse or search for a venue on Decompress, review its indicative Budget Range and facilities, and select Book Now. Fill in your preferred date, time, guest count, occasion and contact details to submit a booking request.',
    1,
    TRUE, -- Published
    FALSE,
    NOW(),
    NOW()
  ),
  (
    '22222222-1111-1111-1111-000000000002',
    '11111111-1111-1111-1111-000000000001',
    'bookings',
    'Can I book as a guest?',
    'Yes. You can browse venues and submit a booking request as a guest using your name, email address and phone number without creating an account.',
    2,
    TRUE, -- Published
    FALSE,
    NOW(),
    NOW()
  ),
  (
    '22222222-1111-1111-1111-000000000003',
    '11111111-1111-1111-1111-000000000001',
    'bookings',
    'How do I know whether my booking is confirmed?',
    'When you submit a request, you receive a booking reference (DCP-XXXXXX) with status Pending while our team confirms availability with the venue. Once approved and payment is completed, your booking status moves to Confirmed and you receive an email confirmation and invoice.',
    3,
    TRUE, -- Published
    FALSE,
    NOW(),
    NOW()
  ),
  (
    '22222222-1111-1111-1111-000000000004',
    '11111111-1111-1111-1111-000000000001',
    'bookings',
    'Can I change or cancel a booking?',
    'Contact Decompress support with your booking reference (DCP-XXXXXX) to request a date, guest-count, or cancellation update.',
    4,
    FALSE, -- Unpublished (requires policy review)
    TRUE,
    NOW(),
    NOW()
  ),
  
  -- Accounts (all published)
  (
    '22222222-1111-1111-1111-000000000005',
    '11111111-1111-1111-1111-000000000002',
    'accounts',
    'Do I need an account to browse venues?',
    'No, you can browse all venues, see Budget Ranges, facilities, locations, and ratings without signing in.',
    1,
    TRUE, -- Published
    FALSE,
    NOW(),
    NOW()
  ),
  (
    '22222222-1111-1111-1111-000000000006',
    '11111111-1111-1111-1111-000000000002',
    'accounts',
    'What are the benefits of creating an account?',
    'A member account lets you save favourite venues, track booking history, write Verified Reviews, and use your Decompress Wallet for faster payment.',
    2,
    TRUE, -- Published
    FALSE,
    NOW(),
    NOW()
  ),
  (
    '22222222-1111-1111-1111-000000000007',
    '11111111-1111-1111-1111-000000000002',
    'accounts',
    'How do I reset my password?',
    'Click Forgot password on the Sign In page, enter your registered email, and follow the reset link sent to your inbox.',
    3,
    TRUE, -- Published
    FALSE,
    NOW(),
    NOW()
  ),
  
  -- Payments (some published, refund policy unpublished)
  (
    '22222222-1111-1111-1111-000000000008',
    '11111111-1111-1111-1111-000000000003',
    'payments-and-invoices',
    'What payment methods are accepted?',
    'Decompress uses secure Paystack payment processing. You can pay with Naira debit cards, bank transfers, or fund your Decompress Wallet.',
    1,
    TRUE, -- Published
    FALSE,
    NOW(),
    NOW()
  ),
  (
    '22222222-1111-1111-1111-000000000009',
    '11111111-1111-1111-1111-000000000003',
    'payments-and-invoices',
    'When will I receive my invoice?',
    'Your official invoice is emailed immediately after your payment is completed and your booking moves to Confirmed status.',
    2,
    TRUE, -- Published
    FALSE,
    NOW(),
    NOW()
  ),
  (
    '22222222-1111-1111-1111-000000000010',
    '11111111-1111-1111-1111-000000000003',
    'payments-and-invoices',
    'Is payment required upfront?',
    'Yes. Once your booking is Approved by our team, you receive a secure payment link. Payment must be completed to confirm your venue reservation.',
    3,
    TRUE, -- Published
    FALSE,
    NOW(),
    NOW()
  ),
  
  -- Refunds (all unpublished - require policy confirmation)
  (
    '22222222-1111-1111-1111-000000000011',
    '11111111-1111-1111-1111-000000000004',
    'refunds-and-booking-changes',
    'What is the refund policy?',
    'Refund eligibility and timelines depend on when you cancel before your booking date. Contact our support team with your DCP reference to discuss your specific case.',
    1,
    FALSE, -- Unpublished (policy review)
    TRUE,
    NOW(),
    NOW()
  ),
  (
    '22222222-1111-1111-1111-000000000012',
    '11111111-1111-1111-1111-000000000004',
    'refunds-and-booking-changes',
    'Can I reschedule my booking?',
    'Date changes may be available subject to venue availability. Contact Decompress support early with your booking reference.',
    2,
    FALSE, -- Unpublished (policy review)
    TRUE,
    NOW(),
    NOW()
  ),
  
  -- Event Planning (all published)
  (
    '22222222-1111-1111-1111-000000000013',
    '11111111-1111-1111-1111-000000000005',
    'event-planning',
    'What types of events can Decompress help plan?',
    'We coordinate corporate gatherings, birthday celebrations, team off-sites, product launches, and social gatherings at curated venues across Lagos.',
    1,
    TRUE, -- Published
    FALSE,
    NOW(),
    NOW()
  ),
  (
    '22222222-1111-1111-1111-000000000014',
    '11111111-1111-1111-1111-000000000005',
    'event-planning',
    'How do I request event planning support?',
    'Fill out the Event Planning Request form from the main menu. Provide your occasion, expected guest count, budget, and any special requirements, and our concierge team will contact you with tailored venue and coordination options.',
    2,
    TRUE, -- Published
    FALSE,
    NOW(),
    NOW()
  ),
  
  -- Support (all published)
  (
    '22222222-1111-1111-1111-000000000015',
    '11111111-1111-1111-1111-000000000006',
    'support',
    'How can I reach Decompress customer care?',
    'Visit the Contact page or email decompresshub@gmail.com. Our support hours are Monday to Saturday, 8:00 AM to 10:00 PM WAT.',
    1,
    TRUE, -- Published
    FALSE,
    NOW(),
    NOW()
  ),
  (
    '22222222-1111-1111-1111-000000000016',
    '11111111-1111-1111-1111-000000000006',
    'support',
    'What information should I include when contacting support?',
    'Always quote your booking reference (DCP-XXXXXX) if your question is about an existing booking. Include relevant dates, venue names, or error messages to help us assist you faster.',
    2,
    TRUE, -- Published
    FALSE,
    NOW(),
    NOW()
  )
ON CONFLICT (id) DO NOTHING;

-- Grant permissions
GRANT SELECT ON public.faq_topics TO anon, authenticated;
GRANT SELECT ON public.faq_items TO anon, authenticated;

COMMENT ON TABLE public.faq_topics IS 'FAQ topic categories';
COMMENT ON TABLE public.faq_items IS 'FAQ items - only is_published=true shown on public /faq page';
