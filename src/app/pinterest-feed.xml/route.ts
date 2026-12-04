import { NextResponse } from 'next/server'
import { EVERMARK_CATALOG } from '@/lib/catalog'

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/**
 * Pinterest Catalog RSS Feed (/pinterest-feed.xml)
 * Uses vertical 2:3 /pins/*.webp artwork as primary g:image_link for maximum Pinterest feed CTR,
 * and includes both physical keepsakes and $19 Instant Digital Print editions.
 */
export async function GET() {
  const baseUrl = 'https://www.evermarkprints.com'

  const physicalItems = EVERMARK_CATALOG.map((product) => {
    const primaryVariant =
      product.variants.find((v) => v.badge === 'Most Popular') || product.variants[0]
    const pinImage = `${baseUrl}/pins/${product.slug}-pin.webp?v=2`
    const additionalImages = product.mockupGallery
      .slice(0, 3)
      .map((img) => `<g:additional_image_link>${baseUrl}${img}?v=2</g:additional_image_link>`)
      .join('\n      ')

    const title = escapeXml(`${product.title} | Personalized Custom Gift`).slice(0, 150)
    const description = escapeXml(
      `${product.subtitle}. Customize live online with your names, dates, and coordinates. Handcrafted in US studios with free tracked US shipping.`
    )

    return `
    <item>
      <g:id>${escapeXml(product.sku)}-PIN</g:id>
      <g:item_group_id>${escapeXml(product.sku)}</g:item_group_id>
      <g:title>${title}</g:title>
      <g:description>${description}</g:description>
      <g:link>${baseUrl}/create/${product.slug}?utm_source=pinterest&amp;utm_medium=catalog</g:link>
      <g:image_link>${pinImage}</g:image_link>
      ${additionalImages}
      <g:condition>new</g:condition>
      <g:availability>in_stock</g:availability>
      <g:price>${primaryVariant.priceUsd}.00 USD</g:price>
      <g:brand>Evermark Prints</g:brand>
      <g:google_product_category>${escapeXml(product.googleProductCategory)}</g:google_product_category>
      <g:product_type>${escapeXml(product.productType)}</g:product_type>
    </item>`
  })

  const digitalItems = EVERMARK_CATALOG.filter((p) => p.supportsDigitalDownload).map((product) => {
    const pinImage = `${baseUrl}/pins/${product.slug}-pin.webp?v=2`
    const title = escapeXml(
      `${product.shortTitle} — Instant Digital Print Download (300 DPI Printable)`
    ).slice(0, 150)
    const description = escapeXml(
      `Customize your ${product.shortTitle} live online and download the watermark-free 300 DPI print file immediately after checkout. Print at home or any local print shop.`
    )

    return `
    <item>
      <g:id>${escapeXml(product.sku)}-DIGITAL</g:id>
      <g:item_group_id>${escapeXml(product.sku)}-DIG</g:item_group_id>
      <g:title>${title}</g:title>
      <g:description>${description}</g:description>
      <g:link>${baseUrl}/create/${product.slug}?utm_source=pinterest&amp;utm_medium=catalog_digital</g:link>
      <g:image_link>${pinImage}</g:image_link>
      <g:condition>new</g:condition>
      <g:availability>in_stock</g:availability>
      <g:price>19.00 USD</g:price>
      <g:brand>Evermark Prints</g:brand>
      <g:google_product_category>500044</g:google_product_category>
      <g:product_type>Home &amp; Garden &gt; Decor &gt; Artwork &gt; Printable Digital Downloads</g:product_type>
    </item>`
  })

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0">
  <channel>
    <title>Evermark Prints | Pinterest Catalog Feed</title>
    <link>${baseUrl}</link>
    <description>Custom Star Maps, Voice Waveforms, Woven Blankets, Stone Slates &amp; $19 Instant Digital Prints.</description>
    ${[...physicalItems, ...digitalItems].join('\n')}
  </channel>
</rss>`

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=3600',
    },
  })
}
