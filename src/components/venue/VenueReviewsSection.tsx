'use client';

import React, { useState } from 'react';
import { Star, CheckCircle2, ThumbsUp } from 'lucide-react';
import { Review } from '@/src/types/domain';
import { formatUtcTimestamp } from '@/src/lib/format';

interface VenueReviewsSectionProps {
  venueId: string;
  venueName: string;
  venueSlug: string;
  ratingAverage: number;
  reviewCount: number;
  reviews: Review[];
  defaultTimezone?: string;
}

function StarRating({ rating, size = 'md' }: { rating: number; size?: 'sm' | 'md' | 'lg' }) {
  const sizeClasses = {
    sm: 'h-4 w-4',
    md: 'h-5 w-5',
    lg: 'h-6 w-6',
  };

  return (
    <div className="flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`${sizeClasses[size]} ${
            star <= rating
              ? 'fill-brand-yellow text-brand-yellow'
              : 'text-brand-navy/20'
          }`}
        />
      ))}
    </div>
  );
}

function ReviewCard({ review, timezone }: { review: Review; timezone: string }) {
  return (
    <article className="rounded-xl bg-white border border-brand-navy/10 p-4 sm:p-5 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-2">
          <div className="flex items-center gap-2 flex-wrap">
            <StarRating rating={review.rating} size="sm" />
            <span className="text-sm font-bold text-brand-navy">{review.rating}.0</span>
            {review.isVerified && (
              <span className="inline-flex items-center gap-1 rounded-full bg-surface-teal px-2 py-0.5 text-xs font-semibold text-brand-teal-text">
                <CheckCircle2 className="h-3 w-3" />
                Verified
              </span>
            )}
            {review.isFeatured && (
              <span className="inline-flex items-center rounded-full bg-brand-yellow/20 px-2 py-0.5 text-xs font-semibold text-brand-navy">
                Featured
              </span>
            )}
          </div>
          
          <div className="text-xs text-brand-navy/60">
            <span className="font-semibold">
              {review.reviewerName || 'Anonymous'}
            </span>
            {' · '}
            <time dateTime={review.createdAtUtc}>
              {formatUtcTimestamp(review.createdAtUtc, timezone)}
            </time>
            {review.bookingReference && (
              <>
                {' · '}
                <span className="font-mono">{review.bookingReference}</span>
              </>
            )}
          </div>
        </div>

        {review.helpfulCount > 0 && (
          <div className="flex items-center gap-1.5 text-xs text-brand-navy/70">
            <ThumbsUp className="h-3.5 w-3.5" />
            <span>{review.helpfulCount} helpful</span>
          </div>
        )}
      </div>

      {review.venueFeedback && (
        <p className="text-sm text-brand-navy leading-relaxed">
          {review.venueFeedback}
        </p>
      )}
    </article>
  );
}

export function VenueReviewsSection({
  venueId,
  venueName,
  ratingAverage,
  reviewCount,
  reviews,
  defaultTimezone = 'Africa/Lagos',
}: VenueReviewsSectionProps) {
  const [showAll, setShowAll] = useState(false);

  // Show only approved reviews
  const approvedReviews = reviews.filter(r => r.moderationStatus === 'approved');
  
  // Separate featured and regular reviews
  const featuredReviews = approvedReviews.filter(r => r.isFeatured);
  const regularReviews = approvedReviews.filter(r => !r.isFeatured);
  
  // Sort by date
  const sortedReviews = [
    ...featuredReviews,
    ...regularReviews
  ];

  const displayedReviews = showAll ? sortedReviews : sortedReviews.slice(0, 3);
  const hasMore = sortedReviews.length > 3;

  if (approvedReviews.length === 0) {
    return (
      <section className="space-y-4">
        <h2 className="text-xl sm:text-2xl font-bold text-brand-navy">Reviews</h2>
        <div className="rounded-xl bg-surface p-6 sm:p-8 text-center space-y-2">
          <Star className="h-12 w-12 mx-auto text-brand-navy/20" />
          <p className="text-sm font-semibold text-brand-navy">
            No reviews yet
          </p>
          <p className="text-xs text-brand-navy/70">
            Be the first to review {venueName} after your visit!
          </p>
        </div>
      </section>
    );
  }

  // Calculate rating distribution
  const ratingDistribution = [5, 4, 3, 2, 1].map(rating => ({
    stars: rating,
    count: approvedReviews.filter(r => r.rating === rating).length,
    percentage: approvedReviews.length > 0 
      ? Math.round((approvedReviews.filter(r => r.rating === rating).length / approvedReviews.length) * 100)
      : 0,
  }));

  return (
    <section className="space-y-5 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-brand-navy">
            Reviews & Ratings
          </h2>
          <p className="text-sm text-brand-navy/70">
            {reviewCount} verified {reviewCount === 1 ? 'review' : 'reviews'} from guests
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <div className="text-3xl sm:text-4xl font-bold text-brand-navy tabular-nums">
              {ratingAverage.toFixed(1)}
            </div>
            <StarRating rating={Math.round(ratingAverage)} size="sm" />
          </div>
        </div>
      </div>

      {/* Rating Distribution */}
      <div className="rounded-xl bg-surface p-4 sm:p-5 space-y-2">
        <p className="text-xs font-semibold text-brand-navy/70 uppercase tracking-wide">
          Rating Distribution
        </p>
        {ratingDistribution.map(({ stars, count, percentage }) => (
          <div key={stars} className="flex items-center gap-3">
            <span className="text-xs font-semibold text-brand-navy w-6">
              {stars}★
            </span>
            <div className="flex-1 h-2 bg-brand-navy/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-brand-yellow transition-all duration-300"
                style={{ width: `${percentage}%` }}
              />
            </div>
            <span className="text-xs text-brand-navy/60 w-10 text-right">
              {count}
            </span>
          </div>
        ))}
      </div>

      {/* Reviews List */}
      <div className="space-y-3">
        {displayedReviews.map((review) => (
          <ReviewCard
            key={review.id}
            review={review}
            timezone={defaultTimezone}
          />
        ))}
      </div>

      {hasMore && !showAll && (
        <div className="text-center pt-2">
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className="inline-flex items-center justify-center min-h-[42px] px-6 rounded-xl border-2 border-brand-navy text-brand-navy text-sm font-semibold hover:bg-brand-navy hover:text-white transition-colors"
          >
            Show All {sortedReviews.length} Reviews
          </button>
        </div>
      )}

      {showAll && hasMore && (
        <div className="text-center pt-2">
          <button
            type="button"
            onClick={() => setShowAll(false)}
            className="inline-flex items-center justify-center min-h-[42px] px-6 rounded-xl border border-brand-navy/20 text-brand-navy text-sm font-semibold hover:bg-surface transition-colors"
          >
            Show Less
          </button>
        </div>
      )}
    </section>
  );
}
