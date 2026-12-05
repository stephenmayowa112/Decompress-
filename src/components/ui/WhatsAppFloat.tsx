'use client';

import Image from 'next/image';

const WHATSAPP_SUPPORT_NUMBER = '2348151679375'; // 0815 167 9375 (Nigeria +234)

/**
 * Floating WhatsApp support button anchored to bottom-right corner.
 * Links directly to Decompress WhatsApp chat support (+234 815 167 9375).
 */
export function WhatsAppFloat() {
  const whatsappUrl = `https://wa.me/${WHATSAPP_SUPPORT_NUMBER}`;

  return (
    <a
      href={whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      title="Chat with us on WhatsApp"
      className="fixed bottom-5 right-5 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_8px_24px_rgba(37,211,102,0.4)] transition-all duration-300 hover:scale-110 hover:bg-[#20BD5A] hover:shadow-[0_12px_32px_rgba(37,211,102,0.55)] focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-brand-teal focus-visible:ring-offset-2 active:scale-95 sm:bottom-6 sm:right-6 md:h-16 md:w-16 md:bottom-8 md:right-8 animate-in fade-in slide-in-from-bottom-4 duration-500"
    >
      <Image
        src="/assets/images/whatsapp-logo.png"
        alt=""
        width={32}
        height={32}
        referrerPolicy="no-referrer"
        className="h-7 w-7 md:h-8 md:w-8 object-contain"
      />
    </a>
  );
}
