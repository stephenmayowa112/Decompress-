/**
 * Tiny pre-computed 16x12 WebP blur placeholders for local venue images plus a
 * lightweight brand-tinted SVG blur fallback for any external/uploaded photos.
 */
const VENUE_BLUR_DATA_URLS: Record<string, string> = {
  '/assets/images/venues/beach-resort.jpg':
    'data:image/webp;base64,UklGRmwAAABXRUJQVlA4IGAAAAAQAgCdASoQAAwAAwBSJZgCdAYu5bSFbpIQAMyeDEWYEZKUOoYyyjD7lSEXVbvtmHiqFwZngkR7pjaSLHGR5u7VT97ZzCQYk488k8R1bkJnTXVEHUp2pcq2a61VZG9QAAA=',
  '/assets/images/venues/bowling-lounge.jpg':
    'data:image/webp;base64,UklGRngAAABXRUJQVlA4IGwAAABQAgCdASoQAAwAAwBSJbACdAEQUEoaIEgTvgAA/veeJbFy8pkx8MjrqWN8Rhsbs9BMWsnkOK65L9Aa5yoHL4nEQcx7U42QnLgUNfA3ItdMSvolxFkeG05eX2t4flfvZ4+iZhexLn0Y9hs4AAA=',
  '/assets/images/venues/fine-dining.jpg':
    'data:image/webp;base64,UklGRnAAAABXRUJQVlA4IGQAAAAQAgCdASoQAAwAAwBSJagCdAYv1gei09agAP71nmYyx6PQ8HwTxjA9DyoKznLc7lvOoZuQPCVC69gn9Mkyj/pXuxgjBsmhEeoaz2DzfUq/a6G03kYiW2w5Po2ww2bFHvMtDWAA',
  '/assets/images/venues/glasshouse-pavilion.jpg':
    'data:image/webp;base64,UklGRmoAAABXRUJQVlA4IF4AAADwAQCdASoQAAwAAwBSJbACdH8AEwb7/gAA/bD9M3gTexclO3aZYMI8F3lHO91e89KK+uPfSC3hLzNGs3A+5GAqQqnXOPaGcG3qSdKwJZvbs9BXWpHVLg0gM880gAAA',
  '/assets/images/venues/rooftop-lounge.jpg':
    'data:image/webp;base64,UklGRnIAAABXRUJQVlA4IGYAAAAwAgCdASoQAAwAAwBSJZACdAEQ1/Ho1HbsYAD2piKAtFvQsttce4ypB3pCRM87tZkMOwwzUHyJ9lASIXupyQoq/8/81m+cPiO+U4hSOCqlGK7T04FJFzE8Rs5s0VCK5VJ4Q8XASAA=',
  '/assets/images/venues/salsa-courtyard.jpg':
    'data:image/webp;base64,UklGRoAAAABXRUJQVlA4IHQAAABQAgCdASoQAAwAAwBSJaACdAYuvwn6mCX8U8AA/upaN//t76b6we2SJ6Ea3ccbx338AHCyVe0UheggTurbsPC0UsKqIWM3yHkYYW/wIeW5UvdHtsg8AAjVpE9pfzHPN2hl5QRfOfxs4C367v6duiC3ZyfAAA==',
  '/assets/images/venues/spa-retreat.jpg':
    'data:image/webp;base64,UklGRnQAAABXRUJQVlA4IGgAAAAwAgCdASoQAAwAAwBSJZgCdAEUiq6tLBm/AAD+3PpCulboiE7Ex3H6JgGcY/FpHQpY4frGo+RT+cieq+7+cs9vh5VBDucBAn0DMnhj4zr/qive8yjd2NvC69uwIkpjnek5s0Asoi6wAA==',
};

const DEFAULT_BLUR_DATA_URL =
  'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxNiIgaGVpZ2h0PSIxMiI+PHJlY3Qgd2lkdGg9IjE2IiBoZWlnaHQ9IjEyIiBmaWxsPSIjMTIzQjYwIi8+PC9zdmc+';

export function getBlurDataUrl(src?: string | null): string {
  if (!src) return DEFAULT_BLUR_DATA_URL;
  return VENUE_BLUR_DATA_URLS[src] || DEFAULT_BLUR_DATA_URL;
}
