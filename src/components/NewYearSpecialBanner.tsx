import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useNewYearOfferActive } from '../utils/useNewYearOffer';

const BANNER_WEBP_SRCSET = [
  '/uploads/images/banners/new-year-15off-768.webp 768w',
  '/uploads/images/banners/new-year-15off-1200.webp 1200w',
  '/uploads/images/banners/new-year-15off-1672.webp 1672w',
].join(', ');

const BANNER_SIZES =
  '(max-width: 640px) calc(100vw - 32px), (max-width: 1128px) calc(100vw - 48px), 1080px';

const BANNER_FALLBACK_JPG = '/uploads/images/banners/new-year-15off-1200.jpg';

export const NewYearSpecialBanner: React.FC = () => {
  const { navigateByDestination } = useStore();
  const offerActive = useNewYearOfferActive();

  if (!offerActive) return null;

  const handleShopNow = () => {
    navigateByDestination('all');
  };

  return (
    <section
      aria-label="New Year Special Offer"
      className="w-full bg-hero-cream-gloss border-b border-[#C0A885]/50 py-6 sm:py-8 lg:py-10 px-4 sm:px-6"
    >
      <div className="max-w-6xl mx-auto">
        {/* Compact Luxury Promotional Introduction */}
        <div className="text-center max-w-2xl mx-auto mb-4 sm:mb-5 space-y-1.5">
          <div className="flex items-center justify-center gap-3.5 max-w-xs mx-auto">
            <span
              className="h-px flex-1 bg-[#B08B4F]/65"
              aria-hidden="true"
            />
            <p className="text-[11px] sm:text-xs font-bold tracking-[0.28em] uppercase text-[#5E1928] whitespace-nowrap">
              NEW YEAR SPECIAL
            </p>
            <span
              className="h-px flex-1 bg-[#B08B4F]/65"
              aria-hidden="true"
            />
          </div>

          <h2 className="font-serif text-[21px] sm:text-[27px] lg:text-[31px] font-semibold text-[#1E120B] leading-[1.22] tracking-[0.01em] [text-wrap:balance]">
            Celebrate New Beginnings with Timeless Elegance.
          </h2>
        </div>

        {/* Exact Uploaded 16:9 New Year Promotional Banner — Responsive WebP, Zero Overlays, Zero Cropping */}
        <div className="max-w-5xl xl:max-w-[1080px] mx-auto">
          <div className="relative w-full aspect-[1672/941] rounded-xl sm:rounded-2xl overflow-hidden bg-[#3A050D] border border-[#B08B4F]/45 shadow-[0_14px_38px_rgba(45,18,26,0.16)]">
            <picture className="block w-full h-full">
              <source
                type="image/webp"
                srcSet={BANNER_WEBP_SRCSET}
                sizes={BANNER_SIZES}
              />
              <img
                src={BANNER_FALLBACK_JPG}
                alt="ANJALI JEWELS New Year Special — Flat 15% Off. Celebrate New Beginnings with Timeless Elegance."
                width={1672}
                height={941}
                loading="eager"
                fetchPriority="high"
                decoding="async"
                className="w-full h-full object-contain block"
              />
            </picture>
          </div>

          {/* Subtle SHOP NOW Link Below Banner */}
          <div className="pt-4 sm:pt-5 flex items-center justify-center">
            <button
              type="button"
              onClick={handleShopNow}
              className="group inline-flex items-center gap-2 pb-1 border-b border-[#5E1928]/65 hover:border-[#B08B4F] text-[11px] sm:text-xs font-bold tracking-[0.26em] uppercase text-[#5E1928] hover:text-[#3E0F19] transition-colors duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08B4F] rounded-sm"
            >
              <span>Shop Now</span>
              <ArrowRight
                className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1"
                strokeWidth={2}
              />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
