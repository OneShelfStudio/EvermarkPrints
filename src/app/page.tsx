import type { Metadata } from 'next'
import Link from 'next/link'
import { EVERMARK_CATALOG } from '@/lib/catalog'
import LivePrintCustomizer from '@/components/LivePrintCustomizer'
import OccasionCatalogGrid from '@/components/OccasionCatalogGrid'
import { OCCASION_GUIDES } from '@/lib/occasion-guides'
import AdUnit from '@/components/AdUnit'

export const metadata: Metadata = {
  alternates: {
    canonical: 'https://www.evermarkprints.com',
  },
}

export default function EvermarkHomePage() {
  const flagshipStarMap = EVERMARK_CATALOG[0]
  const baseUrl = 'https://www.evermarkprints.com'

  const homePageJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ItemList',
        name: 'Evermark Prints Bespoke Custom Keepsake Collection',
        description:
          'Twelve bespoke physical gift editions crafted in US studios, including framed astronomical star maps, jacquard woven throw blankets, chiseled stone slates, crystal acrylic blocks, and scented soy candles.',
        numberOfItems: EVERMARK_CATALOG.length,
        itemListElement: EVERMARK_CATALOG.map((item, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          url: `${baseUrl}/create/${item.slug}`,
          name: item.title,
          image: `${baseUrl}${item.previewImage}`,
        })),
      },
      {
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: 'How accurate are Evermark Prints custom night sky star maps?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Every Evermark Prints star map is calculated using the NASA and Hipparcos astronomical star catalog for the exact calendar date, time, and GPS latitude and longitude you enter.',
            },
          },
          {
            '@type': 'Question',
            name: 'How fast is US shipping on custom framed prints, blankets, and stone slates?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'All 12 custom physical keepsakes are handcrafted to order in our domestic US studios in 2 to 4 business days, then ship complimentary via tracked USPS, UPS, or FedEx (3 to 5 business days transit) across all 50 US states.',
            },
          },
          {
            '@type': 'Question',
            name: 'What if I notice a typo on my custom keepsake after placing my order?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Every order includes a 2-hour live modification window. Simply visit evermarkprints.com/track within 2 hours of checkout to edit your headline, dedication, date, or coordinates before your piece enters production.',
            },
          },
          {
            '@type': 'Question',
            name: 'Can I bundle a second copy for family or add a matching candle to my order?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Yes. You can add multiple customized gifts to your Order Bag before checkout, add a second identical copy at 25% off for parents or grandparents, or add matching keepsakes onto an existing order from your order confirmation or tracking page.',
            },
          },
        ],
      },
    ],
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(homePageJsonLd) }}
      />
      <div className="max-w-7xl mx-auto px-3.5 sm:px-8 py-4 sm:py-8 md:py-10 space-y-8 sm:space-y-16">
        {/* Warm Heritage Editorial Hero Banner */}
        <section className="rounded-none bg-gradient-to-br from-[#1B3027] via-[#223B30] to-[#261A13] text-[#F7F4ED] border border-[#D8AE64]/40 p-4 sm:p-10 shadow-xl">
          <div className="grid lg:grid-cols-12 gap-5 lg:gap-8 items-center">
            <div className="lg:col-span-8 space-y-2.5 sm:space-y-4">
              <div className="inline-flex flex-wrap items-center gap-1.5 sm:gap-2.5 px-2.5 py-1 sm:px-3 sm:py-1 bg-[#9E472A] text-[#FDFBF7] text-[9px] sm:text-[11px] font-mono-tech uppercase tracking-[0.12em] sm:tracking-[0.18em]">
                <span>HANDCRAFTED IN US STUDIOS</span>
                <span className="hidden sm:inline">·</span>
                <span className="hidden sm:inline">
                  FROM $22 W/ CODE WELCOME15 (15% OFF) · FREE TRACKED US DELIVERY
                </span>
              </div>

              <h1 className="text-2xl sm:text-5xl lg:text-6xl font-editorial font-normal tracking-tight text-[#F7F4ED] leading-[1.1] sm:leading-[1.06]">
                Heirloom Woven Blankets &amp;{' '}
                <span className="italic text-[#E5C178]">
                  Bespoke Family Keepsakes.
                </span>
              </h1>

              <p className="text-xs sm:text-base text-[#E2D9C8] max-w-2xl leading-relaxed">
                <span className="sm:hidden">
                  100% cotton birth flower woven blankets, 3-chapter milestone triptychs, chiseled stone slates &amp; custom gifts from $22 w/ code WELCOME15 (15% off) + free tracked US delivery.
                </span>
                <span className="hidden sm:inline">
                  Start with our #1 Family Birth Flower Woven Blanket, 3-Chapter Wedding &amp; Milestone Canvases, raw chiseled stone slates, and 12 handcrafted keepsakes starting from $22 with auto-applied code WELCOME15 (15% off) and complimentary tracked US holiday delivery.
                </span>
              </p>

              {/* Compact Mobile Trust & Promo Row */}
              <div className="lg:hidden pt-1 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono-tech text-[#E5C178] border-t border-white/15">
                <span>★★★★★ 4.9/5 · Handcrafted in 2–4 Days · Free US Delivery · Code WELCOME15</span>
              </div>
            </div>

            <div className="hidden lg:block lg:col-span-4 bg-[#261A13]/85 border border-[#D8AE64]/35 p-6 space-y-4">
              <p className="text-xs font-mono-tech uppercase tracking-[0.16em] text-[#E5C178]">
                WHY 14,000+ US FAMILIES GIFT EVERMARK
              </p>
              <ul className="space-y-2.5 text-xs text-[#EDE4D4]">
                <li className="flex items-start gap-2">
                  <span className="text-[#E5C178] font-bold">✓</span>
                  <span>Painterly Milky Way, Botanical &amp; Watercolor Art</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[#E5C178] font-bold">✓</span>
                  <span>9 Bespoke Heirloom Mediums (Blankets, Slate, Acrylic, Wood)</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[#E5C178] font-bold">✓</span>
                  <span>Attach Custom Photos (.JPG/.PNG) &amp; Live Voice/Song Audio</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[#E5C178] font-bold">✓</span>
                  <span>Free Tracked US Delivery · Gift-Ready With Zero Price Tags</span>
                </li>
              </ul>
              <div className="pt-2 border-t border-white/15 flex items-center justify-between text-[11px] font-mono-tech text-[#E5C178]">
                <span>★★★★★ 4.9 / 5.0 RATING</span>
                <Link href="/track" className="underline text-white">
                  Track Existing Order →
                </Link>
              </div>
            </div>
          </div>
        </section>

      {/* Interactive Live Studio Customizer Right on the Homepage (With 12-Product Switcher!) */}
      <section id="live-studio" className="space-y-6 scroll-mt-24">
        <LivePrintCustomizer product={flagshipStarMap} compactHeroMode />
      </section>

      {/* Curated Gallery Catalog: Occasion & Recipient Filters + Verified Collector Homes */}
      <OccasionCatalogGrid />

      {/* SEO Internal Link Bar: Dedicated Gift Occasion Guides */}
      <section className="bg-[#F3EFE6] border border-[#CBB89F] p-5 sm:p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-mono-tech uppercase tracking-[0.18em] text-[#9E472A] font-semibold">
            CURATED GIFT GUIDES BY OCCASION
          </span>
          <span className="text-xs text-[#5C4D42]">
            Free tracked US shipping on all physical keepsakes, or $19 instant printable downloads on select wall art.
          </span>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {OCCASION_GUIDES.map((guide) => (
            <Link
              key={guide.slug}
              href={`/gifts/${guide.slug}`}
              className="px-3.5 py-2 bg-[#FDFBF7] hover:bg-[#1B3027] hover:text-[#F7F4ED] border border-[#CBB89F] text-xs font-medium text-[#261A13] transition"
            >
              {guide.title}
            </Link>
          ))}
        </div>
      </section>

      <AdUnit slot="4800798822" />

      {/* Warm Craftsmanship & Guarantee Banner */}
      <section className="bg-[#FDFBF7] border border-[#CBB89F] p-8 sm:p-12 grid md:grid-cols-3 gap-8 shadow-sm">
        <div className="space-y-3 md:border-r md:border-[#D8C9B6] md:pr-6">
          <span className="text-[11px] font-mono-tech uppercase tracking-[0.18em] text-[#9E472A] font-semibold">
            01 · PAINTERLY MUSEUM ARTWORK
          </span>
          <h3 className="text-2xl font-editorial font-semibold text-[#261A13]">
            Hand-Illustrated Depth &amp; Warmth
          </h3>
          <p className="text-xs sm:text-sm text-[#4A3B31] leading-relaxed">
            Every edition pairs museum-grade watercolor, Redouté botanical, and celestial nebula illustrations with your custom typography, coordinates, uploaded portraits, and voice waveforms.
          </p>
        </div>

        <div className="space-y-3 md:border-r md:border-[#D8C9B6] md:pr-6">
          <span className="text-[11px] font-mono-tech uppercase tracking-[0.18em] text-[#1B3027] font-semibold">
            02 · DIVERSE US PHYSICAL MEDIUMS
          </span>
          <h3 className="text-2xl font-editorial font-semibold text-[#261A13]">
            Woven, Chiseled, Cast &amp; Framed
          </h3>
          <p className="text-xs sm:text-sm text-[#4A3B31] leading-relaxed">
            From 100% cotton jacquard-woven fringed blankets and raw chiseled natural stone slate plaques to crystal acrylic desk blocks, 3-panel split triptychs, and scented amber soy candles.
          </p>
        </div>

        <div className="space-y-3">
          <span className="text-[11px] font-mono-tech uppercase tracking-[0.18em] text-[#9E472A] font-semibold">
            03 · 2-HOUR PROOF &amp; LIVE TRACKING
          </span>
          <h3 className="text-2xl font-editorial font-semibold text-[#261A13]">
            Stress-Free Custom Ordering
          </h3>
          <p className="text-xs sm:text-sm text-[#4A3B31] leading-relaxed">
            Spot a typo after ordering? Visit our <Link href="/track" className="underline font-semibold text-[#1B3027]">Live Order Tracker</Link> within 2 hours of checkout to edit your wording instantly, add matching keepsakes onto your existing order, or track your USPS/UPS shipment.
          </p>
        </div>
      </section>

      {/* Studio Frequently Asked Questions (SEO + Buyer Confidence) */}
      <section className="space-y-8 border-t border-[#CBB89F] pt-14">
        <div className="space-y-2 max-w-2xl">
          <p className="text-[11px] font-mono-tech uppercase tracking-[0.2em] text-[#9E472A] font-semibold">
            STUDIO CONCIERGE &amp; BUYER GUIDE
          </p>
          <h2 className="text-3xl sm:text-4xl font-editorial font-semibold text-[#261A13]">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-[#FDFBF7] border border-[#CBB89F] p-6 space-y-2">
            <h3 className="text-lg font-editorial font-semibold text-[#261A13]">
              How accurate are Evermark Prints custom night sky star maps?
            </h3>
            <p className="text-xs sm:text-sm text-[#4A3B31] leading-relaxed">
              Every star map is calculated using the NASA and Hipparcos astronomical star catalog for the exact calendar date, time, and GPS latitude and longitude you enter in our Live Studio Customizer.
            </p>
          </div>

          <div className="bg-[#FDFBF7] border border-[#CBB89F] p-6 space-y-2">
            <h3 className="text-lg font-editorial font-semibold text-[#261A13]">
              How fast is US shipping on framed prints, blankets, and stone slates?
            </h3>
            <p className="text-xs sm:text-sm text-[#4A3B31] leading-relaxed">
              All 12 custom physical keepsakes are handcrafted to order in our domestic US studios in 2 to 4 business days, then ship complimentary via tracked USPS, UPS, or FedEx (3 to 5 business days transit) across all 50 US states.
            </p>
          </div>

          <div className="bg-[#FDFBF7] border border-[#CBB89F] p-6 space-y-2">
            <h3 className="text-lg font-editorial font-semibold text-[#261A13]">
              What if I notice a typo on my keepsake after placing my order?
            </h3>
            <p className="text-xs sm:text-sm text-[#4A3B31] leading-relaxed">
              Every order includes a 2-hour live modification window. Simply visit{' '}
              <Link href="/track" className="underline font-semibold text-[#1B3027]">
                evermarkprints.com/track
              </Link>{' '}
              within 2 hours of checkout to edit your headline, dedication, date, or coordinates before your piece enters production.
            </p>
          </div>

          <div className="bg-[#FDFBF7] border border-[#CBB89F] p-6 space-y-2">
            <h3 className="text-lg font-editorial font-semibold text-[#261A13]">
              Can I bundle a second copy for family or add a matching candle to my order?
            </h3>
            <p className="text-xs sm:text-sm text-[#4A3B31] leading-relaxed">
              Yes. You can add multiple customized gifts to your Order Bag before checkout, add a second identical copy at 25% off for parents or grandparents, or add matching keepsakes onto an existing order from your order confirmation or tracking page.
            </p>
          </div>
        </div>
      </section>

      <AdUnit slot="6291847510" fallbackVariant="candle" />
      </div>
    </>
  )
}
