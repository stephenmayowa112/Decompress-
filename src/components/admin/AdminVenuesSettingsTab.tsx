'use client';

import React, { useState } from 'react';
import { Database, Save } from 'lucide-react';
import { useDecompress } from '@/src/context/DecompressContext';
import { GuestPaymentMode, SiteSettings } from '@/src/types/domain';
import { AdminVenueCmsManager } from '@/src/components/admin/AdminVenueCmsManager';

export function AdminVenuesSettingsTab() {
  const {
    siteSettings,
    isSeedingDatabase,
    databaseSeedStatus,
    adminUpdateSiteSettings,
    syncSeedDataToDatabase,
  } = useDecompress();

  const [settingsForm, setSettingsForm] = useState<SiteSettings>(siteSettings);
  const [banner, setBanner] = useState<string | null>(null);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await adminUpdateSiteSettings(settingsForm);
    setBanner('Site settings saved.');
  };

  return (
    <div className="space-y-8">
      {banner && (
        <div className="rounded-xl bg-surface-teal border border-brand-teal/30 px-4 py-3 text-sm text-brand-navy">
          {banner}
        </div>
      )}

      {/* 1. Site Settings & Database Seeding */}
      <section className="rounded-2xl bg-white p-4 sm:p-6 border border-brand-navy/15 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-brand-navy">Platform &amp; Policy Settings</h2>
            <p className="text-xs text-brand-navy/75">
              Toggle guest checkout vs wallet-only mode, feature-flag Wallet, and manage customer
              care details.
            </p>
          </div>
          <button
            type="button"
            disabled={isSeedingDatabase}
            onClick={syncSeedDataToDatabase}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-surface-teal text-brand-teal-text border border-brand-teal/30 text-xs font-semibold hover:bg-brand-teal hover:text-white transition-colors cursor-pointer disabled:opacity-50"
          >
            <Database className="h-4 w-4 shrink-0" />
            <span>{isSeedingDatabase ? 'Syncing Database...' : 'Sync Seed Data to Supabase'}</span>
          </button>
        </div>

        {databaseSeedStatus && (
          <p className="text-xs font-semibold text-brand-teal-text bg-surface-teal/60 rounded-xl px-3.5 py-2.5">
            {databaseSeedStatus}
          </p>
        )}

        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <label className="space-y-1">
              <span className="block font-semibold text-brand-navy">Customer-Care Email</span>
              <input
                type="email"
                value={settingsForm.supportEmail}
                onChange={(e) =>
                  setSettingsForm((prev) => ({ ...prev, supportEmail: e.target.value }))
                }
                className="w-full min-h-[40px] rounded-xl border border-brand-navy/20 px-3 py-1.5 text-sm text-brand-navy"
              />
            </label>

            <label className="space-y-1">
              <span className="block font-semibold text-brand-navy">Customer-Care Phone</span>
              <input
                type="text"
                value={settingsForm.supportPhone}
                onChange={(e) =>
                  setSettingsForm((prev) => ({ ...prev, supportPhone: e.target.value }))
                }
                className="w-full min-h-[40px] rounded-xl border border-brand-navy/20 px-3 py-1.5 text-sm text-brand-navy"
              />
            </label>

            <label className="space-y-1">
              <span className="block font-semibold text-brand-navy">Support Hours</span>
              <input
                type="text"
                value={settingsForm.supportHours}
                onChange={(e) =>
                  setSettingsForm((prev) => ({ ...prev, supportHours: e.target.value }))
                }
                className="w-full min-h-[40px] rounded-xl border border-brand-navy/20 px-3 py-1.5 text-sm text-brand-navy"
              />
            </label>

            <label className="space-y-1">
              <span className="block font-semibold text-brand-navy">Guest Payment Mode</span>
              <select
                value={settingsForm.guestPaymentMode}
                onChange={(e) =>
                  setSettingsForm((prev) => ({
                    ...prev,
                    guestPaymentMode: e.target.value as GuestPaymentMode,
                  }))
                }
                className="w-full min-h-[40px] rounded-xl border border-brand-navy/20 bg-white px-3 py-1.5 text-sm text-brand-navy"
              >
                <option value="guest_checkout">Guest Checkout Link (Default)</option>
                <option value="wallet_only">Wallet-Only Payment Mode</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="block font-semibold text-brand-navy">Default Currency</span>
              <input
                type="text"
                value={settingsForm.defaultCurrency}
                onChange={(e) =>
                  setSettingsForm((prev) => ({ ...prev, defaultCurrency: e.target.value }))
                }
                className="w-full min-h-[40px] rounded-xl border border-brand-navy/20 px-3 py-1.5 text-sm text-brand-navy"
              />
            </label>

            <label className="space-y-1">
              <span className="block font-semibold text-brand-navy">Display Timezone</span>
              <input
                type="text"
                value={settingsForm.defaultTimezone}
                onChange={(e) =>
                  setSettingsForm((prev) => ({ ...prev, defaultTimezone: e.target.value }))
                }
                className="w-full min-h-[40px] rounded-xl border border-brand-navy/20 px-3 py-1.5 text-sm text-brand-navy"
              />
            </label>
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-brand-navy cursor-pointer">
            <input
              type="checkbox"
              checked={settingsForm.walletEnabled}
              onChange={(e) =>
                setSettingsForm((prev) => ({ ...prev, walletEnabled: e.target.checked }))
              }
              className="h-4 w-4 accent-brand-teal"
            />
            <span>Enable Decompress Wallet Feature Flag</span>
          </label>

          <label className="inline-flex items-center gap-2 text-sm text-brand-navy cursor-pointer">
            <input
              type="checkbox"
              checked={settingsForm.autoApproveVerifiedReviews}
              onChange={(e) =>
                setSettingsForm((prev) => ({ ...prev, autoApproveVerifiedReviews: e.target.checked }))
              }
              className="h-4 w-4 accent-brand-teal"
            />
            <span>Auto-approve reviews from verified bookings (admins can still remove any review)</span>
          </label>

          <div>
            <button
              type="submit"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-brand-navy text-white text-xs font-semibold hover:bg-brand-navy-light cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save Site Settings</span>
            </button>
          </div>
        </form>
      </section>

      <AdminVenueCmsManager />
    </div>
  );
}
