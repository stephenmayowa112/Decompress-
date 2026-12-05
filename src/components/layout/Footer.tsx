'use client';

import React from 'react';
import Link from 'next/link';
import { useDecompress } from '@/src/context/DecompressContext';

/**
 * Airy Deep Navy (#123B60) Footer present on every page.
 * Includes mandatory navigation/legal links, customer care details,
 * and product attribution to Dreamily Tech Studio.
 */
export function Footer() {
  const { siteSettings } = useDecompress();

  return (
    <footer className="bg-brand-navy text-white mt-14 sm:mt-24">
      <div className="mx-auto max-w-[1120px] px-4 sm:px-6 lg:px-8 py-12 sm:py-20">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 sm:gap-12 lg:gap-10">
          {/* Column 1: Brand & Concierge Mission */}
          <div className="space-y-4">
            <Link
              href="/"
              className="inline-block text-xl font-bold tracking-tight text-white hover:text-brand-gold-light transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal rounded"
            >
              Decompress
            </Link>
            <p className="text-sm text-surface-teal/85 leading-relaxed">
              Discover social experiences, compare indicative Budget Ranges, request bookings, and
              arrange event coordination across Lagos—with less organising and more enjoying.
            </p>
          </div>

          {/* Column 2: Explore */}
          <div className="space-y-4">
            <h2 className="text-sm font-semibold text-white uppercase tracking-wide">Discover &amp; Plan</h2>
            <ul className="space-y-2.5 text-sm text-surface-teal/85">
              <li>
                <Link
                  href="/venues"
                  className="inline-block py-1 hover:text-white hover:translate-x-0.5 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal rounded"
                >
                  Explore Venues
                </Link>
              </li>
              <li>
                <Link
                  href="/experiences"
                  className="inline-block py-1 hover:text-white hover:translate-x-0.5 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal rounded"
                >
                  Explore Experiences
                </Link>
              </li>
              <li>
                <Link
                  href="/plan-event"
                  className="inline-block py-1 hover:text-white hover:translate-x-0.5 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal rounded"
                >
                  Plan an Event
                </Link>
              </li>
              <li>
                <Link
                  href="/account"
                  className="inline-block py-1 hover:text-white hover:translate-x-0.5 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal rounded"
                >
                  Account &amp; Bookings
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Mandatory Support & Legal Links */}
          <div className="space-y-4">
            <h2 className="text-sm font-semibold text-white uppercase tracking-wide">Support &amp; Legal</h2>
            <ul className="space-y-2.5 text-sm text-surface-teal/85">
              <li>
                <Link
                  href="/contact"
                  className="inline-block py-1 hover:text-white hover:translate-x-0.5 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal rounded"
                >
                  Contact Us
                </Link>
              </li>
              <li>
                <Link
                  href="/faq"
                  className="inline-block py-1 hover:text-white hover:translate-x-0.5 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal rounded"
                >
                  FAQ
                </Link>
              </li>
              <li>
                <Link
                  href="/terms"
                  className="inline-block py-1 hover:text-white hover:translate-x-0.5 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal rounded"
                >
                  Terms
                </Link>
              </li>
              <li>
                <Link
                  href="/privacy"
                  className="inline-block py-1 hover:text-white hover:translate-x-0.5 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal rounded"
                >
                  Privacy
                </Link>
              </li>
              <li>
                <Link
                  href="/admin"
                  className="inline-block py-1 hover:text-white hover:translate-x-0.5 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal rounded"
                >
                  Admin Console
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Configurable Customer Care from SiteSettings */}
          <div className="space-y-4">
            <h2 className="text-sm font-semibold text-white uppercase tracking-wide">Customer Care</h2>
            <div className="space-y-3 text-sm text-surface-teal/85">
              <p className="break-words">
                <a
                  href={`mailto:${siteSettings.supportEmail}`}
                  className="text-white hover:text-brand-gold-light underline decoration-brand-teal underline-offset-4 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal rounded"
                >
                  {siteSettings.supportEmail}
                </a>
              </p>
              <p>
                <a
                  href={`tel:${siteSettings.supportPhone.replace(/\s+/g, '')}`}
                  className="text-white hover:text-brand-gold-light underline decoration-brand-teal underline-offset-4 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal rounded"
                >
                  {siteSettings.supportPhone}
                </a>
              </p>
              <p className="text-xs text-surface-teal/70 leading-relaxed pt-1">
                {siteSettings.supportHours}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-10 sm:mt-14 pt-6 sm:pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-surface-teal/75">
          <p>© {new Date().getFullYear()} Decompress. All rights reserved.</p>

          <p className="text-xs text-surface-teal/70 text-center sm:text-right leading-relaxed">
            Built by Dreamily Tech Studio · Product Manager:{' '}
            <a
              href="https://www.linkedin.com/in/vivianonwuka?utm_source=share_via&utm_content=profile&utm_medium=member_ios"
              target="_blank"
              rel="noopener noreferrer"
              className="text-surface-teal/90 hover:text-brand-gold-light underline decoration-brand-teal/60 underline-offset-2 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal rounded"
            >
              Vivian Onwuka
            </a>{' '}
            · Developer:{' '}
            <a
              href="https://stephenmayowa.vercel.app"
              target="_blank"
              rel="noopener noreferrer"
              className="text-surface-teal/90 hover:text-brand-gold-light underline decoration-brand-teal/60 underline-offset-2 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal rounded"
            >
              Stephen Mayowa
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
