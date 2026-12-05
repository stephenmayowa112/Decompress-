'use client';

import React, { useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Heart } from 'lucide-react';
import { useDecompress } from '@/src/context/DecompressContext';
import { cn } from '@/lib/utils';

export interface FavouriteButtonProps {
  venueId: string;
  venueName: string;
  compact?: boolean;
  className?: string;
}

export function FavouriteButton({
  venueId,
  venueName,
  compact = false,
  className,
}: FavouriteButtonProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { favouriteVenueIds, toggleFavouriteVenue } = useDecompress();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const isSaved = favouriteVenueIds.includes(venueId);

  const handleToggle = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const result = await toggleFavouriteVenue(venueId);
      if (result === 'requires_auth') {
        const nextUrl = pathname ? `?next=${encodeURIComponent(pathname)}` : '';
        router.push(`/login${nextUrl}`);
      } else if (result === 'requires_verification') {
        setNotice('Verify your email in Account to save favourites.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={cn('relative inline-flex flex-col items-end', className)}>
      <button
        type="button"
        onClick={handleToggle}
        disabled={busy}
        aria-pressed={isSaved}
        aria-label={isSaved ? `Remove ${venueName} from favourites` : `Save ${venueName} to favourites`}
        title={isSaved ? 'Saved in favourites' : 'Save to favourites'}
        className={cn(
          'inline-flex items-center justify-center gap-2 rounded-xl border transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-brand-teal focus-visible:ring-offset-1 disabled:opacity-60',
          compact ? 'h-11 w-11 bg-white/95 backdrop-blur-sm border-brand-navy/15 shadow-md hover:shadow-lg' : 'min-h-[44px] px-4 py-2.5 text-sm font-semibold bg-white border-brand-navy/15',
          isSaved
            ? 'text-brand-coral-text border-brand-coral/40 bg-white hover:bg-red-50'
            : 'text-brand-navy hover:bg-surface-teal hover:border-brand-teal/30'
        )}
      >
        <Heart
          className={cn(
            'h-5 w-5 shrink-0 transition-all duration-200',
            isSaved ? 'fill-brand-coral text-brand-coral scale-110' : 'text-brand-navy/75'
          )}
        />
        {!compact && <span className="whitespace-nowrap">{isSaved ? 'Saved' : 'Save Venue'}</span>}
      </button>
      {notice && (
        <span
          role="status"
          className="mt-2 rounded-lg bg-brand-navy px-3 py-1.5 text-xs font-medium text-white shadow-lg whitespace-nowrap animate-in fade-in slide-in-from-top-1 duration-200"
        >
          {notice}
        </span>
      )}
    </div>
  );
}
