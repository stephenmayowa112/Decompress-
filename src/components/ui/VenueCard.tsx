'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { MapPin, Star, Users } from 'lucide-react';
import { Venue } from '@/src/types/domain';
import { formatBudgetRange } from '@/src/lib/format';
import { getBlurDataUrl } from '@/src/lib/image-blur';
import { SEED_CATEGORIES } from '@/src/lib/seed-data';
import { BrandLinkButton } from '@/src/components/ui/Button';
import { FavouriteButton } from '@/src/components/ui/FavouriteButton';

export interface VenueCardProps {
  venue: Venue;
  prefillDate?: string;
  priority?: boolean;
  showBudgetRange?: boolean;
}

export function VenueCard({
  venue,
  prefillDate,
  priority = false,
  showBudgetRange = true,
}: VenueCardProps) {
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const imgError = failedImageUrl === venue.heroImageUrl;

  const categoryNames = venue.categorySlugs
    .map((slug) => SEED_CATEGORIES.find((c) => c.slug === slug)?.name || slug)
    .slice(0, 2);

  const detailHref = prefillDate
    ? `/venues/${venue.slug}?date=${encodeURIComponent(prefillDate)}`
    : `/venues/${venue.slug}`;

  const bookHref = prefillDate
    ? `/book/${venue.slug}?date=${encodeURIComponent(prefillDate)}`
    : `/book/${venue.slug}`;

  return (
    <article className="dc-clay-surface group flex flex-col rounded-3xl hover:-translate-y-1 overflow-hidden ease-out">
      {/* Clean Representative Venue Image + Save Favourite */}
      <div className="relative aspect-[16/10] w-full bg-gradient-to-br from-brand-navy via-brand-navy-light to-brand-teal overflow-hidden">
        <Link
          href={detailHref}
          className="relative block h-full w-full focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-brand-teal focus-visible:ring-offset-2 rounded-t-3xl"
        >
          {!imgError && venue.heroImageUrl ? (
            <>
              <Image
                key={venue.heroImageUrl}
                src={venue.heroImageUrl}
                alt={venue.name}
                fill
                priority={priority}
                quality={80}
                placeholder="blur"
                blurDataURL={getBlurDataUrl(venue.heroImageUrl)}
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                referrerPolicy="no-referrer"
                onError={() => setFailedImageUrl(venue.heroImageUrl)}
                className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-brand-navy/35 to-transparent"
              />
            </>
          ) : (
            <div className="flex h-full w-full flex-col justify-end bg-gradient-to-br from-brand-navy via-brand-navy-light to-brand-teal p-6 text-white">
              <p className="text-xl font-bold">{venue.name}</p>
              <p className="text-sm text-surface-teal mt-1">
                {venue.area}, {venue.city}
              </p>
            </div>
          )}
        </Link>
        <div className="absolute top-4 right-4 z-10">
          <FavouriteButton venueId={venue.id} venueName={venue.name} compact />
        </div>
      </div>

      {/* Card Body — Airy Spacing & Unboxed Metadata */}
      <div className="flex flex-1 flex-col justify-between p-4 sm:p-6 gap-3.5 sm:gap-4">
        <div className="space-y-2.5 sm:space-y-3">
          {/* Unboxed category & setting metadata line */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-brand-teal-text">
            <span>{categoryNames.join(' / ')}</span>
            <span aria-hidden="true">·</span>
            <span className="capitalize">{venue.setting}</span>
            {venue.experienceTags.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-brand-navy/70">
                  {venue.experienceTags
                    .slice(0, 2)
                    .map((t) => t.replace(/-/g, ' '))
                    .join(', ')}
                </span>
              </>
            )}
          </div>

          <div className="flex items-start justify-between gap-3">
            <h3 className="text-lg sm:text-xl font-bold tracking-tight text-brand-navy leading-tight min-w-0">
              <Link
                href={detailHref}
                className="hover:text-brand-teal-text transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal rounded"
              >
                {venue.name}
              </Link>
            </h3>

            {venue.ratingAverage > 0 && (
              <div
                className="flex items-center gap-1.5 shrink-0 text-sm font-semibold text-brand-navy tabular-nums"
                aria-label={`Rated ${venue.ratingAverage} out of 5 from ${venue.reviewCount} verified reviews`}
              >
                <Star className="h-4 w-4 fill-brand-yellow text-brand-yellow shrink-0" />
                <span>{venue.ratingAverage.toFixed(1)}</span>
                <span className="text-xs font-normal text-brand-navy/60">({venue.reviewCount})</span>
              </div>
            )}
          </div>

          <p className="flex items-center gap-2 text-sm text-brand-navy/75 min-w-0">
            <MapPin className="h-4 w-4 text-brand-teal shrink-0" />
            <span className="truncate">
              {venue.area} · {venue.neighbourhood}
            </span>
          </p>

          <p className="text-sm text-brand-navy/80 line-clamp-2 leading-relaxed">
            {venue.description}
          </p>
        </div>

        {/* Budget Range + Capacity + Brand CTAs */}
        <div className="space-y-3 pt-1">
          {showBudgetRange ? (
            <div className="rounded-2xl bg-surface-teal/90 px-4 py-3 sm:px-5 sm:py-3.5 flex flex-wrap items-baseline justify-between gap-2 text-sm">
              <div className="min-w-0">
                <span className="block text-[11px] sm:text-xs font-medium text-brand-teal-text uppercase tracking-wide">
                  Indicative Budget Range
                </span>
                <span className="font-bold text-brand-navy tabular-nums text-[15px] sm:text-base mt-0.5 block">
                  {formatBudgetRange(
                    venue.budgetMinMinor,
                    venue.budgetMaxMinor,
                    venue.currency,
                    venue.budgetBasis
                  )}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-brand-navy/75 tabular-nums shrink-0">
                <Users className="h-4 w-4 text-brand-teal" />
                <span>Up to {venue.capacity}</span>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-sm font-medium text-brand-navy/75 tabular-nums">
              <Users className="h-4 w-4 text-brand-teal" />
              <span>Capacity: Up to {venue.capacity}</span>
            </div>
          )}

          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 sm:gap-2.5">
            <BrandLinkButton
              href={detailHref}
              variant="secondary"
              size="sm"
              fullWidthOnMobile={false}
              className="w-full sm:flex-1 px-3 text-sm sm:text-base whitespace-nowrap"
            >
              View Details
            </BrandLinkButton>
            <BrandLinkButton
              href={bookHref}
              variant="primary"
              size="sm"
              fullWidthOnMobile={false}
              className="w-full sm:flex-1 px-3 text-sm sm:text-base whitespace-nowrap"
            >
              Book Now
            </BrandLinkButton>
          </div>
        </div>
      </div>
    </article>
  );
}
