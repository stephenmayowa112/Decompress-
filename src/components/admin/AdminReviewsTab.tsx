'use client';

import React, { useState } from 'react';
import { Star, CheckCircle2, XCircle, Clock, Award } from 'lucide-react';
import { useDecompress } from '@/src/context/DecompressContext';
import { formatUtcTimestamp } from '@/src/lib/format';
import type { Review } from '@/src/types/domain';

type ModerationFilter = 'all' | 'pending' | 'approved' | 'rejected';

export function AdminReviewsTab() {
  const { reviews, siteSettings, adminModerateReview } = useDecompress();
  
  const [filter, setFilter] = useState<ModerationFilter>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const filtered = reviews.filter((review) => {
    // Filter by moderation status
    if (filter !== 'all' && review.moderationStatus !== filter) return false;

    // Filter by search term
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      return (
        review.venueName.toLowerCase().includes(q) ||
        review.bookingReference?.toLowerCase().includes(q) ||
        review.reviewerName?.toLowerCase().includes(q) ||
        review.venueFeedback?.toLowerCase().includes(q)
      );
    }

    return true;
  });

  const handleModerate = async (
    reviewId: string,
    status: 'pending' | 'approved' | 'rejected',
    isFeatured?: boolean
  ) => {
    setNotice(null);
    setBusyId(reviewId);
    try {
      await adminModerateReview(reviewId, status, isFeatured);
      setNotice({
        type: 'ok',
        text: `Review ${status}${isFeatured ? ' and featured' : ''}.`,
      });
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to moderate review.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const stats = {
    pending: reviews.filter(r => r.moderationStatus === 'pending').length,
    approved: reviews.filter(r => r.moderationStatus === 'approved').length,
    rejected: reviews.filter(r => r.moderationStatus === 'rejected').length,
    featured: reviews.filter(r => r.isFeatured).length,
  };

  return (
    <div className="space-y-5">
      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-4">
          <div className="flex items-center gap-2 text-amber-800">
            <Clock className="h-5 w-5" />
            <span className="text-xs font-semibold">Pending</span>
          </div>
          <p className="text-2xl font-bold text-amber-900 mt-1">{stats.pending}</p>
        </div>

        <div className="rounded-xl bg-green-50 border border-green-200 p-4">
          <div className="flex items-center gap-2 text-green-800">
            <CheckCircle2 className="h-5 w-5" />
            <span className="text-xs font-semibold">Approved</span>
          </div>
          <p className="text-2xl font-bold text-green-900 mt-1">{stats.approved}</p>
        </div>

        <div className="rounded-xl bg-red-50 border border-red-200 p-4">
          <div className="flex items-center gap-2 text-red-800">
            <XCircle className="h-5 w-5" />
            <span className="text-xs font-semibold">Rejected</span>
          </div>
          <p className="text-2xl font-bold text-red-900 mt-1">{stats.rejected}</p>
        </div>

        <div className="rounded-xl bg-brand-navy/5 border border-brand-navy/20 p-4">
          <div className="flex items-center gap-2 text-brand-navy">
            <Award className="h-5 w-5" />
            <span className="text-xs font-semibold">Featured</span>
          </div>
          <p className="text-2xl font-bold text-brand-navy mt-1">{stats.featured}</p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
          {(['all', 'pending', 'approved', 'rejected'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setFilter(status)}
              className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold border capitalize whitespace-nowrap ${
                filter === status
                  ? 'bg-brand-navy text-white border-brand-navy'
                  : 'bg-white text-brand-navy border-brand-navy/15 hover:bg-surface-teal'
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        <input
          type="search"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search venue, reference, or feedback..."
          className="w-full md:w-72 min-h-[40px] rounded-xl border border-brand-navy/20 bg-white px-3.5 py-2 text-xs text-brand-navy focus:border-brand-teal focus:outline-none"
        />
      </div>

      {notice && (
        <div
          className={`rounded-xl px-4 py-3 text-sm border ${
            notice.type === 'ok'
              ? 'bg-surface-teal border-brand-teal/30 text-brand-navy'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Reviews List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white p-8 border border-brand-navy/15 text-center">
          <p className="text-sm text-brand-navy/70">
            No reviews match this filter.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((review) => (
            <article
              key={review.id}
              className="rounded-2xl bg-white p-4 sm:p-5 border border-brand-navy/15 space-y-4"
            >
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`h-4 w-4 ${
                            star <= review.rating
                              ? 'fill-brand-yellow text-brand-yellow'
                              : 'text-brand-navy/20'
                          }`}
                        />
                      ))}
                      <span className="ml-1 text-sm font-bold text-brand-navy">
                        {review.rating}.0
                      </span>
                    </div>

                    {review.isVerified && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-surface-teal px-2 py-0.5 text-xs font-semibold text-brand-teal-text">
                        <CheckCircle2 className="h-3 w-3" />
                        Verified
                      </span>
                    )}

                    {review.isFeatured && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-brand-yellow/20 px-2 py-0.5 text-xs font-semibold text-brand-navy">
                        <Award className="h-3 w-3" />
                        Featured
                      </span>
                    )}

                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${
                        review.moderationStatus === 'approved'
                          ? 'bg-green-100 text-green-800'
                          : review.moderationStatus === 'rejected'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {review.moderationStatus}
                    </span>
                  </div>

                  <div className="text-xs text-brand-navy/70">
                    <strong className="text-brand-navy">{review.venueName}</strong>
                    {' · '}
                    <span>{review.reviewerName || 'Anonymous'}</span>
                    {' · '}
                    <time>{formatUtcTimestamp(review.createdAtUtc, siteSettings.defaultTimezone)}</time>
                    {review.bookingReference && (
                      <>
                        {' · '}
                        <span className="font-mono">{review.bookingReference}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Feedback */}
              {review.venueFeedback && (
                <div className="rounded-xl bg-surface p-3 border border-brand-navy/10">
                  <p className="text-xs font-semibold text-brand-navy/70 mb-1">
                    Venue Feedback:
                  </p>
                  <p className="text-sm text-brand-navy leading-relaxed">
                    {review.venueFeedback}
                  </p>
                </div>
              )}

              {review.experienceFeedback && (
                <div className="rounded-xl bg-surface-teal/30 p-3 border border-brand-teal/20">
                  <p className="text-xs font-semibold text-brand-navy/70 mb-1">
                    Decompress Experience:
                  </p>
                  <p className="text-sm text-brand-navy leading-relaxed">
                    {review.experienceFeedback}
                  </p>
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-wrap gap-2 pt-2">
                {review.moderationStatus !== 'approved' && (
                  <button
                    type="button"
                    disabled={busyId === review.id}
                    onClick={() => handleModerate(review.id, 'approved')}
                    className="min-h-[36px] px-4 py-1.5 rounded-lg bg-green-600 text-white text-xs font-semibold hover:bg-green-700 disabled:opacity-50"
                  >
                    Approve
                  </button>
                )}

                {review.moderationStatus === 'approved' && !review.isFeatured && (
                  <button
                    type="button"
                    disabled={busyId === review.id}
                    onClick={() => handleModerate(review.id, 'approved', true)}
                    className="min-h-[36px] px-4 py-1.5 rounded-lg bg-brand-yellow text-brand-navy text-xs font-semibold hover:bg-brand-yellow/80 disabled:opacity-50"
                  >
                    Feature
                  </button>
                )}

                {review.moderationStatus === 'approved' && review.isFeatured && (
                  <button
                    type="button"
                    disabled={busyId === review.id}
                    onClick={() => handleModerate(review.id, 'approved', false)}
                    className="min-h-[36px] px-4 py-1.5 rounded-lg border border-brand-navy/20 text-brand-navy text-xs font-semibold hover:bg-surface disabled:opacity-50"
                  >
                    Unfeature
                  </button>
                )}

                {review.moderationStatus !== 'rejected' && (
                  <button
                    type="button"
                    disabled={busyId === review.id}
                    onClick={() => handleModerate(review.id, 'rejected')}
                    className="min-h-[36px] px-4 py-1.5 rounded-lg border border-red-300 text-red-700 text-xs font-semibold hover:bg-red-50 disabled:opacity-50"
                  >
                    Reject
                  </button>
                )}

                {review.moderationStatus === 'rejected' && (
                  <button
                    type="button"
                    disabled={busyId === review.id}
                    onClick={() => handleModerate(review.id, 'pending')}
                    className="min-h-[36px] px-4 py-1.5 rounded-lg border border-brand-navy/20 text-brand-navy text-xs font-semibold hover:bg-surface disabled:opacity-50"
                  >
                    Reset to Pending
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
