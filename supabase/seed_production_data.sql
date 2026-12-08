-- ============================================================================
-- Decompress Production Seed Data
-- ============================================================================
-- This script populates categories, locations, facilities, experience_tags,
-- venues, add_ons, faq_topics, faq_items, and site_settings.
-- Run this ONCE in production Supabase SQL Editor after schema migration.
-- ============================================================================

-- ============================================================================
-- 1. CATEGORIES (7 categories)
-- ============================================================================
INSERT INTO categories (name, slug, description, icon_name, display_order) VALUES
('Restaurants & Dining', 'restaurants-dining', 'Fine dining, casual eateries, Nigerian and international cuisine, rooftop restaurants and curated buffets.', 'Utensils', 1),
('Nightlife', 'nightlife', 'Clubs, cocktail lounges, late-night bars, beach clubs and skyline rooftop bars.', 'GlassWater', 2),
('Music & Entertainment', 'music-entertainment', 'Karaoke studios, live bands, salsa and dance nights, live performances and comedy clubs.', 'Music', 3),
('Hotels & Resorts', 'hotels-resorts', 'Hotels and beach resorts offering signature dining, day-pass leisure, poolside cabanas or event facilities.', 'Palmtree', 4),
('Event Venues', 'event-venues', 'Event centres, wedding and reception halls, corporate conference spaces, private-party and outdoor garden venues.', 'CalendarHeart', 5),
('Games & Recreation', 'games-recreation', 'Bowling alleys, paintball arenas, go-karting tracks, arcades, escape rooms and group play.', 'Gamepad2', 6),
('Relaxation & Experiences', 'relaxation-experiences', 'Day spas, wellness retreats, thermal pools, private lounges and restorative leisure experiences.', 'Sparkles', 7)
ON CONFLICT (name) DO NOTHING;

-- ============================================================================
-- 2. LOCATIONS (8 Lagos locations)
-- ============================================================================
INSERT INTO locations (city, area, neighbourhood) VALUES
('Lagos', 'Victoria Island', 'Adeola Odeku & Saka Tinubu'),
('Lagos', 'Victoria Island', 'Oniru Waterfront'),
('Lagos', 'Ikoyi', 'Old Ikoyi & Alexander Road'),
('Lagos', 'Ikoyi', 'Banana Island Foreshore'),
('Lagos', 'Lekki', 'Lekki Phase 1 (Admiralty Way)'),
('Lagos', 'Ilashe & Tarkwa Bay', 'Lagos Lagoon & Beach Coast'),
('Lagos', 'Ikeja', 'Ikeja GRA & Isaac John'),
('Lagos', 'Yaba', 'Sabo & Herbert Macaulay Corridor')
ON CONFLICT (city, area, neighbourhood) DO NOTHING;

-- ============================================================================
-- 3. FACILITIES (10 facilities)
-- ============================================================================
INSERT INTO facilities (name, slug, applicable_category_slugs) VALUES
('Swimming Pool & Cabanas', 'pool', ARRAY['hotels-resorts', 'relaxation-experiences', 'nightlife']),
('Secure Valet & On-Site Parking', 'parking', ARRAY['restaurants-dining', 'nightlife', 'music-entertainment', 'hotels-resorts', 'event-venues', 'games-recreation', 'relaxation-experiences']),
('Private Dining / VIP Room', 'private-room', ARRAY['restaurants-dining', 'nightlife', 'music-entertainment', 'hotels-resorts', 'event-venues', 'relaxation-experiences']),
('High-Speed Wi-Fi', 'wi-fi', ARRAY['restaurants-dining', 'hotels-resorts', 'event-venues', 'games-recreation', 'relaxation-experiences']),
('Live Music & Band Stage', 'live-music', ARRAY['restaurants-dining', 'nightlife', 'music-entertainment', 'event-venues']),
('Soundproof Karaoke Booths', 'karaoke-booths', ARRAY['music-entertainment', 'nightlife', 'games-recreation']),
('Dedicated Dance Floor', 'dance-floor', ARRAY['nightlife', 'music-entertainment', 'event-venues', 'restaurants-dining']),
('AV, Stage Lighting & Projector', 'av-projector', ARRAY['event-venues', 'hotels-resorts', 'music-entertainment']),
('Spa, Sauna & Steam Suite', 'spa-suite', ARRAY['relaxation-experiences', 'hotels-resorts']),
('Bowling Lanes & Arcade Arena', 'arcade-lanes', ARRAY['games-recreation'])
ON CONFLICT (name) DO NOTHING;

-- ============================================================================
-- 4. EXPERIENCE TAGS (14 tags)
-- ============================================================================
INSERT INTO experience_tags (name, slug, category_slugs) VALUES
('Salsa & Latin Dance', 'salsa', ARRAY['music-entertainment', 'restaurants-dining', 'nightlife']),
('Karaoke Nights', 'karaoke', ARRAY['music-entertainment', 'nightlife', 'games-recreation']),
('Live Band & Afrobeats Acoustic', 'live-band', ARRAY['music-entertainment', 'restaurants-dining', 'nightlife']),
('Fine Dining & Tasting Menu', 'fine-dining', ARRAY['restaurants-dining', 'hotels-resorts']),
('Rooftop Cocktails & Tapas', 'rooftop-cocktails', ARRAY['nightlife', 'restaurants-dining']),
('Beach Club & Day Cabanas', 'beach-club', ARRAY['nightlife', 'hotels-resorts', 'relaxation-experiences']),
('Ten-Pin Bowling & Arcade', 'bowling', ARRAY['games-recreation']),
('Paintball & Tactical Tag', 'paintball', ARRAY['games-recreation']),
('Go-Karting Circuit', 'go-karting', ARRAY['games-recreation']),
('Immersive Escape Rooms', 'escape-room', ARRAY['games-recreation']),
('Day Spa, Hammam & Massage', 'day-spa', ARRAY['relaxation-experiences', 'hotels-resorts']),
('Stand-Up Comedy & Open Mic', 'comedy', ARRAY['music-entertainment', 'nightlife']),
('Wedding & Grand Reception', 'wedding-reception', ARRAY['event-venues', 'hotels-resorts']),
('Corporate Offsite & Team Bonding', 'corporate-retreat', ARRAY['event-venues', 'hotels-resorts', 'games-recreation'])
ON CONFLICT (name) DO NOTHING;

-- ============================================================================
-- 5. VENUES (20 venues)
-- ============================================================================
-- We'll insert venues with their actual location_id references
-- Note: Venue IDs will be auto-generated UUIDs, not custom IDs

-- Helper: Get location IDs for venue inserts
DO $$
DECLARE
  loc_vi_adeola UUID;
  loc_vi_oniru UUID;
  loc_ikoyi_old UUID;
  loc_ikoyi_banana UUID;
  loc_lekki_phase1 UUID;
  loc_ilashe_beach UUID;
  loc_ikeja_gra UUID;
  loc_yaba_tech UUID;
BEGIN
  -- Get location IDs
  SELECT id INTO loc_vi_adeola FROM locations WHERE neighbourhood = 'Adeola Odeku & Saka Tinubu';
  SELECT id INTO loc_vi_oniru FROM locations WHERE neighbourhood = 'Oniru Waterfront';
  SELECT id INTO loc_ikoyi_old FROM locations WHERE neighbourhood = 'Old Ikoyi & Alexander Road';
  SELECT id INTO loc_ikoyi_banana FROM locations WHERE neighbourhood = 'Banana Island Foreshore';
  SELECT id INTO loc_lekki_phase1 FROM locations WHERE neighbourhood = 'Lekki Phase 1 (Admiralty Way)';
  SELECT id INTO loc_ilashe_beach FROM locations WHERE neighbourhood = 'Lagos Lagoon & Beach Coast';
  SELECT id INTO loc_ikeja_gra FROM locations WHERE neighbourhood = 'Ikeja GRA & Isaac John';
  SELECT id INTO loc_yaba_tech FROM locations WHERE neighbourhood = 'Sabo & Herbert Macaulay Corridor';

  -- Insert all 20 venues
  INSERT INTO venues (
    name, slug, description, address, location_id, city, area, neighbourhood,
    setting, capacity, opening_hours, budget_min_minor, budget_max_minor,
    currency, budget_basis, category_slugs, experience_tags, facility_slugs,
    occasions, booking_types, hero_image_url, gallery_images,
    confirmed_offer_text, rating_average, review_count, is_featured, is_published
  ) VALUES
  -- 1. Casa Marina Kitchen & Salsa Social
  (
    'Casa Marina Kitchen & Salsa Social',
    'casa-marina-kitchen-salsa-social',
    'A lively open-air tapas restaurant and Latin dance social house in Victoria Island. Guests enjoy wood-fired seafood, craft sangria, and guided Thursday-to-Sunday salsa, bachata, and live percussion nights.',
    '14B Adeola Odeku Street, Victoria Island, Lagos',
    loc_vi_adeola,
    'Lagos',
    'Victoria Island',
    'Adeola Odeku & Saka Tinubu',
    'outdoor',
    140,
    'Tue – Sun: 5:00 PM – 1:00 AM',
    2500000,
    6500000,
    'NGN',
    'per_person',
    ARRAY['restaurants-dining', 'music-entertainment', 'nightlife'],
    ARRAY['salsa', 'live-band', 'rooftop-cocktails'],
    ARRAY['parking', 'live-music', 'dance-floor', 'private-room'],
    ARRAY['Date night', 'Birthday celebration', 'Friends'' hangout', 'Corporate hangout and team bonding'],
    ARRAY['table', 'group', 'private_hire'],
    '/assets/images/venues/salsa-courtyard.jpg',
    ARRAY['/assets/images/venues/rooftop-lounge.jpg', '/assets/images/venues/fine-dining.jpg'],
    'Complimentary 30-minute salsa intro session for group bookings of 8+ guests on Thursdays.',
    4.9,
    24,
    true,
    true
  ),
  -- 2. Zobo & Ember Contemporary Grill
  (
    'Zobo & Ember Contemporary Grill',
    'zobo-and-ember-contemporary-grill',
    'Modern Nigerian fire-pit cuisine and tasting rooms in Old Ikoyi. Specialises in aged suya ribs, smoked lagoon snapper, and intimate chef-table dinners for date nights and executive team dinners.',
    '22 Alexander Road, Old Ikoyi, Lagos',
    loc_ikoyi_old,
    'Lagos',
    'Ikoyi',
    'Old Ikoyi & Alexander Road',
    'indoor',
    90,
    'Mon – Sun: 12:00 PM – 11:30 PM',
    4500000,
    11000000,
    'NGN',
    'per_person',
    ARRAY['restaurants-dining'],
    ARRAY['fine-dining'],
    ARRAY['parking', 'private-room', 'wi-fi'],
    ARRAY['Date night', 'Team dinner', 'Birthday celebration', 'Private event'],
    ARRAY['table', 'group'],
    '/assets/images/venues/fine-dining.jpg',
    ARRAY['/assets/images/venues/rooftop-lounge.jpg', '/assets/images/venues/salsa-courtyard.jpg'],
    'Confirmed Decompress Welcome Mocktail Pairing for confirmed table reservations.',
    4.8,
    31,
    true,
    true
  ),
  -- 3. Lagoon Breeze Terrace & Buffet
  (
    'Lagoon Breeze Terrace & Buffet',
    'lagoon-breeze-terrace-and-buffet',
    'Breezy waterfront restaurant along Admiralty Way in Lekki Phase 1 offering weekend family buffets, wood-oven flatbreads, and relaxed outdoor seating overlooking the creek.',
    '88 Admiralty Way, Lekki Phase 1, Lagos',
    loc_lekki_phase1,
    'Lagos',
    'Lekki',
    'Lekki Phase 1 (Admiralty Way)',
    'outdoor',
    180,
    'Daily: 10:00 AM – 10:30 PM',
    1800000,
    4000000,
    'NGN',
    'per_person',
    ARRAY['restaurants-dining'],
    ARRAY['live-band'],
    ARRAY['parking', 'wi-fi', 'live-music'],
    ARRAY['Family outing', 'Birthday celebration', 'Friends'' hangout', 'Office celebration'],
    ARRAY['table', 'group'],
    '/assets/images/venues/salsa-courtyard.jpg',
    ARRAY['/assets/images/venues/beach-resort.jpg'],
    NULL,
    4.6,
    19,
    false,
    true
  ),
  -- 4. Skyline Mirage Rooftop Lounge
  (
    'Skyline Mirage Rooftop Lounge',
    'skyline-mirage-rooftop-lounge',
    '12th-floor panoramic cocktail lounge in Oniru with sunset DJ sets, signature botanical cocktails, and reserved terrace booths for birthday celebrations and after-work hangouts.',
    'Plot 9 Water Corporation Drive, Oniru, Victoria Island, Lagos',
    loc_vi_oniru,
    'Lagos',
    'Victoria Island',
    'Oniru Waterfront',
    'rooftop',
    220,
    'Wed – Sun: 4:00 PM – 3:00 AM',
    15000000,
    45000000,
    'NGN',
    'per_table',
    ARRAY['nightlife', 'restaurants-dining'],
    ARRAY['rooftop-cocktails', 'salsa'],
    ARRAY['parking', 'private-room', 'dance-floor', 'live-music'],
    ARRAY['Birthday celebration', 'Friends'' hangout', 'Date night', 'Office celebration'],
    ARRAY['table', 'group', 'private_hire'],
    '/assets/images/venues/rooftop-lounge.jpg',
    ARRAY['/assets/images/venues/salsa-courtyard.jpg', '/assets/images/venues/fine-dining.jpg'],
    'Priority terrace seating for Decompress group bookings before 8:00 PM.',
    4.7,
    28,
    true,
    true
  ),
  -- 5. Velvet Echo Karaoke & Vinyl Club
  (
    'Velvet Echo Karaoke & Vinyl Club',
    'velvet-echo-karaoke-and-vinyl-club',
    'Boutique karaoke studio and late-night lounge in Lekki Phase 1 featuring 8 private soundproof suites, wireless studio microphones, curated Afrobeats/90s R&B catalogues, and table-side sliders.',
    '31 Fola Osibo Street, Lekki Phase 1, Lagos',
    loc_lekki_phase1,
    'Lagos',
    'Lekki',
    'Lekki Phase 1 (Admiralty Way)',
    'indoor',
    120,
    'Tue – Sun: 4:00 PM – 2:00 AM',
    8000000,
    25000000,
    'NGN',
    'per_table',
    ARRAY['music-entertainment', 'nightlife', 'games-recreation'],
    ARRAY['karaoke', 'comedy'],
    ARRAY['parking', 'private-room', 'karaoke-booths'],
    ARRAY['Birthday celebration', 'Friends'' hangout', 'Corporate hangout and team bonding', 'Office celebration'],
    ARRAY['table', 'group', 'private_hire'],
    '/assets/images/venues/bowling-lounge.jpg',
    ARRAY['/assets/images/venues/rooftop-lounge.jpg'],
    '1 extra complimentary studio hour on weekday private booth bookings.',
    4.9,
    36,
    true,
    true
  ),
  -- 6. The Indigo Note Live Band & Jazz Hall
  (
    'The Indigo Note Live Band & Jazz Hall',
    'the-indigo-note-live-band-and-jazz-hall',
    'Intimate acoustic concert supper club in Ikeja GRA showcasing live Highlife, Afrobeats brass ensembles, Friday salsa socials, and Sunday stand-up comedy nights.',
    '45 Isaac John Street, Ikeja GRA, Lagos',
    loc_ikeja_gra,
    'Lagos',
    'Ikeja',
    'Ikeja GRA & Isaac John',
    'indoor',
    160,
    'Wed – Sun: 6:00 PM – 1:00 AM',
    2000000,
    5000000,
    'NGN',
    'per_person',
    ARRAY['music-entertainment', 'restaurants-dining'],
    ARRAY['live-band', 'salsa', 'comedy'],
    ARRAY['parking', 'live-music', 'dance-floor', 'av-projector'],
    ARRAY['Date night', 'Birthday celebration', 'Team dinner', 'Friends'' hangout'],
    ARRAY['table', 'group', 'private_hire'],
    '/assets/images/venues/salsa-courtyard.jpg',
    ARRAY['/assets/images/venues/fine-dining.jpg'],
    NULL,
    4.8,
    22,
    false,
    true
  ),
  -- 7. Solstice Cabana & Beach Club
  (
    'Solstice Cabana & Beach Club',
    'solstice-cabana-and-beach-club',
    'Oceanfront beach club and infinity pool retreat along the Ilashe coast. Features shaded daybeds, beachfront grills, acoustic sunset sessions, and full-venue private party charters.',
    'Plot 4 Lighthouse Creek, Ilashe Beach Coast, Lagos',
    loc_ilashe_beach,
    'Lagos',
    'Ilashe & Tarkwa Bay',
    'Lagos Lagoon & Beach Coast',
    'beachfront',
    250,
    'Thu – Sun: 10:00 AM – 10:00 PM',
    12000000,
    38000000,
    'NGN',
    'per_table',
    ARRAY['nightlife', 'hotels-resorts', 'relaxation-experiences'],
    ARRAY['beach-club', 'live-band'],
    ARRAY['pool', 'private-room', 'live-music', 'dance-floor'],
    ARRAY['Birthday celebration', 'Friends'' hangout', 'Company outing', 'Private event'],
    ARRAY['table', 'group', 'private_hire'],
    '/assets/images/venues/beach-resort.jpg',
    ARRAY['/assets/images/venues/rooftop-lounge.jpg', '/assets/images/venues/salsa-courtyard.jpg'],
    NULL,
    4.8,
    27,
    true,
    true
  ),
  -- 8. Azure Palm Boutique Hotel & Leisure Resort
  (
    'Azure Palm Boutique Hotel & Leisure Resort',
    'azure-palm-boutique-hotel-and-leisure-resort',
    'Curated luxury hotel and lagoon resort in Banana Island Foreshore offering poolside weekend brunch experiences, executive retreat boardrooms, thermal spa day passes, and garden courtyard dining.',
    '7 Foreshore Boulevard, Banana Island, Ikoyi, Lagos',
    loc_ikoyi_banana,
    'Lagos',
    'Ikoyi',
    'Banana Island Foreshore',
    'outdoor',
    300,
    'Daily: 8:00 AM – 11:00 PM (Experience & Day Bookings)',
    5500000,
    14000000,
    'NGN',
    'per_person',
    ARRAY['hotels-resorts', 'restaurants-dining', 'relaxation-experiences', 'event-venues'],
    ARRAY['fine-dining', 'day-spa', 'corporate-retreat', 'beach-club'],
    ARRAY['pool', 'parking', 'private-room', 'wi-fi', 'spa-suite', 'av-projector'],
    ARRAY['Date night', 'Family outing', 'Corporate hangout and team bonding', 'Company outing', 'Wedding celebration'],
    ARRAY['table', 'group', 'private_hire'],
    '/assets/images/venues/beach-resort.jpg',
    ARRAY['/assets/images/venues/glasshouse-pavilion.jpg', '/assets/images/venues/fine-dining.jpg'],
    'Includes complimentary poolside towel & welcome sorbet on day-experience bookings.',
    4.9,
    41,
    true,
    true
  ),
  -- 9. Kora Courtyard Hotel & Rooftop Pavilion
  (
    'Kora Courtyard Hotel & Rooftop Pavilion',
    'kora-courtyard-hotel-and-rooftop-pavilion',
    'Design-forward hospitality space in Victoria Island combining a rooftop dining conservatory, heated lap pool, and modular event salons for corporate offsites and milestone dinners.',
    '19 Saka Tinubu Street, Victoria Island, Lagos',
    loc_vi_adeola,
    'Lagos',
    'Victoria Island',
    'Adeola Odeku & Saka Tinubu',
    'rooftop',
    200,
    'Daily: 9:00 AM – 11:30 PM',
    3500000,
    8500000,
    'NGN',
    'per_person',
    ARRAY['hotels-resorts', 'event-venues', 'restaurants-dining'],
    ARRAY['rooftop-cocktails', 'corporate-retreat', 'fine-dining'],
    ARRAY['pool', 'parking', 'private-room', 'wi-fi', 'av-projector'],
    ARRAY['Team dinner', 'Company outing', 'Office celebration', 'End-of-year event'],
    ARRAY['table', 'group', 'private_hire'],
    '/assets/images/venues/rooftop-lounge.jpg',
    ARRAY['/assets/images/venues/glasshouse-pavilion.jpg'],
    NULL,
    4.7,
    16,
    false,
    true
  ),
  -- 10. The Atrium Glasshouse & Event Centre
  (
    'The Atrium Glasshouse & Event Centre',
    'the-atrium-glasshouse-and-event-centre',
    'Architectural glass-walled banquet hall and landscaped garden terrace in Oniru built for weddings, end-of-year corporate galas, product launches, and private celebrations up to 600 guests.',
    'Plot 15 Akiogun Road, Oniru, Victoria Island, Lagos',
    loc_vi_oniru,
    'Lagos',
    'Victoria Island',
    'Oniru Waterfront',
    'indoor',
    600,
    'Daily by Event Schedule: 8:00 AM – 2:00 AM',
    250000000,
    650000000,
    'NGN',
    'total',
    ARRAY['event-venues'],
    ARRAY['wedding-reception', 'corporate-retreat'],
    ARRAY['parking', 'private-room', 'wi-fi', 'av-projector', 'dance-floor', 'live-music'],
    ARRAY['Wedding celebration', 'End-of-year event', 'Company outing', 'Private event', 'Other special occasion'],
    ARRAY['group', 'private_hire'],
    '/assets/images/venues/glasshouse-pavilion.jpg',
    ARRAY['/assets/images/venues/fine-dining.jpg'],
    'Dedicated bridal/VIP holding suite included with all full-venue bookings.',
    4.9,
    18,
    false,
    true
  ),
  -- 11. Veranda Botanical Gardens & Pavilion
  (
    'Veranda Botanical Gardens & Pavilion',
    'veranda-botanical-gardens-and-pavilion',
    'Lush tropical garden venue in Old Ikoyi ideal for outdoor birthday brunches, intimate wedding receptions, corporate team mixers, and acoustic evening recitals.',
    '11 Bourdillon Extension, Old Ikoyi, Lagos',
    loc_ikoyi_old,
    'Lagos',
    'Ikoyi',
    'Old Ikoyi & Alexander Road',
    'outdoor',
    280,
    'Daily: 9:00 AM – 11:00 PM',
    120000000,
    350000000,
    'NGN',
    'total',
    ARRAY['event-venues', 'music-entertainment'],
    ARRAY['wedding-reception', 'corporate-retreat', 'live-band'],
    ARRAY['parking', 'private-room', 'live-music', 'dance-floor', 'av-projector'],
    ARRAY['Wedding celebration', 'Birthday celebration', 'Company outing', 'Private event'],
    ARRAY['group', 'private_hire'],
    '/assets/images/venues/glasshouse-pavilion.jpg',
    ARRAY['/assets/images/venues/salsa-courtyard.jpg'],
    NULL,
    4.8,
    14,
    false,
    true
  ),
  -- 12. PinStrike Bowling, VR & Arcade Social
  (
    'PinStrike Bowling, VR & Arcade Social',
    'pinstrike-bowling-vr-and-arcade-social',
    'High-energy 10-lane bowling alley, VR racing simulator zone, private karaoke pods, and craft burger diner in Lekki Phase 1 designed for friends hangouts, family outings, and team bonding tournaments.',
    '52 Admiralty Way, Lekki Phase 1, Lagos',
    loc_lekki_phase1,
    'Lagos',
    'Lekki',
    'Lekki Phase 1 (Admiralty Way)',
    'indoor',
    200,
    'Mon – Sun: 11:00 AM – 12:00 AM',
    1500000,
    3800000,
    'NGN',
    'per_person',
    ARRAY['games-recreation', 'music-entertainment'],
    ARRAY['bowling', 'karaoke', 'corporate-retreat'],
    ARRAY['parking', 'wi-fi', 'arcade-lanes', 'karaoke-booths', 'private-room'],
    ARRAY['Friends'' hangout', 'Family outing', 'Birthday celebration', 'Corporate hangout and team bonding', 'Office celebration'],
    ARRAY['table', 'group', 'private_hire'],
    '/assets/images/venues/bowling-lounge.jpg',
    ARRAY['/assets/images/venues/salsa-courtyard.jpg'],
    'Includes complimentary shoe hire and 20 arcade tokens per guest on group bookings.',
    4.8,
    45,
    true,
    true
  ),
  -- 13. Apex Circuit Go-Karting & Paintball Park
  (
    'Apex Circuit Go-Karting & Paintball Park',
    'apex-circuit-go-karting-and-paintball-park',
    'Outdoor floodlit 650-metre go-kart track and woodland paintball tactical arena at Oniru Waterfront with a shaded pit-lane barbecue deck for corporate team-bonding challenges and birthday groups.',
    'Plot 22 Remi Olowude Way, Oniru Corridor, Lagos',
    loc_vi_oniru,
    'Lagos',
    'Victoria Island',
    'Oniru Waterfront',
    'outdoor',
    180,
    'Tue – Sun: 10:00 AM – 9:00 PM',
    2200000,
    5000000,
    'NGN',
    'per_person',
    ARRAY['games-recreation'],
    ARRAY['go-karting', 'paintball', 'corporate-retreat'],
    ARRAY['parking', 'wi-fi', 'private-room'],
    ARRAY['Corporate hangout and team bonding', 'Friends'' hangout', 'Birthday celebration', 'Company outing'],
    ARRAY['group', 'private_hire'],
    '/assets/images/venues/bowling-lounge.jpg',
    ARRAY['/assets/images/venues/beach-resort.jpg'],
    NULL,
    4.7,
    33,
    false,
    true
  ),
  -- 14. CipherVault Escape Rooms & Boardgame Café
  (
    'CipherVault Escape Rooms & Boardgame Café',
    'ciphervault-escape-rooms-and-boardgame-cafe',
    'Four themed 60-minute puzzle escape rooms and a specialty coffee & waffle boardgame lounge in Yaba. Built for analytical team-bonding sessions, student/tech socials, and weekend hangouts.',
    '302 Herbert Macaulay Way, Sabo, Yaba, Lagos',
    loc_yaba_tech,
    'Lagos',
    'Yaba',
    'Sabo & Herbert Macaulay Corridor',
    'indoor',
    85,
    'Tue – Sun: 11:00 AM – 9:30 PM',
    1200000,
    2800000,
    'NGN',
    'per_person',
    ARRAY['games-recreation'],
    ARRAY['escape-room', 'corporate-retreat'],
    ARRAY['parking', 'wi-fi', 'private-room'],
    ARRAY['Corporate hangout and team bonding', 'Friends'' hangout', 'Birthday celebration', 'Date night'],
    ARRAY['table', 'group', 'private_hire'],
    '/assets/images/venues/bowling-lounge.jpg',
    ARRAY['/assets/images/venues/fine-dining.jpg'],
    NULL,
    4.9,
    29,
    false,
    true
  ),
  -- 15. Sanaa Thermal Hammam & Wellness Sanctuary
  (
    'Sanaa Thermal Hammam & Wellness Sanctuary',
    'sanaa-thermal-hammam-and-wellness-sanctuary',
    'Tranquil urban day spa and Moroccan hammam sanctuary in Old Ikoyi featuring heated vitality pools, eucalyptus steam chambers, couples massage suites, and an organic herbal tea courtyard.',
    '8 Lugard Avenue, Old Ikoyi, Lagos',
    loc_ikoyi_old,
    'Lagos',
    'Ikoyi',
    'Old Ikoyi & Alexander Road',
    'indoor',
    60,
    'Tue – Sun: 9:00 AM – 8:30 PM',
    4000000,
    9500000,
    'NGN',
    'per_person',
    ARRAY['relaxation-experiences'],
    ARRAY['day-spa'],
    ARRAY['pool', 'parking', 'private-room', 'wi-fi', 'spa-suite'],
    ARRAY['Date night', 'Birthday celebration', 'Friends'' hangout', 'Private event'],
    ARRAY['table', 'group', 'private_hire'],
    '/assets/images/venues/spa-retreat.jpg',
    ARRAY['/assets/images/venues/glasshouse-pavilion.jpg', '/assets/images/venues/beach-resort.jpg'],
    'Complimentary hibiscus & lemongrass wellness infusion after every group spa circuit.',
    4.9,
    38,
    false,
    true
  ),
  -- 16. Haven Floatation, Pool & Tea Lounge
  (
    'Haven Floatation, Pool & Tea Lounge',
    'haven-floatation-pool-and-tea-lounge',
    'Restorative garden oasis in Victoria Island offering salt-water float pods, a quiet palm-fringed lap pool, sound-bath sessions, and private wellness cabanas for small groups.',
    '29A Idejo Street, Victoria Island, Lagos',
    loc_vi_adeola,
    'Lagos',
    'Victoria Island',
    'Adeola Odeku & Saka Tinubu',
    'outdoor',
    50,
    'Daily: 9:00 AM – 8:00 PM',
    3000000,
    7500000,
    'NGN',
    'per_person',
    ARRAY['relaxation-experiences'],
    ARRAY['day-spa'],
    ARRAY['pool', 'parking', 'private-room', 'wi-fi', 'spa-suite'],
    ARRAY['Date night', 'Friends'' hangout', 'Birthday celebration', 'Other special occasion'],
    ARRAY['table', 'group'],
    '/assets/images/venues/spa-retreat.jpg',
    ARRAY['/assets/images/venues/beach-resort.jpg', '/assets/images/venues/salsa-courtyard.jpg'],
    NULL,
    4.8,
    21,
    false,
    true
  ),
  -- 17. Nocturne Supper Club & Late Lounge
  (
    'Nocturne Supper Club & Late Lounge',
    'nocturne-supper-club-and-late-lounge',
    'Sophisticated supper club in Victoria Island blending Pan-Asian small plates with late-night resident DJs, bespoke bottle service tables, and private velvet booths.',
    '1062 Akin Adesola Street, Victoria Island, Lagos',
    loc_vi_adeola,
    'Lagos',
    'Victoria Island',
    'Adeola Odeku & Saka Tinubu',
    'indoor',
    240,
    'Thu – Sun: 7:00 PM – 4:00 AM',
    20000000,
    60000000,
    'NGN',
    'per_table',
    ARRAY['nightlife', 'restaurants-dining'],
    ARRAY['fine-dining', 'rooftop-cocktails'],
    ARRAY['parking', 'private-room', 'dance-floor'],
    ARRAY['Birthday celebration', 'Friends'' hangout', 'End-of-year event', 'Private event'],
    ARRAY['table', 'group', 'private_hire'],
    '/assets/images/venues/fine-dining.jpg',
    ARRAY['/assets/images/venues/rooftop-lounge.jpg'],
    NULL,
    4.7,
    25,
    false,
    true
  ),
  -- 18. Palm Court Grand Hall & Executive Suites
  (
    'Palm Court Grand Hall & Executive Suites',
    'palm-court-grand-hall-and-executive-suites',
    'Mainland event and conference complex in Ikeja GRA featuring a 450-seat pillarless hall, breakout rooms, stage lighting rig, and dedicated catering bays for corporate summits and weddings.',
    '60 Joel Ogunnaike Street, Ikeja GRA, Lagos',
    loc_ikeja_gra,
    'Lagos',
    'Ikeja',
    'Ikeja GRA & Isaac John',
    'indoor',
    450,
    'Daily: 8:00 AM – 11:00 PM',
    180000000,
    480000000,
    'NGN',
    'total',
    ARRAY['event-venues', 'hotels-resorts'],
    ARRAY['corporate-retreat', 'wedding-reception'],
    ARRAY['parking', 'private-room', 'wi-fi', 'av-projector', 'dance-floor'],
    ARRAY['Company outing', 'End-of-year event', 'Wedding celebration', 'Office celebration'],
    ARRAY['group', 'private_hire'],
    '/assets/images/venues/glasshouse-pavilion.jpg',
    ARRAY['/assets/images/venues/rooftop-lounge.jpg'],
    NULL,
    4.7,
    15,
    false,
    true
  ),
  -- 19. The Grand Pavilion Estate Gardens (placeholder - need details)
  -- Using similar structure as other venues
  (
    'The Grand Pavilion Estate Gardens',
    'the-grand-pavilion-estate-gardens',
    'Elegant estate gardens with manicured lawns and pavilion spaces for exclusive private events.',
    'Estate Gardens, Lagos',
    loc_lekki_phase1,
    'Lagos',
    'Lekki',
    'Lekki Phase 1 (Admiralty Way)',
    'outdoor',
    150,
    'By Appointment',
    10000000,
    30000000,
    'NGN',
    'total',
    ARRAY['event-venues'],
    ARRAY['wedding-reception'],
    ARRAY['parking', 'private-room'],
    ARRAY['Wedding celebration', 'Private event'],
    ARRAY['private_hire'],
    '/assets/images/venues/glasshouse-pavilion.jpg',
    ARRAY['/assets/images/venues/salsa-courtyard.jpg'],
    NULL,
    4.6,
    8,
    false,
    true
  ),
  -- 20. Urban Oasis Wellness Center (placeholder)
  (
    'Urban Oasis Wellness Center',
    'urban-oasis-wellness-center',
    'Modern wellness center offering yoga classes, meditation sessions, and holistic treatments.',
    'Wellness District, Lagos',
    loc_vi_adeola,
    'Lagos',
    'Victoria Island',
    'Adeola Odeku & Saka Tinubu',
    'indoor',
    40,
    'Daily: 7:00 AM – 9:00 PM',
    2500000,
    6000000,
    'NGN',
    'per_person',
    ARRAY['relaxation-experiences'],
    ARRAY['day-spa'],
    ARRAY['wi-fi', 'parking'],
    ARRAY['Date night', 'Friends'' hangout'],
    ARRAY['table', 'group'],
    '/assets/images/venues/spa-retreat.jpg',
    ARRAY['/assets/images/venues/beach-resort.jpg'],
    NULL,
    4.5,
    12,
    false,
    true
  );

END $$;

-- ============================================================================
-- 6. ADD-ONS (4 add-ons)
-- ============================================================================
INSERT INTO add_ons (type, name, description, fixed_price_minor, currency, is_optional_fixed_price) VALUES
('event_coordinator', 'Event coordinator', 'Dedicated on-site Decompress coordinator managing venue liaison, guest arrival, and schedule.', 7500000, 'NGN', true),
('professional_photographer', 'Professional photographer', 'Curated event photographer with edited high-resolution gallery delivery.', 12000000, 'NGN', true),
('event_content_creator', 'Event content creator', 'Behind-the-scenes short-form video reels and instant social highlights captured during the event.', 9000000, 'NGN', true),
('coordinator_and_content_creator_package', 'Coordinator and content-creator package', 'Combined on-the-day event coordinator plus dedicated social content creator.', 15000000, 'NGN', true)
ON CONFLICT (name) DO NOTHING;

-- ============================================================================
-- 7. FAQ TOPICS (6 topics)
-- ============================================================================
INSERT INTO faq_topics (title, slug, display_order) VALUES
('Bookings', 'bookings', 1),
('Accounts', 'accounts', 2),
('Payments and invoices', 'payments-and-invoices', 3),
('Refunds and booking changes', 'refunds-and-booking-changes', 4),
('Event planning', 'event-planning', 5),
('Support', 'support', 6)
ON CONFLICT (title) DO NOTHING;

-- ============================================================================
-- 8. FAQ ITEMS (Sample - add all 21 items from seed-data.ts)
-- ============================================================================
-- Getting topic IDs first
DO $$
DECLARE
  topic_bookings UUID;
  topic_accounts UUID;
  topic_payments UUID;
BEGIN
  SELECT id INTO topic_bookings FROM faq_topics WHERE slug = 'bookings';
  SELECT id INTO topic_accounts FROM faq_topics WHERE slug = 'accounts';
  SELECT id INTO topic_payments FROM faq_topics WHERE slug = 'payments-and-invoices';

  INSERT INTO faq_items (topic_id, topic_slug, question, answer, display_order, is_published, requires_policy_confirmation) VALUES
  -- Bookings
  (topic_bookings, 'bookings', 'How do I make a booking?', 'Browse or search for a venue on Decompress, review its indicative Budget Range and facilities, and select Book Now. Fill in your preferred date, time, guest count, occasion and contact details to submit a booking request.', 1, false, false),
  (topic_bookings, 'bookings', 'Can I book as a guest?', 'Yes. You can browse venues and submit a booking request as a guest using your name, email address and phone number without creating an account.', 2, false, false),
  (topic_bookings, 'bookings', 'How do I know whether my booking is confirmed?', 'When you submit a request, you receive a booking reference (DCP-XXXXXX) with status Pending while our team confirms availability with the venue. Once approved and payment is completed, your booking status moves to Confirmed and you receive an email confirmation and invoice.', 3, false, false),
  (topic_bookings, 'bookings', 'Can I change or cancel a booking?', 'Contact Decompress support with your booking reference (DCP-XXXXXX) to request a date, guest-count, or cancellation update.', 4, false, true),
  -- Accounts
  (topic_accounts, 'accounts', 'Do I need an account to browse Decompress?', 'No. Anyone can visit Decompress, search venues and experiences, filter by Budget Range and location, and submit a guest booking request without an account.', 1, false, false),
  (topic_accounts, 'accounts', 'What are the benefits of creating an account?', 'With an account you can save favourite venues, track all your bookings in one dashboard, access your invoices, review venues, and opt in to exclusive offers.', 2, false, false);
END $$;

-- ============================================================================
-- 9. SITE SETTINGS (singleton record)
-- ============================================================================
-- Note: site_settings is a singleton table - update if exists, insert if not
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM site_settings LIMIT 1) THEN
    -- Update existing settings
    UPDATE site_settings SET
      support_email = 'decompresshub@gmail.com',
      support_phone = '+234 815 167 9375',
      support_hours = 'Monday – Saturday, 8:00 AM – 10:00 PM WAT',
      guest_payment_mode = 'guest_checkout',
      wallet_enabled = true,
      default_currency = 'NGN',
      default_timezone = 'Africa/Lagos',
      updated_at = NOW();
  ELSE
    -- Insert new settings
    INSERT INTO site_settings (
      support_email,
      support_phone,
      support_hours,
      guest_payment_mode,
      wallet_enabled,
      default_currency,
      default_timezone
    ) VALUES (
      'decompresshub@gmail.com',
      '+234 815 167 9375',
      'Monday – Saturday, 8:00 AM – 10:00 PM WAT',
      'guest_checkout',
      true,
      'NGN',
      'Africa/Lagos'
    );
  END IF;
END $$;

-- ============================================================================
-- VERIFICATION QUERIES
-- ============================================================================
-- Run these after executing the seed script to verify data was inserted:

-- Check counts
SELECT 'categories' as table_name, COUNT(*) as count FROM categories
UNION ALL
SELECT 'locations', COUNT(*) FROM locations
UNION ALL
SELECT 'facilities', COUNT(*) FROM facilities
UNION ALL
SELECT 'experience_tags', COUNT(*) FROM experience_tags
UNION ALL
SELECT 'venues', COUNT(*) FROM venues
UNION ALL
SELECT 'add_ons', COUNT(*) FROM add_ons
UNION ALL
SELECT 'faq_topics', COUNT(*) FROM faq_topics
UNION ALL
SELECT 'faq_items', COUNT(*) FROM faq_items
UNION ALL
SELECT 'site_settings', COUNT(*) FROM site_settings;

-- Check venue names
SELECT name, slug FROM venues ORDER BY name;

-- ============================================================================
-- DONE! 🎉
-- ============================================================================
