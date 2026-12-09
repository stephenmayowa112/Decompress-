-- Seed FAQ Topics and Items
-- This seeds the FAQ data into the database with some items pre-published

-- First, check if topics exist and get their IDs, or create them
DO $$
DECLARE
  v_topic_bookings UUID;
  v_topic_accounts UUID;
  v_topic_payments UUID;
  v_topic_refunds UUID;
  v_topic_events UUID;
  v_topic_support UUID;
BEGIN
  -- Get or create Bookings topic
  INSERT INTO public.faq_topics (title, slug, display_order, created_at)
  VALUES ('Bookings', 'bookings', 1, NOW())
  ON CONFLICT (title) DO UPDATE SET display_order = EXCLUDED.display_order
  RETURNING id INTO v_topic_bookings;
  
  IF v_topic_bookings IS NULL THEN
    SELECT id INTO v_topic_bookings FROM public.faq_topics WHERE title = 'Bookings';
  END IF;

  -- Get or create Accounts topic
  INSERT INTO public.faq_topics (title, slug, display_order, created_at)
  VALUES ('Accounts', 'accounts', 2, NOW())
  ON CONFLICT (title) DO UPDATE SET display_order = EXCLUDED.display_order
  RETURNING id INTO v_topic_accounts;
  
  IF v_topic_accounts IS NULL THEN
    SELECT id INTO v_topic_accounts FROM public.faq_topics WHERE title = 'Accounts';
  END IF;

  -- Get or create Payments topic
  INSERT INTO public.faq_topics (title, slug, display_order, created_at)
  VALUES ('Payments and invoices', 'payments-and-invoices', 3, NOW())
  ON CONFLICT (title) DO UPDATE SET display_order = EXCLUDED.display_order
  RETURNING id INTO v_topic_payments;
  
  IF v_topic_payments IS NULL THEN
    SELECT id INTO v_topic_payments FROM public.faq_topics WHERE title = 'Payments and invoices';
  END IF;

  -- Get or create Refunds topic
  INSERT INTO public.faq_topics (title, slug, display_order, created_at)
  VALUES ('Refunds and booking changes', 'refunds-and-booking-changes', 4, NOW())
  ON CONFLICT (title) DO UPDATE SET display_order = EXCLUDED.display_order
  RETURNING id INTO v_topic_refunds;
  
  IF v_topic_refunds IS NULL THEN
    SELECT id INTO v_topic_refunds FROM public.faq_topics WHERE title = 'Refunds and booking changes';
  END IF;

  -- Get or create Event Planning topic
  INSERT INTO public.faq_topics (title, slug, display_order, created_at)
  VALUES ('Event planning', 'event-planning', 5, NOW())
  ON CONFLICT (title) DO UPDATE SET display_order = EXCLUDED.display_order
  RETURNING id INTO v_topic_events;
  
  IF v_topic_events IS NULL THEN
    SELECT id INTO v_topic_events FROM public.faq_topics WHERE title = 'Event planning';
  END IF;

  -- Get or create Support topic
  INSERT INTO public.faq_topics (title, slug, display_order, created_at)
  VALUES ('Support', 'support', 6, NOW())
  ON CONFLICT (title) DO UPDATE SET display_order = EXCLUDED.display_order
  RETURNING id INTO v_topic_support;
  
  IF v_topic_support IS NULL THEN
    SELECT id INTO v_topic_support FROM public.faq_topics WHERE title = 'Support';
  END IF;

  -- Delete existing FAQ items to avoid duplicates
  DELETE FROM public.faq_items;

  -- Now insert FAQ items using the retrieved/created topic IDs
  INSERT INTO public.faq_items (topic_id, topic_slug, question, answer, display_order, is_published, requires_policy_confirmation, created_at, updated_at)
  VALUES 
    -- Bookings
    (v_topic_bookings, 'bookings', 'How do I make a booking?', 'Browse or search for a venue on Decompress, review its indicative Budget Range and facilities, and select Book Now. Fill in your preferred date, time, guest count, occasion and contact details to submit a booking request.', 1, TRUE, FALSE, NOW(), NOW()),
    (v_topic_bookings, 'bookings', 'Can I book as a guest?', 'Yes. You can browse venues and submit a booking request as a guest using your name, email address and phone number without creating an account.', 2, TRUE, FALSE, NOW(), NOW()),
    (v_topic_bookings, 'bookings', 'How do I know whether my booking is confirmed?', 'When you submit a request, you receive a booking reference (DCP-XXXXXX) with status Pending while our team confirms availability with the venue. Once approved and payment is completed, your booking status moves to Confirmed and you receive an email confirmation and invoice.', 3, TRUE, FALSE, NOW(), NOW()),
    (v_topic_bookings, 'bookings', 'Can I change or cancel a booking?', 'Contact Decompress support with your booking reference (DCP-XXXXXX) to request a date, guest-count, or cancellation update.', 4, FALSE, TRUE, NOW(), NOW()),
    
    -- Accounts
    (v_topic_accounts, 'accounts', 'Do I need an account to browse venues?', 'No, you can browse all venues, see Budget Ranges, facilities, locations, and ratings without signing in.', 1, TRUE, FALSE, NOW(), NOW()),
    (v_topic_accounts, 'accounts', 'What are the benefits of creating an account?', 'A member account lets you save favourite venues, track booking history, write Verified Reviews, and use your Decompress Wallet for faster payment.', 2, TRUE, FALSE, NOW(), NOW()),
    (v_topic_accounts, 'accounts', 'How do I reset my password?', 'Click Forgot password on the Sign In page, enter your registered email, and follow the reset link sent to your inbox.', 3, TRUE, FALSE, NOW(), NOW()),
    
    -- Payments
    (v_topic_payments, 'payments-and-invoices', 'What payment methods are accepted?', 'Decompress uses secure Paystack payment processing. You can pay with Naira debit cards, bank transfers, or fund your Decompress Wallet.', 1, TRUE, FALSE, NOW(), NOW()),
    (v_topic_payments, 'payments-and-invoices', 'When will I receive my invoice?', 'Your official invoice is emailed immediately after your payment is completed and your booking moves to Confirmed status.', 2, TRUE, FALSE, NOW(), NOW()),
    (v_topic_payments, 'payments-and-invoices', 'Is payment required upfront?', 'Yes. Once your booking is Approved by our team, you receive a secure payment link. Payment must be completed to confirm your venue reservation.', 3, TRUE, FALSE, NOW(), NOW()),
    
    -- Refunds
    (v_topic_refunds, 'refunds-and-booking-changes', 'What is the refund policy?', 'Refund eligibility and timelines depend on when you cancel before your booking date. Contact our support team with your DCP reference to discuss your specific case.', 1, FALSE, TRUE, NOW(), NOW()),
    (v_topic_refunds, 'refunds-and-booking-changes', 'Can I reschedule my booking?', 'Date changes may be available subject to venue availability. Contact Decompress support early with your booking reference.', 2, FALSE, TRUE, NOW(), NOW()),
    
    -- Event Planning
    (v_topic_events, 'event-planning', 'What types of events can Decompress help plan?', 'We coordinate corporate gatherings, birthday celebrations, team off-sites, product launches, and social gatherings at curated venues across Lagos.', 1, TRUE, FALSE, NOW(), NOW()),
    (v_topic_events, 'event-planning', 'How do I request event planning support?', 'Fill out the Event Planning Request form from the main menu. Provide your occasion, expected guest count, budget, and any special requirements, and our concierge team will contact you with tailored venue and coordination options.', 2, TRUE, FALSE, NOW(), NOW()),
    
    -- Support
    (v_topic_support, 'support', 'How can I reach Decompress customer care?', 'Visit the Contact page or email decompresshub@gmail.com. Our support hours are Monday to Saturday, 8:00 AM to 10:00 PM WAT.', 1, TRUE, FALSE, NOW(), NOW()),
    (v_topic_support, 'support', 'What information should I include when contacting support?', 'Always quote your booking reference (DCP-XXXXXX) if your question is about an existing booking. Include relevant dates, venue names, or error messages to help us assist you faster.', 2, TRUE, FALSE, NOW(), NOW());
  
END $$;

-- Grant permissions
GRANT SELECT ON public.faq_topics TO anon, authenticated;
GRANT SELECT ON public.faq_items TO anon, authenticated;

COMMENT ON TABLE public.faq_topics IS 'FAQ topic categories';
COMMENT ON TABLE public.faq_items IS 'FAQ items - only is_published=true shown on public /faq page';
