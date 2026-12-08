'use client';

import React, { useState } from 'react';
import { ImagePlus, MapPin, Pencil, Plus, Save, X } from 'lucide-react';
import { useDecompress } from '@/src/context/DecompressContext';
import type { BudgetBasis, BookingType, Location, Venue, VenueSetting } from '@/src/types/domain';
import { formatBudgetRange } from '@/src/lib/format';

const fieldClass =
  'w-full min-h-[40px] rounded-xl border border-brand-navy/20 bg-white px-3 py-2 text-sm text-brand-navy';
const labelClass = 'block space-y-1 text-xs font-semibold text-brand-navy';

function blankVenue(currency: string): Venue {
  return {
    id: 'new',
    name: '',
    slug: '',
    description: '',
    address: '',
    locationId: '',
    city: '',
    area: '',
    neighbourhood: '',
    setting: 'indoor',
    capacity: 1,
    openingHours: '',
    budgetMinMinor: 0,
    budgetMaxMinor: 0,
    currency,
    budgetBasis: 'total',
    categorySlugs: [],
    experienceTags: [],
    facilitySlugs: [],
    occasions: [],
    bookingTypes: ['table'],
    heroImageUrl: '',
    galleryImages: [],
    ratingAverage: 0,
    reviewCount: 0,
    isFeatured: false,
    isPublished: false,
  };
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function csvToList(value: string): string[] {
  return value.split(',').map((item) => item.trim()).filter(Boolean);
}

function isVenueSetting(value: string): value is VenueSetting {
  return ['indoor', 'outdoor', 'rooftop', 'beachfront'].includes(value);
}

function isBudgetBasis(value: string): value is BudgetBasis {
  return ['per_person', 'per_table', 'total'].includes(value);
}

function locationLabel(location: Location): string {
  return `${location.neighbourhood} · ${location.area}, ${location.city}`;
}

function isPersistedLocation(location: Location): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    location.id
  );
}

export function AdminVenueCmsManager() {
  const {
    venues,
    locations,
    siteSettings,
    adminSaveVenue,
    adminSaveLocation,
    adminUploadVenueImage,
  } = useDecompress();

  const [venueDraft, setVenueDraft] = useState<Venue>(() => blankVenue(siteSettings.defaultCurrency));
  const [venueFormOpen, setVenueFormOpen] = useState(false);
  const [editingVenue, setEditingVenue] = useState(false);
  const [heroFile, setHeroFile] = useState<File | null>(null);
  const [galleryFiles, setGalleryFiles] = useState<File[]>([]);
  const [savingVenue, setSavingVenue] = useState(false);
  const [locationDraft, setLocationDraft] = useState<Location>({
    id: '',
    city: '',
    area: '',
    neighbourhood: '',
  });
  const [savingLocation, setSavingLocation] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const savedLocations = locations.filter(isPersistedLocation);

  const updateVenue = (patch: Partial<Venue>) =>
    setVenueDraft((current) => ({ ...current, ...patch }));

  const startNewVenue = () => {
    const firstSavedLocation = savedLocations[0];
    setVenueDraft({
      ...blankVenue(siteSettings.defaultCurrency),
      ...(firstSavedLocation
        ? {
            locationId: firstSavedLocation.id,
            city: firstSavedLocation.city,
            area: firstSavedLocation.area,
            neighbourhood: firstSavedLocation.neighbourhood,
          }
        : {}),
    });
    setEditingVenue(false);
    setHeroFile(null);
    setGalleryFiles([]);
    setVenueFormOpen(true);
    setStatus(null);
  };

  const startEditVenue = (venue: Venue) => {
    const matchedLocation =
      savedLocations.find((location) => location.id === venue.locationId) ||
      savedLocations.find(
        (location) =>
          location.city === venue.city &&
          location.area === venue.area &&
          location.neighbourhood === venue.neighbourhood
      );
    setVenueDraft({
      ...venue,
      locationId: matchedLocation?.id || '',
    });
    setEditingVenue(true);
    setHeroFile(null);
    setGalleryFiles([]);
    setVenueFormOpen(true);
    setStatus(null);
  };

  const handleSaveVenue = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus(null);
    const selectedLocation = savedLocations.find((location) => location.id === venueDraft.locationId);
    if (!selectedLocation) {
      setStatus({ type: 'error', text: 'Create or select a saved location before saving this venue.' });
      return;
    }

    setSavingVenue(true);
    try {
      const heroImageUrl = heroFile
        ? await adminUploadVenueImage(heroFile)
        : venueDraft.heroImageUrl.trim();
      const uploadedGallery = await Promise.all(galleryFiles.map(adminUploadVenueImage));
      const savedVenue: Venue = {
        ...venueDraft,
        name: venueDraft.name.trim(),
        slug: slugify(venueDraft.slug),
        description: venueDraft.description.trim(),
        address: venueDraft.address.trim(),
        locationId: selectedLocation.id,
        city: selectedLocation.city,
        area: selectedLocation.area,
        neighbourhood: selectedLocation.neighbourhood,
        openingHours: venueDraft.openingHours.trim(),
        heroImageUrl,
        galleryImages: [...venueDraft.galleryImages, ...uploadedGallery],
        confirmedOfferText: venueDraft.confirmedOfferText?.trim() || undefined,
      };

      if (savedVenue.isPublished && !savedVenue.heroImageUrl) {
        throw new Error('Add a hero image before publishing this venue.');
      }

      await adminSaveVenue(savedVenue);
      setVenueFormOpen(false);
      setHeroFile(null);
      setGalleryFiles([]);
      setStatus({
        type: 'success',
        text: `${savedVenue.name} ${editingVenue ? 'updated' : 'created'} in Supabase.`,
      });
    } catch (error) {
      setStatus({
        type: 'error',
        text: error instanceof Error ? error.message : 'Unable to save venue.',
      });
    } finally {
      setSavingVenue(false);
    }
  };

  const handleSaveLocation = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus(null);
    setSavingLocation(true);
    try {
      await adminSaveLocation({
        ...locationDraft,
        city: locationDraft.city.trim(),
        area: locationDraft.area.trim(),
        neighbourhood: locationDraft.neighbourhood.trim(),
      });
      setLocationDraft({ id: '', city: '', area: '', neighbourhood: '' });
      setStatus({ type: 'success', text: 'Location saved in Supabase.' });
    } catch (error) {
      setStatus({
        type: 'error',
        text: error instanceof Error ? error.message : 'Unable to save location.',
      });
    } finally {
      setSavingLocation(false);
    }
  };

  const handleHeroFile = (file: File | undefined) => {
    if (file) setHeroFile(file);
  };

  return (
    <div className="space-y-6">
      {status && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm ${
            status.type === 'success'
              ? 'bg-surface-teal border-brand-teal/30 text-brand-navy'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {status.text}
        </div>
      )}

      <section className="rounded-2xl bg-white p-4 sm:p-6 border border-brand-navy/15 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-brand-navy">Venues ({venues.length})</h2>
            <p className="text-xs text-brand-navy/75">
              Create and edit venue content, upload images, and control publication.
            </p>
          </div>
          <button
            type="button"
            onClick={startNewVenue}
            className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-xl bg-brand-navy text-white text-xs font-semibold"
          >
            <Plus className="h-4 w-4" />
            Add venue
          </button>
        </div>

        {venueFormOpen && (
          <form onSubmit={handleSaveVenue} className="rounded-xl border border-brand-teal/30 bg-surface-teal/30 p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-bold text-brand-navy">
                {editingVenue ? `Edit ${venueDraft.name}` : 'Create venue'}
              </h3>
              <button
                type="button"
                aria-label="Close venue editor"
                onClick={() => setVenueFormOpen(false)}
                className="p-2 rounded-lg text-brand-navy hover:bg-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className={labelClass}>
                Venue name
                <input
                  required
                  maxLength={160}
                  className={fieldClass}
                  value={venueDraft.name}
                  onChange={(event) => {
                    const name = event.target.value;
                    updateVenue({ name, ...(!editingVenue ? { slug: slugify(name) } : {}) });
                  }}
                />
              </label>
              <label className={labelClass}>
                URL slug
                <input
                  required
                  maxLength={160}
                  pattern="[a-z0-9]+(-[a-z0-9]+)*"
                  title="Use lowercase letters, numbers, and hyphens."
                  className={fieldClass}
                  value={venueDraft.slug}
                  onChange={(event) => updateVenue({ slug: event.target.value })}
                />
              </label>
              <label className={labelClass}>
                Address
                <input
                  required
                  maxLength={300}
                  className={fieldClass}
                  value={venueDraft.address}
                  onChange={(event) => updateVenue({ address: event.target.value })}
                />
              </label>
              <label className={labelClass}>
                Location
                <select
                  required
                  className={fieldClass}
                  value={venueDraft.locationId}
                  onChange={(event) => {
                    const location = locations.find((item) => item.id === event.target.value);
                    if (location) {
                      updateVenue({
                        locationId: location.id,
                        city: location.city,
                        area: location.area,
                        neighbourhood: location.neighbourhood,
                      });
                    }
                  }}
                >
                  <option value="" disabled>
                    Select a saved location
                  </option>
                  {savedLocations.map((location) => (
                    <option key={location.id} value={location.id}>
                      {locationLabel(location)}
                    </option>
                  ))}
                </select>
                {savedLocations.length === 0 && (
                  <span className="font-normal text-amber-800">
                    Add a location below before saving a venue.
                  </span>
                )}
              </label>
              <label className={`${labelClass} md:col-span-2`}>
                Description
                <textarea
                  required
                  className={`${fieldClass} min-h-[110px]`}
                  value={venueDraft.description}
                  onChange={(event) => updateVenue({ description: event.target.value })}
                />
              </label>
              <label className={labelClass}>
                Venue setting
                <select
                  className={fieldClass}
                  value={venueDraft.setting}
                  onChange={(event) => {
                    if (isVenueSetting(event.target.value)) updateVenue({ setting: event.target.value });
                  }}
                >
                  <option value="indoor">Indoor</option>
                  <option value="outdoor">Outdoor</option>
                  <option value="rooftop">Rooftop</option>
                  <option value="beachfront">Beachfront</option>
                </select>
              </label>
              <label className={labelClass}>
                Capacity
                <input
                  required
                  type="number"
                  min={1}
                  step={1}
                  className={fieldClass}
                  value={venueDraft.capacity}
                  onChange={(event) => updateVenue({ capacity: Number(event.target.value) })}
                />
              </label>
              <label className={labelClass}>
                Opening hours
                <input
                  maxLength={300}
                  className={fieldClass}
                  value={venueDraft.openingHours}
                  onChange={(event) => updateVenue({ openingHours: event.target.value })}
                />
              </label>
              <label className={labelClass}>
                Currency
                <input
                  required
                  maxLength={10}
                  className={fieldClass}
                  value={venueDraft.currency}
                  onChange={(event) => updateVenue({ currency: event.target.value.toUpperCase() })}
                />
              </label>
              <label className={labelClass}>
                Budget range basis
                <select
                  className={fieldClass}
                  value={venueDraft.budgetBasis}
                  onChange={(event) => {
                    if (isBudgetBasis(event.target.value)) updateVenue({ budgetBasis: event.target.value });
                  }}
                >
                  <option value="total">Total</option>
                  <option value="per_person">Per person</option>
                  <option value="per_table">Per table</option>
                </select>
              </label>
              <label className={labelClass}>
                Budget minimum ({venueDraft.currency}, major units)
                <input
                  required
                  type="number"
                  min={0}
                  step="0.01"
                  className={fieldClass}
                  value={(venueDraft.budgetMinMinor / 100).toFixed(2)}
                  onChange={(event) =>
                    updateVenue({ budgetMinMinor: Math.round(Number(event.target.value) * 100) })
                  }
                />
              </label>
              <label className={labelClass}>
                Budget maximum ({venueDraft.currency}, major units)
                <input
                  required
                  type="number"
                  min={0}
                  step="0.01"
                  className={fieldClass}
                  value={(venueDraft.budgetMaxMinor / 100).toFixed(2)}
                  onChange={(event) =>
                    updateVenue({ budgetMaxMinor: Math.round(Number(event.target.value) * 100) })
                  }
                />
              </label>
              {(
                [
                  ['categorySlugs', 'Category slugs'],
                  ['experienceTags', 'Experience tag slugs'],
                  ['facilitySlugs', 'Facility slugs'],
                  ['occasions', 'Occasions'],
                ] as const
              ).map(([key, title]) => (
                <label key={key} className={labelClass}>
                  {title} (comma-separated)
                  <input
                    className={fieldClass}
                    value={venueDraft[key].join(', ')}
                    onChange={(event) => updateVenue({ [key]: csvToList(event.target.value) })}
                  />
                </label>
              ))}
              <fieldset className="md:col-span-2 space-y-2">
                <legend className="text-xs font-semibold text-brand-navy">Booking types</legend>
                <div className="flex flex-wrap gap-4 text-sm text-brand-navy">
                  {(
                    [
                      ['table', 'Table'],
                      ['group', 'Group'],
                      ['private_hire', 'Private hire'],
                    ] as Array<[BookingType, string]>
                  ).map(([value, label]) => (
                    <label key={value} className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={venueDraft.bookingTypes.includes(value)}
                        onChange={(event) =>
                          updateVenue({
                            bookingTypes: event.target.checked
                              ? [...venueDraft.bookingTypes, value]
                              : venueDraft.bookingTypes.filter((item) => item !== value),
                          })
                        }
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className={`${labelClass} md:col-span-2`}>
                Confirmed offer
                <input
                  maxLength={400}
                  className={fieldClass}
                  value={venueDraft.confirmedOfferText || ''}
                  onChange={(event) => updateVenue({ confirmedOfferText: event.target.value })}
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className={labelClass}>
                Hero image URL
                <input
                  type="url"
                  maxLength={4000}
                  className={fieldClass}
                  placeholder="https://..."
                  value={venueDraft.heroImageUrl}
                  onChange={(event) => updateVenue({ heroImageUrl: event.target.value })}
                />
              </label>
              <label className={labelClass}>
                Upload hero image (JPG, PNG, WebP, AVIF; max 8 MB)
                <span className="flex items-center gap-2">
                  <ImagePlus className="h-4 w-4 shrink-0" />
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    className="w-full text-xs"
                    onChange={(event) => handleHeroFile(event.target.files?.[0])}
                  />
                </span>
                {heroFile && <span className="font-normal">{heroFile.name}</span>}
              </label>
              <label className={`${labelClass} md:col-span-2`}>
                Upload gallery images (you can select multiple)
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  multiple
                  className="w-full text-xs"
                  onChange={(event) =>
                    setGalleryFiles((current) => [
                      ...current,
                      ...Array.from(event.target.files || []),
                    ])
                  }
                />
              </label>
            </div>

            {(venueDraft.galleryImages.length > 0 || galleryFiles.length > 0) && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-brand-navy">Gallery images</p>
                {venueDraft.galleryImages.map((url, index) => (
                  <div key={`${url}-${index}`} className="flex items-center justify-between gap-2 text-xs">
                    <a href={url} target="_blank" rel="noreferrer" className="truncate text-brand-teal-text underline">
                      {url}
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        updateVenue({
                          galleryImages: venueDraft.galleryImages.filter((_, i) => i !== index),
                        })
                      }
                      className="shrink-0 rounded px-2 py-1 text-red-700"
                    >
                      Remove
                    </button>
                  </div>
                ))}
                {galleryFiles.map((file, index) => (
                  <div key={`${file.name}-${index}`} className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate">{file.name} (will upload on save)</span>
                    <button
                      type="button"
                      onClick={() => setGalleryFiles((current) => current.filter((_, i) => i !== index))}
                      className="shrink-0 rounded px-2 py-1 text-red-700"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-4 text-sm text-brand-navy">
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={venueDraft.isFeatured}
                  onChange={(event) => updateVenue({ isFeatured: event.target.checked })}
                />
                Featured venue
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={venueDraft.isPublished}
                  onChange={(event) => updateVenue({ isPublished: event.target.checked })}
                />
                Published
              </label>
            </div>

            <button
              type="submit"
              disabled={savingVenue || savedLocations.length === 0 || venueDraft.bookingTypes.length === 0}
              className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-xl bg-brand-teal text-white text-sm font-semibold disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {savingVenue ? 'Saving venue...' : editingVenue ? 'Save venue changes' : 'Create venue'}
            </button>
          </form>
        )}

        {venues.length === 0 ? (
          <p className="text-sm text-brand-navy/70">No venues loaded yet. You can create one above.</p>
        ) : (
          <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
            {venues.map((venue) => (
              <div
                key={venue.id}
                className="rounded-xl bg-surface p-4 border border-brand-navy/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-brand-navy">{venue.name}</p>
                  <p className="text-xs text-brand-navy/70">
                    {venue.neighbourhood}, {venue.city} ·{' '}
                    {formatBudgetRange(
                      venue.budgetMinMinor,
                      venue.budgetMaxMinor,
                      venue.currency,
                      venue.budgetBasis
                    )}
                  </p>
                  <p className="text-xs font-semibold text-brand-teal-text">
                    {venue.isPublished ? 'Published' : 'Draft'}{venue.isFeatured ? ' · Featured' : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => startEditVenue(venue)}
                  className="inline-flex items-center justify-center gap-2 min-h-[38px] px-3 rounded-lg border border-brand-navy/20 bg-white text-xs font-semibold text-brand-navy"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit venue
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl bg-white p-4 sm:p-6 border border-brand-navy/15 space-y-4">
        <div className="flex items-center gap-2">
          <MapPin className="h-5 w-5 text-brand-teal" />
          <div>
            <h2 className="text-lg font-bold text-brand-navy">Locations ({locations.length})</h2>
            <p className="text-xs text-brand-navy/75">
              Add or edit locations used by venue listings. Existing venues stay linked when a location changes.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveLocation} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <label className={labelClass}>
            City
            <input
              required
              maxLength={80}
              className={fieldClass}
              value={locationDraft.city}
              onChange={(event) => setLocationDraft((current) => ({ ...current, city: event.target.value }))}
            />
          </label>
          <label className={labelClass}>
            Area
            <input
              required
              maxLength={80}
              className={fieldClass}
              value={locationDraft.area}
              onChange={(event) => setLocationDraft((current) => ({ ...current, area: event.target.value }))}
            />
          </label>
          <label className={labelClass}>
            Neighbourhood
            <input
              required
              maxLength={100}
              className={fieldClass}
              value={locationDraft.neighbourhood}
              onChange={(event) =>
                setLocationDraft((current) => ({ ...current, neighbourhood: event.target.value }))
              }
            />
          </label>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={savingLocation}
              className="inline-flex flex-1 items-center justify-center gap-2 min-h-[40px] px-3 rounded-xl bg-brand-navy text-white text-xs font-semibold disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {savingLocation ? 'Saving...' : locationDraft.id ? 'Save location' : 'Add location'}
            </button>
            {locationDraft.id && (
              <button
                type="button"
                onClick={() => setLocationDraft({ id: '', city: '', area: '', neighbourhood: '' })}
                className="min-h-[40px] px-3 rounded-xl border border-brand-navy/20 text-xs font-semibold"
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        {locations.length > 0 && (
          <div className="divide-y divide-brand-navy/10">
            {locations.map((location) => (
              <div key={location.id} className="flex items-center justify-between gap-3 py-3">
                <p className="text-sm text-brand-navy">{locationLabel(location)}</p>
                <button
                  type="button"
                  onClick={() => {
                    setLocationDraft(location);
                    setStatus(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-brand-navy/20 bg-white px-3 py-2 text-xs font-semibold text-brand-navy"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
