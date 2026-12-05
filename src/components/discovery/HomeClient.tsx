'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Search,
  Utensils,
  GlassWater,
  Music,
  Palmtree,
  CalendarHeart,
  Gamepad2,
  Sparkles,
  ArrowRight,
  ChevronDown,
  MapPin,
  Calendar,
  Flame,
} from 'lucide-react';
import { useDecompress } from '@/src/context/DecompressContext';
import { BrandButton, BrandLinkButton } from '@/src/components/ui/Button';
import { VenueCard } from '@/src/components/ui/VenueCard';
import { getBlurDataUrl } from '@/src/lib/image-blur';
import { SEED_OCCASIONS } from '@/src/lib/seed-data';
import { DEFAULT_VENUE_FILTERS, filterAndSortVenues } from '@/src/lib/search';
import { Venue } from '@/src/types/domain';

const CATEGORY_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Utensils,
  GlassWater,
  Music,
  Palmtree,
  CalendarHeart,
  Gamepad2,
  Sparkles,
};

const CATEGORY_IMAGE_MAP: Record<string, string> = {
  'restaurants-dining': '/assets/images/venues/fine-dining.jpg',
  nightlife: '/assets/images/venues/rooftop-lounge.jpg',
  'music-entertainment': '/assets/images/venues/salsa-courtyard.jpg',
  'hotels-resorts': '/assets/images/venues/beach-resort.jpg',
  'event-venues': '/assets/images/venues/glasshouse-pavilion.jpg',
  'games-recreation': '/assets/images/venues/bowling-lounge.jpg',
  'relaxation-experiences': '/assets/images/venues/spa-retreat.jpg',
};

const HERO_PHRASES = [
  'Date nights in Lagos',
  'Salsa, dining & lounges',
  'Group outings & events',
];

const HOW_IT_WORKS_STEPS = [
  {
    number: '01',
    title: 'Discover & compare',
    description:
      'Browse curated Lagos restaurants, rooftop lounges, beach clubs, games arenas, and spas with clear indicative Budget Ranges.',
  },
  {
    number: '02',
    title: 'Request without upfront charges',
    description:
      'Submit your booking request as a guest or signed-in member. Add optional event coordination whenever you need extra support.',
  },
  {
    number: '03',
    title: 'Confirm & enjoy the plan',
    description:
      'Our concierge team confirms venue availability, sends your payment link and PDF invoice when confirmed, and handles the details.',
  },
];

function buildHeroSlides(venues: Venue[]): Venue[] {
  const published = venues.filter((v) => v.isPublished && v.heroImageUrl);
  const prioritized = [
    ...published.filter((v) => v.isFeatured),
    ...published.filter((v) => !v.isFeatured),
  ];
  const seenImages = new Set<string>();
  const uniqueSlides: Venue[] = [];
  for (const venue of prioritized) {
    if (!seenImages.has(venue.heroImageUrl)) {
      seenImages.add(venue.heroImageUrl);
      uniqueSlides.push(venue);
    }
    if (uniqueSlides.length >= 6) break;
  }
  return uniqueSlides.length > 0 ? uniqueSlides : published.slice(0, 6);
}

export function HomeClient() {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const { venues, categories, faqItems } = useDecompress();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [slideIndex, setSlideIndex] = useState(0);

  const heroSlides = useMemo(() => buildHeroSlides(venues), [venues]);
  const slideCount = heroSlides.length;
  const activeSlideIndex = slideCount > 0 ? slideIndex % slideCount : 0;
  const activeSlide = heroSlides[activeSlideIndex] || null;
  const nextSlide =
    slideCount > 1 ? heroSlides[(activeSlideIndex + 1) % slideCount] : null;

  useEffect(() => {
    const timer = window.setInterval(() => {
      setPhraseIndex((prev) => (prev + 1) % HERO_PHRASES.length);
    }, 3800);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (slideCount <= 1) return;
    const timer = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % slideCount);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [slideCount]);

  const previewVenues = useMemo(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed && selectedCategory === 'all') {
      return venues.filter((v) => v.isPublished && v.isFeatured);
    }
    return filterAndSortVenues(venues, {
      ...DEFAULT_VENUE_FILTERS,
      q: trimmed,
      category: selectedCategory === 'all' ? '' : selectedCategory,
    });
  }, [venues, searchQuery, selectedCategory]);

  const publishedFaqs = useMemo(
    () =>
      faqItems
        .filter((item) => item.isPublished)
        .sort((a, b) => a.order - b.order)
        .slice(0, 4),
    [faqItems]
  );

  const handleHeroSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    const trimmed = searchQuery.trim();
    if (trimmed) params.set('q', trimmed);
    if (selectedCategory !== 'all') params.set('category', selectedCategory);
    const qs = params.toString();
    router.push(qs ? `/venues?${qs}` : '/venues');
  };

  return (
    <div className="overflow-x-clip">
      {/* 1. Full-Bleed Venue Slideshow Hero Section */}
      <section className="relative min-h-[480px] sm:min-h-[640px] lg:min-h-[680px] flex items-center overflow-hidden bg-brand-navy">
        {/* Background Crossfading Venue Slideshow */}
        <div aria-hidden="true" className="absolute inset-0 z-0 overflow-hidden bg-brand-navy">
          <AnimatePresence initial={false} mode="sync">
            {activeSlide && (
              <motion.div
                key={activeSlide.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{
                  opacity: {
                    duration: prefersReducedMotion ? 0.15 : 1.5,
                    ease: 'easeInOut',
                  },
                }}
                className="absolute inset-0"
              >
                <Image
                  src={activeSlide.heroImageUrl}
                  alt=""
                  fill
                  priority={activeSlideIndex === 0}
                  quality={78}
                  placeholder="blur"
                  blurDataURL={getBlurDataUrl(activeSlide.heroImageUrl)}
                  sizes="100vw"
                  referrerPolicy="no-referrer"
                  className="object-cover"
                />
              </motion.div>
            )}
          </AnimatePresence>
          {/* Quietly warm only the upcoming hero slide so crossfades never stall */}
          {nextSlide && nextSlide.id !== activeSlide?.id && (
            <div className="pointer-events-none absolute inset-0 opacity-0">
              <Image
                key={`preload_${nextSlide.id}`}
                src={nextSlide.heroImageUrl}
                alt=""
                fill
                loading="eager"
                quality={78}
                sizes="100vw"
                referrerPolicy="no-referrer"
                className="object-cover"
              />
            </div>
          )}
        </div>

        {/* Main Hero Foreground Content */}
        <div className="relative z-10 mx-auto w-full max-w-[1120px] px-5 sm:px-6 lg:px-8 pt-10 pb-12 sm:py-20 lg:py-24 text-left sm:text-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.2, 0.7, 0.2, 1] }}
            className="mx-auto max-w-[820px]"
          >
            {/* Text Content with Localized Background Overlay */}
            <div className="relative">
              <div className="absolute inset-0 -mx-4 -my-6 rounded-2xl bg-brand-navy/25 sm:-mx-8 sm:-my-10 sm:rounded-3xl sm:bg-gradient-to-br sm:from-brand-navy/29 sm:via-brand-navy/25 sm:to-brand-navy/22" />

              {/* Text content */}
              <div className="relative z-10 px-4 py-6 sm:px-8 sm:py-10">
            <h1 className="text-[2.1rem] sm:text-[clamp(2.25rem,4.6vw,3.65rem)] font-bold leading-[1.06] sm:leading-[1.08] tracking-[-0.03em] text-white drop-shadow-[0_4px_24px_rgba(9,24,42,0.6)]">
              <span className="inline-grid align-baseline sm:grid sm:min-h-[1.12em] sm:overflow-hidden">
                <AnimatePresence initial={false} mode="sync">
                  <motion.span
                    key={HERO_PHRASES[phraseIndex]}
                    initial={{
                      opacity: 0,
                      y: prefersReducedMotion ? 0 : 8,
                    }}
                    animate={{
                      opacity: 1,
                      y: 0,
                      transition: {
                        duration: prefersReducedMotion ? 0.15 : 0.8,
                        delay: prefersReducedMotion ? 0 : 0.3,
                        ease: [0.22, 0.61, 0.36, 1],
                      },
                    }}
                    exit={{
                      opacity: 0,
                      y: prefersReducedMotion ? 0 : -8,
                      transition: {
                        duration: prefersReducedMotion ? 0.15 : 0.7,
                        ease: [0.22, 0.61, 0.36, 1],
                      },
                    }}
                    className="col-start-1 row-start-1 inline-block whitespace-nowrap text-white sm:text-[#63E6DC]"
                  >
                    {HERO_PHRASES[phraseIndex]}
                  </motion.span>
                </AnimatePresence>
              </span>{' '}
              <span className="inline sm:hidden text-white">made</span>
              <span className="block sm:hidden text-[#2CE6DC]">effortless.</span>
              <span className="hidden sm:block text-white">made effortless.</span>
            </h1>

            <p className="mt-3.5 sm:mt-4 max-w-[330px] sm:max-w-[540px] sm:mx-auto text-[14px] leading-[1.5] sm:text-base lg:text-[17px] sm:leading-relaxed text-white/95 drop-shadow-[0_2px_14px_rgba(9,24,42,0.65)]">
              Discover curated restaurants, rooftop lounges, salsa nights, beach clubs, and event
              spaces across Lagos.
            </p>
            <p className="mt-3 mb-6 sm:mt-1.5 sm:mb-7 pl-3 sm:pl-0 border-l-[3px] border-[#1EE0D8] sm:border-l-0 max-w-[325px] sm:max-w-[540px] sm:mx-auto text-[13.5px] leading-[1.45] sm:text-base lg:text-[17px] sm:leading-relaxed text-white/92 drop-shadow-[0_2px_14px_rgba(9,24,42,0.65)]">
              Find experiences that{' '}
              <strong className="font-semibold text-white">suit your budget</strong> and let
              Decompress handle the booking.
            </p>

            {/* The 3 Signature Brand Action Buttons */}
            <div className="flex flex-col items-start sm:items-center gap-3 sm:gap-4 sm:flex-row sm:justify-center">
              <BrandLinkButton
                href="/experiences"
                variant="highlight"
                size="lg"
                fullWidthOnMobile={false}
                className="w-[74%] max-w-[264px] sm:w-auto sm:max-w-none min-h-[46px] sm:min-h-[54px] px-6 sm:px-8 py-2.5 sm:py-3.5 text-[15px] sm:text-lg rounded-full sm:rounded-2xl"
              >
                <span>Explore Experiences</span>
                <ArrowRight className="h-4 w-4 shrink-0 sm:hidden" aria-hidden="true" />
              </BrandLinkButton>

              <div className="grid grid-cols-2 gap-2.5 w-full sm:w-auto sm:flex sm:items-center sm:gap-4">
                <BrandLinkButton
                  href="/venues"
                  variant="secondary"
                  size="lg"
                  className="min-h-[42px] sm:min-h-[54px] px-3 sm:px-8 py-2 sm:py-3.5 text-[13px] sm:text-lg rounded-full sm:rounded-2xl border border-[#1FB6B2]/85 sm:border-white/25 bg-[#0C2D4E]/75 sm:bg-brand-navy/85 backdrop-blur-sm hover:bg-brand-navy"
                >
                  <MapPin className="h-4 w-4 text-[#2CE6DC] shrink-0 sm:hidden" aria-hidden="true" />
                  <span>Explore Venues</span>
                </BrandLinkButton>
                <BrandLinkButton
                  href="/plan-event"
                  variant="alternativeOnDark"
                  size="lg"
                  className="min-h-[42px] sm:min-h-[54px] px-3 sm:px-8 py-2 sm:py-3.5 text-[13px] sm:text-lg rounded-full sm:rounded-2xl border border-[#1FB6B2]/85 sm:border-2 sm:border-brand-teal bg-[#0C2D4E]/75 sm:bg-brand-navy/35 text-white sm:text-surface-teal backdrop-blur-sm"
                >
                  <Calendar className="h-4 w-4 text-[#2CE6DC] shrink-0 sm:hidden" aria-hidden="true" />
                  <span>Plan an Event</span>
                </BrandLinkButton>
              </div>
            </div>
              </div>
            </div>

            {/* Minimal Centered Slide Indicator Dots on Mobile */}
            {slideCount > 1 && (
              <div
                className="sm:hidden mt-7 flex items-center justify-center gap-1.5"
                role="tablist"
                aria-label="Featured venue slides"
              >
                {heroSlides.map((slide, idx) => {
                  const isActive = idx === activeSlideIndex;
                  return (
                    <button
                      key={slide.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-label={`Show ${slide.name}`}
                      onClick={() => setSlideIndex(idx)}
                      className="py-1.5 px-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal rounded"
                    >
                      <span
                        className={`block h-1.5 rounded-full transition-all duration-300 ${
                          isActive ? 'w-5 bg-[#24E0D8]' : 'w-1.5 bg-white/45'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            )}

            {/* Desktop Instant Search Bar inside Hero */}
            <div className="relative z-20 hidden sm:block mt-9 space-y-3.5">
              <form
                onSubmit={handleHeroSearchSubmit}
                className="mx-auto flex flex-row items-center gap-3 max-w-[660px]"
              >
                <div className="relative flex flex-1 min-w-0 items-center rounded-full border border-white/25 bg-white/95 backdrop-blur-md px-5 min-h-[54px] shadow-[0_14px_38px_rgba(8,22,38,0.32)] focus-within:border-brand-teal focus-within:ring-4 focus-within:ring-brand-teal/25 transition-all">
                  <Search className="h-4 w-4 text-brand-teal shrink-0" aria-hidden="true" />
                  <label htmlFor="hero-main-search" className="sr-only">
                    Search venue name, category, activity or experience such as salsa or karaoke
                  </label>
                  <input
                    id="hero-main-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder='Search "salsa", "karaoke", "Victoria Island", or "rooftop"...'
                    className="w-full min-w-0 bg-transparent px-3 py-2.5 text-[15px] text-brand-navy placeholder:text-brand-navy/50 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="min-h-[54px] px-8 rounded-full bg-brand-teal text-white text-[15px] font-semibold hover:bg-[#109390] hover:-translate-y-0.5 shadow-[0_12px_28px_rgba(8,22,38,0.28)] transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-white"
                >
                  Search venues
                </button>
              </form>

              {/* Quick popular experience links */}
              <div className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1.5 text-sm text-white/85">
                <span className="font-semibold text-white">Popular:</span>
                {['salsa', 'karaoke', 'live-band', 'beach-club', 'bowling', 'day-spa'].map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      setSearchQuery(term);
                      document.getElementById('featured-venues-preview')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className="py-1 underline decoration-[#EBC558]/80 underline-offset-4 hover:text-[#EBC558] font-medium cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal rounded px-1"
                  >
                    {term}
                  </button>
                ))}
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="text-[#FF9B85] font-semibold hover:underline cursor-pointer px-1"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Mobile Overlapping Curved Search Sheet (matches mobile design) */}
      <div className="sm:hidden relative z-20 -mt-5 rounded-t-[26px] bg-white px-4 pt-5 pb-4 shadow-[0_-10px_28px_rgba(8,22,38,0.16)] border-b border-brand-navy/8">
        <form
          onSubmit={handleHeroSearchSubmit}
          className="flex items-center gap-2 rounded-full border border-brand-navy/10 bg-[#F7F9FB] pl-4 pr-1.5 py-1.5 shadow-[0_6px_18px_rgba(18,59,96,0.06)] focus-within:border-brand-teal focus-within:ring-2 focus-within:ring-brand-teal/20 transition-all"
        >
          <Search className="h-4 w-4 text-brand-navy/45 shrink-0" aria-hidden="true" />
          <label htmlFor="hero-mobile-search" className="sr-only">
            Search venue name, category, activity or experience such as salsa or karaoke
          </label>
          <input
            id="hero-mobile-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder='Search "salsa", "karaoke", "Victoria Island"...'
            className="w-full min-w-0 bg-transparent py-1.5 text-base placeholder:text-[13.5px] text-brand-navy placeholder:text-brand-navy/50 focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Search venues"
            className="inline-flex h-10 w-12 items-center justify-center rounded-full bg-brand-teal text-white hover:bg-[#109390] shadow-[0_4px_12px_rgba(19,166,163,0.3)] transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>

        <div className="mt-3.5 flex items-center gap-2 overflow-x-auto pb-0.5 dc-no-scrollbar">
          <span className="text-xs font-bold text-brand-navy shrink-0">Popular:</span>
          {['salsa', 'karaoke', 'live-band', 'beach-club', 'bowling', 'day-spa'].map((term, idx) => {
            const isSelected = searchQuery.toLowerCase() === term;
            return (
              <button
                key={term}
                type="button"
                onClick={() => {
                  setSearchQuery(term);
                  document.getElementById('featured-venues-preview')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal ${
                  isSelected || (idx === 0 && !searchQuery)
                    ? 'bg-[#E7F5F3] text-brand-navy font-semibold border border-brand-teal/20'
                    : 'bg-[#F4F7FA] text-brand-navy/85 font-medium border border-brand-navy/8 hover:bg-[#E7F5F3]'
                }`}
              >
                {idx === 0 && <Flame className="h-3.5 w-3.5 text-[#E57C23] shrink-0" aria-hidden="true" />}
                <span>{term}</span>
              </button>
            );
          })}
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-xs font-semibold text-brand-coral-text px-2 py-1 shrink-0 cursor-pointer hover:underline"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Animated Minimal Concierge Journey Strip */}
      <div className="border-b border-brand-navy/8 bg-white/80">
        <div className="mx-auto max-w-[1120px] px-4 sm:px-6 lg:px-8 py-4">
          <div className="mx-auto flex max-w-[680px] items-center justify-center gap-3 sm:gap-5 text-xs sm:text-sm font-semibold text-brand-navy/75">
            <span className="whitespace-nowrap">Discover Venues</span>
            <div className="relative h-[2px] flex-1 dc-route-line" aria-hidden="true">
              <span className="dc-route-dot absolute -top-1 h-2.5 w-2.5 rounded-full bg-brand-teal" />
            </div>
            <span className="whitespace-nowrap text-brand-teal-text">Confirm Availability</span>
            <div className="relative hidden sm:block h-[2px] flex-1 dc-route-line" aria-hidden="true">
              <span className="dc-route-dot absolute -top-1 h-2.5 w-2.5 rounded-full bg-brand-gold" />
            </div>
            <span className="hidden sm:inline whitespace-nowrap">Arrive &amp; Enjoy</span>
          </div>
        </div>
      </div>

      {/* 2. Curated Categories */}
      <section className="py-12 sm:py-16 lg:py-20">
        <div className="mx-auto max-w-[1120px] px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10 sm:mb-12">
            <div className="space-y-3 max-w-2xl">
              <p className="text-xs font-semibold tracking-[0.12em] uppercase text-brand-teal-text">
                Curated Categories
              </p>
              <h2 className="text-3xl sm:text-[42px] font-bold tracking-[-0.03em] leading-[1.1] text-brand-navy">
                Seven ways to unwind across Lagos.
              </h2>
            </div>
            {selectedCategory !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className="text-sm font-semibold text-brand-teal-text hover:underline self-start sm:self-auto cursor-pointer min-h-[36px]"
              >
                Show all categories ({venues.filter((v) => v.isPublished).length} venues)
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-5 sm:gap-6">
            {categories.map((cat, idx) => {
              const IconComponent = CATEGORY_ICON_MAP[cat.iconName] || Sparkles;
              const categoryImage =
                CATEGORY_IMAGE_MAP[cat.slug] || '/assets/images/venues/fine-dining.jpg';
              const matchingCount = venues.filter(
                (v) => v.isPublished && v.categorySlugs.includes(cat.slug)
              ).length;
              const isSelected = selectedCategory === cat.slug;
              const spanClass =
                idx < 2 || idx >= 5 ? 'lg:col-span-3' : 'lg:col-span-2';

              return (
                <div
                  key={cat.id}
                  className={`${spanClass} group flex flex-col justify-between overflow-hidden rounded-[28px] transition-all duration-300 ease-out hover:-translate-y-1.5 hover:shadow-[0_24px_48px_rgba(18,59,96,0.12)] ${
                    isSelected
                      ? 'bg-brand-navy text-white shadow-[0_20px_44px_rgba(18,59,96,0.18)]'
                      : 'bg-surface-teal text-brand-navy border border-brand-navy/6'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      const next = isSelected ? 'all' : cat.slug;
                      setSelectedCategory(next);
                      if (next !== 'all') {
                        document
                          .getElementById('featured-venues-preview')
                          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }
                    }}
                    aria-pressed={isSelected}
                    className="flex-1 flex flex-col text-left cursor-pointer focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-brand-teal"
                  >
                    <div className="relative h-44 sm:h-48 w-full overflow-hidden bg-brand-navy/10 shrink-0">
                      <Image
                        src={categoryImage}
                        alt={cat.name}
                        fill
                        quality={80}
                        placeholder="blur"
                        blurDataURL={getBlurDataUrl(categoryImage)}
                        sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        referrerPolicy="no-referrer"
                        className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-brand-navy/35 via-transparent to-transparent" />
                    </div>

                    <div className="px-6 sm:px-7 pt-4">
                      <div className="flex items-center justify-between gap-3 mb-4">
                        <div
                          className={`-mt-10 relative z-10 flex h-12 w-12 items-center justify-center rounded-full shadow-md shrink-0 ring-4 ${
                            isSelected
                              ? 'bg-brand-navy text-brand-yellow ring-brand-navy'
                              : 'bg-white text-brand-teal ring-surface-teal'
                          }`}
                        >
                          <IconComponent className="h-5 w-5" />
                        </div>
                        <span
                          className={`text-xs font-semibold tabular-nums ${
                            isSelected ? 'text-surface-teal' : 'text-brand-teal-text'
                          }`}
                        >
                          {matchingCount} {matchingCount === 1 ? 'venue' : 'venues'}
                        </span>
                      </div>

                      <h3
                        className={`text-xl sm:text-2xl font-semibold tracking-[-0.02em] mb-2 ${
                          isSelected ? 'text-white' : 'text-brand-navy'
                        }`}
                      >
                        {cat.name}
                      </h3>
                      <p
                        className={`text-sm sm:text-[15px] leading-relaxed ${
                          isSelected ? 'text-surface-teal/85' : 'text-brand-navy/70'
                        }`}
                      >
                        {cat.description}
                      </p>
                    </div>
                  </button>

                  <div className="px-6 sm:px-7 pt-5 pb-6 sm:pb-7">
                    <Link
                      href={`/venues?category=${encodeURIComponent(cat.slug)}`}
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold tracking-[0.06em] uppercase transition-transform duration-200 group-hover:translate-x-1 ${
                        isSelected ? 'text-brand-yellow' : 'text-brand-teal-text'
                      }`}
                    >
                      <span>Explore category</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Featured & Popular Venues (Live Preview) */}
      <section id="featured-venues-preview" className="py-12 sm:py-16 lg:py-20 scroll-mt-20">
        <div className="mx-auto max-w-[1120px] px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-3 min-w-0">
              <p className="text-xs font-semibold tracking-[0.12em] uppercase text-brand-teal-text">
                {searchQuery.trim() || selectedCategory !== 'all'
                  ? 'Filtered Results'
                  : 'Featured Venues'}
              </p>
              <h2 className="text-3xl sm:text-[42px] font-bold tracking-[-0.03em] leading-[1.1] text-brand-navy">
                {searchQuery.trim()
                  ? `Matches for "${searchQuery.trim()}" (${previewVenues.length})`
                  : selectedCategory !== 'all'
                  ? `${
                      categories.find((c) => c.slug === selectedCategory)?.name || 'Category'
                    } (${previewVenues.length})`
                  : 'Handpicked places to decompress.'}
              </h2>
              <p className="text-sm sm:text-base text-brand-navy/70 max-w-2xl">
                View each venue&apos;s indicative Budget Range in its details—always a guide, never a
                strict minimum spend rule.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 self-start sm:self-auto">
              {(searchQuery.trim() || selectedCategory !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('all');
                  }}
                  className="text-sm font-semibold text-brand-coral-text hover:underline cursor-pointer whitespace-nowrap"
                >
                  Clear filter
                </button>
              )}
              <Link
                href={
                  searchQuery.trim() || selectedCategory !== 'all'
                    ? `/venues?${new URLSearchParams({
                        ...(searchQuery.trim() ? { q: searchQuery.trim() } : {}),
                        ...(selectedCategory !== 'all' ? { category: selectedCategory } : {}),
                      }).toString()}`
                    : '/venues'
                }
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-teal-text hover:translate-x-1 transition-transform whitespace-nowrap"
              >
                <span>View all {venues.filter((v) => v.isPublished).length} venues</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {previewVenues.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
              {previewVenues.map((venue) => (
                <VenueCard key={venue.id} venue={venue} showBudgetRange={false} />
              ))}
            </div>
          ) : (
            <div className="rounded-[28px] bg-white p-10 sm:p-12 text-center border border-brand-navy/8 shadow-[0_8px_28px_rgba(18,59,96,0.05)] space-y-3">
              <p className="text-lg font-semibold text-brand-navy">
                No venues matched &ldquo;{searchQuery}&rdquo;
              </p>
              <p className="text-sm text-brand-navy/70 max-w-md mx-auto">
                Try searching for an experience like &ldquo;salsa&rdquo;, &ldquo;karaoke&rdquo;,
                &ldquo;bowling&rdquo;, or reset filters to browse all venues.
              </p>
              <div className="pt-2 flex justify-center">
                <BrandButton
                  variant="secondary"
                  size="sm"
                  fullWidthOnMobile={false}
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('all');
                  }}
                >
                  Reset Preview Filters
                </BrandButton>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 5. How Decompress Works */}
      <section className="py-12 sm:py-16 lg:py-20">
        <div className="mx-auto max-w-[1120px] px-4 sm:px-6 lg:px-8">
          <div className="space-y-3 mb-12">
            <p className="text-xs font-semibold tracking-[0.12em] uppercase text-brand-teal-text">
              How It Works
            </p>
            <h2 className="text-3xl sm:text-[42px] font-bold tracking-[-0.03em] leading-[1.1] text-brand-navy">
              Discover, request, enjoy.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
            {HOW_IT_WORKS_STEPS.map((step) => (
              <div
                key={step.number}
                className="transition-transform duration-200 hover:-translate-y-1 space-y-2.5"
              >
                <p className="text-sm font-bold text-brand-teal tabular-nums">{step.number}</p>
                <h3 className="text-xl font-semibold tracking-[-0.015em] text-brand-navy">
                  {step.title}
                </h3>
                <p className="text-[15px] leading-relaxed text-brand-navy/70">{step.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Plan by Occasion (12 Occasions on Light Teal Surface) */}
      <section className="py-8 sm:py-12">
        <div className="mx-auto max-w-[1120px] px-4 sm:px-6 lg:px-8">
          <div className="rounded-[32px] bg-surface-teal p-7 sm:p-10 lg:p-12 space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
              <div className="space-y-2.5 max-w-2xl">
                <p className="text-xs font-semibold tracking-[0.12em] uppercase text-brand-teal-text">
                  Occasions
                </p>
                <h2 className="text-2xl sm:text-4xl font-bold tracking-[-0.03em] leading-[1.1] text-brand-navy">
                  Plan around the moment.
                </h2>
                <p className="text-sm sm:text-base text-brand-navy/75">
                  Filter venues curated for quiet date nights, milestone birthdays, corporate
                  off-sites, or weekend group hangouts.
                </p>
              </div>
              <BrandLinkButton
                href="/plan-event"
                variant="alternative"
                size="sm"
                fullWidthOnMobile
              >
                Request Event Coordination
              </BrandLinkButton>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              {SEED_OCCASIONS.map((occasion) => {
                const count = venues.filter(
                  (v) =>
                    v.isPublished &&
                    v.occasions.some((o) => o.toLowerCase() === occasion.toLowerCase())
                ).length;
                return (
                  <Link
                    key={occasion}
                    href={`/venues?occasion=${encodeURIComponent(occasion)}`}
                    className="flex items-center justify-between gap-2 min-h-[50px] rounded-2xl bg-white px-4 py-3 shadow-[0_2px_10px_rgba(18,59,96,0.04)] hover:shadow-[0_10px_24px_rgba(18,59,96,0.09)] hover:-translate-y-0.5 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
                  >
                    <span className="text-sm font-semibold text-brand-navy">{occasion}</span>
                    <span className="text-xs font-semibold text-brand-teal-text tabular-nums shrink-0">
                      {count}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 7. FAQ Section */}
      <section className="py-12 sm:py-16 lg:py-20">
        <div className="mx-auto max-w-[1120px] px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div className="space-y-3">
              <p className="text-xs font-semibold tracking-[0.12em] uppercase text-brand-teal-text">
                FAQ
              </p>
              <h2 className="text-3xl sm:text-[42px] font-bold tracking-[-0.03em] leading-[1.1] text-brand-navy">
                Questions, answered.
              </h2>
            </div>
            <Link
              href="/faq"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-teal-text hover:translate-x-1 transition-transform whitespace-nowrap"
            >
              <span>Visit Help Centre</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {publishedFaqs.length > 0 ? (
            <div className="border-t border-brand-navy/12">
              {publishedFaqs.map((item, idx) => (
                <details
                  key={item.id}
                  className="group border-b border-brand-navy/12 py-6"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base sm:text-lg font-semibold text-brand-navy">
                    <span className="flex items-baseline gap-5">
                      <span className="text-sm font-medium text-brand-navy/45 tabular-nums">
                        0{idx + 1}
                      </span>
                      <span>{item.question}</span>
                    </span>
                    <ChevronDown className="h-5 w-5 text-brand-teal shrink-0 transition-transform duration-200 group-open:rotate-180" />
                  </summary>
                  <p className="mt-4 pl-10 text-sm sm:text-[15px] leading-relaxed text-brand-navy/75 whitespace-pre-line">
                    {item.answer}
                  </p>
                </details>
              ))}
            </div>
          ) : (
            <div className="border-y border-brand-navy/12 py-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-sm sm:text-base text-brand-navy/75 max-w-2xl">
                Our published policy answers appear here as soon as they are finalised. Need help
                with a venue, Budget Range, or booking reference right now?
              </p>
              <Link
                href="/contact"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-teal-text hover:underline whitespace-nowrap shrink-0"
              >
                <span>Message customer care</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* 8. Event Planning CTA Banner */}
      <section className="pb-6 pt-4">
        <div className="mx-auto max-w-[1120px] px-4 sm:px-6 lg:px-8">
          <div className="rounded-[32px] bg-brand-navy text-white px-7 py-12 sm:px-14 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center shadow-[0_24px_56px_rgba(18,59,96,0.18)]">
            <div className="lg:col-span-7 space-y-3">
              <h2 className="text-3xl sm:text-[40px] font-bold tracking-[-0.03em] leading-[1.1] text-white">
                Planning something bigger than a table?
              </h2>
              <p className="text-base sm:text-lg text-surface-teal/85 leading-relaxed max-w-xl">
                Choose from venue sourcing, partial planning, or full event coordination with
                optional photography, DJ curation, and on-the-day support.
              </p>
            </div>
            <div className="lg:col-span-5 flex flex-col sm:flex-row lg:justify-end items-stretch sm:items-center gap-3.5">
              <BrandLinkButton href="/plan-event" variant="primary" size="lg">
                Plan an Event
              </BrandLinkButton>
              <BrandLinkButton href="/contact" variant="alternativeOnDark" size="lg">
                Talk to us
              </BrandLinkButton>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
