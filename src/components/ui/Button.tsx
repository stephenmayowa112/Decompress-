'use client';

import React from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

export type BrandButtonVariant =
  | 'primary'
  | 'highlight'
  | 'secondary'
  | 'alternative'
  | 'alternativeOnDark';
export type BrandButtonSize = 'lg' | 'md' | 'sm';

const VARIANT_CLASSES: Record<BrandButtonVariant, string> = {
  /**
   * Primary action: Rich Golden gradient (#EBC558 -> #D8A31E -> #C28D12) with Deep Navy semibold label (#123B60).
   * Matches the golden hero CTA across all primary actions ("Book Now", "Submit Booking Request", etc.).
   */
  primary:
    'bg-gradient-to-b from-[#EBC558] via-[#D8A31E] to-[#C28D12] text-brand-navy hover:from-[#F0CD68] hover:via-[#DFAC26] hover:to-[#CA9415] active:from-[#C99517] active:to-[#B5820D] shadow-[0_8px_20px_rgba(194,141,18,0.34)] hover:shadow-[0_14px_28px_rgba(194,141,18,0.46)] border border-[#F4D97E]/70',
  /**
   * Rich Golden highlight action (#D8A31E gradient) with high-contrast Deep Navy label (#123B60).
   */
  highlight:
    'bg-gradient-to-b from-[#EBC558] via-[#D8A31E] to-[#C28D12] text-brand-navy hover:from-[#F0CD68] hover:via-[#DFAC26] hover:to-[#CA9415] active:from-[#C99517] active:to-[#B5820D] shadow-[0_8px_20px_rgba(194,141,18,0.34)] hover:shadow-[0_14px_28px_rgba(194,141,18,0.46)] border border-[#F4D97E]/70',
  /**
   * Secondary action: Deep Navy fill (#123B60), crisp white semibold label.
   * Matches Decompress button guideline ("Explore Venues").
   */
  secondary:
    'bg-brand-navy text-white hover:bg-brand-navy-hover active:bg-brand-navy shadow-[0_8px_20px_rgba(18,59,96,0.18)] hover:shadow-[0_14px_28px_rgba(18,59,96,0.26)] border-2 border-transparent',
  /**
   * Alternative action on light surface: transparent background, crisp 2px Vibrant Teal border (#13A6A3),
   * accessible darker teal label (#0B6E6C).
   * Matches Decompress button guideline ("Plan an Event").
   */
  alternative:
    'bg-transparent border-2 border-brand-teal text-brand-teal-text hover:bg-surface-teal hover:shadow-[0_10px_24px_rgba(19,166,163,0.14)] active:bg-surface-teal/80',
  /**
   * Alternative action on Deep Navy dark surfaces:
   * transparent background, 2px Vibrant Teal border (#13A6A3), crisp Vibrant/Light Teal text.
   */
  alternativeOnDark:
    'bg-transparent border-2 border-brand-teal text-surface-teal hover:bg-brand-teal/15 hover:shadow-[0_10px_24px_rgba(19,166,163,0.22)] active:bg-brand-teal/25',
};

const SIZE_CLASSES: Record<BrandButtonSize, string> = {
  // Semibold labels scaled cleanly for mobile viewports while keeping desktop prominence
  lg: 'px-5 sm:px-8 py-3 sm:py-3.5 text-base sm:text-lg font-semibold rounded-2xl min-h-[48px] sm:min-h-[54px]',
  md: 'px-4 sm:px-6 py-2.5 sm:py-3 text-[15px] sm:text-lg font-semibold rounded-2xl min-h-[46px] sm:min-h-[50px]',
  sm: 'px-3.5 sm:px-5 py-2 sm:py-2.5 text-sm sm:text-base font-semibold rounded-2xl min-h-[44px]',
};

const BASE_CLASSES =
  'inline-flex items-center justify-center gap-2 text-center sm:whitespace-nowrap shrink-0 transition-all duration-200 ease-out hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-brand-teal focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none disabled:cursor-not-allowed cursor-pointer';

export interface BrandButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: BrandButtonVariant;
  size?: BrandButtonSize;
  fullWidthOnMobile?: boolean;
}

export function BrandButton({
  variant = 'primary',
  size = 'lg',
  fullWidthOnMobile = true,
  className,
  children,
  ...props
}: BrandButtonProps) {
  // Keep primary action labels prominent for clear visual hierarchy
  const effectiveSizeClass =
    variant === 'primary' && size === 'sm'
      ? 'px-3.5 sm:px-5 py-2 sm:py-2.5 text-[15px] sm:text-lg font-semibold rounded-2xl min-h-[44px]'
      : SIZE_CLASSES[size];

  return (
    <button
      className={cn(
        BASE_CLASSES,
        VARIANT_CLASSES[variant],
        effectiveSizeClass,
        fullWidthOnMobile ? 'w-full sm:w-auto' : 'w-auto',
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export interface BrandLinkButtonProps {
  href: string;
  variant?: BrandButtonVariant;
  size?: BrandButtonSize;
  fullWidthOnMobile?: boolean;
  className?: string;
  children: React.ReactNode;
}

export function BrandLinkButton({
  href,
  variant = 'primary',
  size = 'lg',
  fullWidthOnMobile = true,
  className,
  children,
}: BrandLinkButtonProps) {
  const effectiveSizeClass =
    variant === 'primary' && size === 'sm'
      ? 'px-3.5 sm:px-5 py-2 sm:py-2.5 text-[15px] sm:text-lg font-semibold rounded-2xl min-h-[44px]'
      : SIZE_CLASSES[size];

  return (
    <Link
      href={href}
      className={cn(
        BASE_CLASSES,
        VARIANT_CLASSES[variant],
        effectiveSizeClass,
        fullWidthOnMobile ? 'w-full sm:w-auto' : 'w-auto',
        className
      )}
    >
      {children}
    </Link>
  );
}
