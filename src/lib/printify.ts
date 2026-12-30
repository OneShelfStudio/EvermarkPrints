import Stripe from 'stripe'
import { stripe } from '@/lib/stripe'
import {
  getEvermarkProductBySlug,
  EVERMARK_CATALOG,
  resolvePrintifyVariantId,
} from '@/lib/catalog'
import { sendOrderAlertEmail } from '@/lib/email'
import { formatEvermarkOrderNumber } from '@/lib/orderNumber'
import { resolveSanityProjectId } from '@/lib/sanity'

const PRINTIFY_BASE_URL = 'https://api.printify.com/v1'

export interface PrintifyAddress {
  first_name: string
  last_name: string
  email: string
  phone?: string
  country: string
  region: string
  address1: string
  address2?: string
  city: string
  zip: string
}

export async function getPrintifyShopStatus() {
  const token = process.env.PRINTIFY_API_TOKEN
  const shopId = process.env.PRINTIFY_SHOP_ID || '29416532'

  if (!token) {
    return { configured: false, shopId }
  }

  const res = await fetch(`${PRINTIFY_BASE_URL}/shops.json`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    cache: 'no-store',
  })

  if (!res.ok) {
    throw new Error(`Printify API returned ${res.status}`)
  }

  const shops = await res.json()
  return {
    configured: true,
    shopId,
    shops,
  }
}

/**
 * Records a completed Stripe Checkout commission to Sanity CMS and dispatches
 * the Printify US fulfillment order for Shop ID 29416532.
 */
function normalizeCountryCode(country?: string | null): string {
  if (!country) return 'US'
  const c = country.trim().toUpperCase()
  if (c === 'UNITED STATES' || c === 'USA' || c === 'UNITED STATES OF AMERICA') return 'US'
  if (c.length === 2) return c
  return 'US'
}

export async function processCompletedEvermarkOrder(
  session: Stripe.Checkout.Session,
  options?: { forcePrintifySubmit?: boolean }
) {
  const meta = session.metadata || {}
  const isCustomizeLater = meta.customizeLater === 'yes'
  const isDigitalDownload = meta.isDigitalDownload === 'yes'
  const shopId = process.env.PRINTIFY_SHOP_ID || '29416532'
  const printifyToken = process.env.PRINTIFY_API_TOKEN
  const sanityProjectId = resolveSanityProjectId()
  const sanityDataset = process.env.NEXT_PUBLIC_SANITY_DATASET || 'production'
  const sanityToken = process.env.SANITY_API_TOKEN

  const product =
    getEvermarkProductBySlug(meta.productSlug || 'custom-star-map') || EVERMARK_CATALOG[0]
  const matchedVariant =
    product.variants.find((v) => v.id === meta.formatId) || product.variants[0]
  const variantIdNum =
    Number(meta.printifyVariantId) ||
    resolvePrintifyVariantId(matchedVariant, meta.frameFinishId)

  const docId = `evermark_order_${session.id.replace(/[^a-zA-Z0-9_-]/g, '')}`
  const orderNumber = formatEvermarkOrderNumber(session.id)
  let existingPrintifyOrderId: string | null = null
  if (sanityProjectId) {
    try {
      const q = encodeURIComponent(`*[_id == "${docId}"][0]{printifyOrderId}`)
      const headers: Record<string, string> = {}
      if (sanityToken) headers.Authorization = `Bearer ${sanityToken}`
      const checkRes = await fetch(
        `https://${sanityProjectId}.api.sanity.io/v2024-01-01/data/query/${sanityDataset}?query=${q}`,
        { headers, cache: 'no-store' }
      )
      if (checkRes.ok) {
        const checkData = await checkRes.json()
        existingPrintifyOrderId = checkData?.result?.printifyOrderId || null
      }
    } catch {
      // Non-blocking
    }
  }

  if (typeof session.payment_intent === 'string' && session.customer_details?.email) {
    try {
      await stripe.paymentIntents.update(session.payment_intent, {
        receipt_email: session.customer_details.email,
        description: `${product.title} — Personalize or Edit Proof: https://www.evermarkprints.com/track?q=${session.id}&edit=1`,
      })
    } catch {
      // Non-blocking
    }
  }

  const defaultRenderUrl = `https://www.evermarkprints.com/api/render-master?slug=${encodeURIComponent(
    product.slug
  )}&colorway=${encodeURIComponent(
    meta.colorwayId || product.defaultColorway
  )}&headline=${encodeURIComponent(meta.headline || '')}&subline=${encodeURIComponent(
    meta.subline || ''
  )}&location=${encodeURIComponent(meta.locationText || '')}&date=${encodeURIComponent(
    meta.dateText || ''
  )}&coords=${encodeURIComponent(meta.coordsText || '')}${
    meta.customPeaks ? `&peaks=${encodeURIComponent(meta.customPeaks)}` : ''
  }${meta.customAudioUrl ? `&audio=${encodeURIComponent(meta.customAudioUrl)}` : ''}${
    meta.customPhotoUrl ? `&photo=${encodeURIComponent(meta.customPhotoUrl)}` : ''
  }`

  const masterRenderUrl =
    meta.customMasterUrl && meta.customMasterUrl.startsWith('http')
      ? meta.customMasterUrl
      : defaultRenderUrl

  let printifyOrderId: string | null = existingPrintifyOrderId
  let printifyCostUsd: number | null = isDigitalDownload ? 0 : null

  // 1. Submit fulfillment order to Printify Shop 29416532 when API token and shipping address exist
  // NOTE: Stripe Checkout API v2025+ stores recipient shipping address under
  // session.collected_information.shipping_details (and PaymentIntent.shipping),
  // NOT session.shipping_details. Never fall back to billing address before checking both!
  const collectedShipping = (
    session as unknown as {
      collected_information?: { shipping_details?: { address?: Stripe.Address | null; name?: string | null } }
    }
  ).collected_information?.shipping_details

  let resolvedAddress = collectedShipping?.address || session.shipping_details?.address || null
  let resolvedName = collectedShipping?.name || session.shipping_details?.name || null

  // Always check PaymentIntent.shipping when CheckoutSession shipping_details are absent
  if ((!resolvedAddress?.line1 || !resolvedAddress?.city) && typeof session.payment_intent === 'string') {
    try {
      const pi = await stripe.paymentIntents.retrieve(session.payment_intent)
      if (pi.shipping?.address?.line1) {
        resolvedAddress = pi.shipping.address as Stripe.Address
        resolvedName = pi.shipping.name || resolvedName
      }
    } catch {
      // Non-blocking
    }
  }

  // Only fall back to billing address as a last resort if no shipping address exists anywhere
  if (!resolvedAddress?.line1 || !resolvedAddress?.city) {
    resolvedAddress = session.customer_details?.address || null
    resolvedName = resolvedName || session.customer_details?.name || null
  }

  const addr = resolvedAddress
  // Hold ALL physical orders for owner visual verification before submitting to Printify.
  // Only submit when explicitly released via forcePrintifySubmit: true.
  const shouldSubmitToPrintify =
    !isDigitalDownload &&
    !existingPrintifyOrderId &&
    Boolean(options?.forcePrintifySubmit)
  if (shouldSubmitToPrintify && printifyToken && addr?.line1 && addr?.city && addr?.postal_code) {
    try {
      const fullName = (resolvedName || 'Evermark Collector').trim()
      const parts = fullName.split(/\s+/)
      const firstName = parts[0] || 'Evermark'
      const lastName = parts.slice(1).join(' ') || 'Collector'

      const hasRasterCustomMaster =
        Boolean(meta.customMasterUrl && meta.customMasterUrl.startsWith('http')) &&
        !meta.customMasterUrl.includes('/api/render-master')

      const buildPrintAreaObject = (bpId: number, imgUrl: string) =>
        bpId === 961
          ? {
              panel_one: imgUrl,
              panel_two: imgUrl,
              panel_three: imgUrl,
            }
          : {
              front: imgUrl,
            }

      let lineItemsPayload: Record<string, unknown>[] = hasRasterCustomMaster
        ? [
            {
              print_provider_id: product.printifyProviderId,
              blueprint_id: product.printifyBlueprintId,
              variant_id: variantIdNum,
              quantity: 1,
              print_areas: buildPrintAreaObject(
                product.printifyBlueprintId,
                masterRenderUrl
              ),
            },
          ]
        : [
            {
              product_id: meta.printifyProductId || product.printifyProductId,
              variant_id: variantIdNum,
              quantity: 1,
            },
          ]

      const fallbackLineItemsPayload: Record<string, unknown>[] = [
        {
          product_id: meta.printifyProductId || product.printifyProductId,
          variant_id: variantIdNum,
          quantity: 1,
        },
      ]

      if (meta.orderItemsJson) {
        try {
          const parsed = JSON.parse(meta.orderItemsJson)
          if (Array.isArray(parsed) && parsed.length > 0) {
            lineItemsPayload = parsed.map(
              (item: {
                pid?: string
                vid?: number
                qty?: number
                bpid?: number
                ppid?: number
                murl?: string
              }) => {
                const itemMaster = item.murl || (hasRasterCustomMaster ? masterRenderUrl : '')
                const itemBp = Number(item.bpid) || product.printifyBlueprintId
                const itemPp = Number(item.ppid) || product.printifyProviderId
                if (itemMaster && !itemMaster.includes('/api/render-master')) {
                  return {
                    print_provider_id: itemPp,
                    blueprint_id: itemBp,
                    variant_id: Number(item.vid) || variantIdNum,
                    quantity: Number(item.qty) || 1,
                    print_areas: buildPrintAreaObject(itemBp, itemMaster),
                  }
                }
                return {
                  product_id: item.pid || meta.printifyProductId || product.printifyProductId,
                  variant_id: Number(item.vid) || variantIdNum,
                  quantity: Number(item.qty) || 1,
                }
              }
            )
          }
        } catch {
          // Fall back to default primary line item
        }
      }

      const baseOrderPayload = {
        external_id: session.id.slice(0, 48),
        label: `${orderNumber} · ${product.sku} - ${meta.headline || product.shortTitle}`.slice(0, 48),
        shipping_method: 1,
        is_printify_express: false,
        send_shipping_notification: false,
        address_to: {
          first_name: firstName,
          last_name: lastName,
          email: session.customer_details?.email || 'orders@evermarkprints.com',
          phone: session.customer_details?.phone || '0000000000',
          country: normalizeCountryCode(addr.country),
          region: addr.state || '',
          address1: addr.line1,
          address2: addr.line2 || '',
          city: addr.city,
          zip: addr.postal_code,
        },
      }

      const pRes = await fetch(`${PRINTIFY_BASE_URL}/shops/${shopId}/orders.json`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${printifyToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...baseOrderPayload,
          line_items: lineItemsPayload,
        }),
      })

      if (pRes.ok) {
        const pData = await pRes.json()
        printifyOrderId = pData?.id || null
        let totalCents =
          Number(pData?.total_price || 0) +
          Number(pData?.total_shipping || 0) +
          Number(pData?.total_tax || 0)
        if (printifyOrderId && totalCents === 0) {
          try {
            const detailRes = await fetch(
              `${PRINTIFY_BASE_URL}/shops/${shopId}/orders/${printifyOrderId}.json`,
              { headers: { Authorization: `Bearer ${printifyToken}` } }
            )
            if (detailRes.ok) {
              const dData = await detailRes.json()
              totalCents =
                Number(dData?.total_price || 0) +
                Number(dData?.total_shipping || 0) +
                Number(dData?.total_tax || 0)
            }
          } catch {
            // Non-blocking
          }
        }
        if (totalCents > 0) {
          printifyCostUsd = Number((totalCents / 100).toFixed(2))
        }
      } else {
        const errTxt = await pRes.text()
        console.error('[Evermark Printify Order Submit Error]:', pRes.status, errTxt)
      }
    } catch (err) {
      console.error('[Evermark Printify Order Dispatch Error]:', err)
    }
  }

  // 2. Persist order dossier to Sanity production dataset if token is present
  if (sanityProjectId && sanityToken) {
    try {
      await fetch(
        `https://${sanityProjectId}.api.sanity.io/v2024-01-01/data/mutate/${sanityDataset}`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${sanityToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            mutations: [
              {
                createOrReplace: {
                  _id: docId,
                  _type: 'evermarkOrder',
                  orderNumber,
                  stripeSessionId: session.id,
                  parentOrderSessionId: meta.parentOrderSessionId || null,
                  printifyOrderId,
                  createdAt: new Date().toISOString(),
                  amountUsd: session.amount_total ? session.amount_total / 100 : 0,
                  customerEmail: session.customer_details?.email || '',
                  customerName: session.customer_details?.name || '',
                  shippingAddress: addr || null,
                  sku: meta.sku || product.sku,
                  productSlug: product.slug,
                  formatId: meta.formatId || product.variants[0].id,
                  colorwayId: meta.colorwayId || product.defaultColorway,
                  frameFinishId: meta.frameFinishId || product.defaultFrame,
                  headline: meta.headline || '',
                  subline: meta.subline || '',
                  locationText: meta.locationText || '',
                  dateText: meta.dateText || '',
                  coordsText: meta.coordsText || '',
                  giftNote: meta.giftNote || '',
                  customizeLater: options?.forcePrintifySubmit ? false : isCustomizeLater,
                  isDigitalDownload,
                  proofApproved: Boolean(options?.forcePrintifySubmit),
                  masterRenderUrl,
                  printifyShopId: shopId,
                },
              },
            ],
          }),
        }
      )
    } catch (err) {
      console.error('[Evermark Sanity Order Log Error]:', err)
    }
  }

  // 3. Dispatch automated owner alert and customer confirmation emails
  try {
    await sendOrderAlertEmail({
      orderId: session.id,
      orderNumber,
      customerName: session.customer_details?.name || 'Collector',
      customerEmail: session.customer_details?.email || '',
      productTitle: product.title,
      formatLabel: meta.formatLabel || matchedVariant.label,
      amountUsd: session.amount_total ? session.amount_total / 100 : 0,
      headline: meta.headline || '',
      subline: meta.subline || '',
      locationText: meta.locationText || '',
      dateText: meta.dateText || '',
      coordsText: meta.coordsText || '',
      giftNote: meta.giftNote || '',
      shippingAddress: addr || null,
      printifyOrderId,
      printifyCostUsd,
      masterRenderUrl,
      customizeLater: isCustomizeLater,
      isDigitalDownload,
    })
  } catch (err) {
    console.error('[Evermark Email Dispatch Error]:', err)
  }

  // 4. Append order row to Evermark Prints - Orders Google Sheet (if webhook configured)
  const sheetsWebhookUrl = process.env.EVERMARK_SHEETS_WEBHOOK_URL
  if (sheetsWebhookUrl) {
    try {
      const amountUsd = session.amount_total ? session.amount_total / 100 : 0
      const stripeFee = amountUsd > 0 ? Number((amountUsd * 0.029 + 0.3).toFixed(2)) : 0
      await fetch(sheetsWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderDate: new Date().toISOString().slice(0, 10),
          stripeOrderId: orderNumber,
          printifyOrderId: printifyOrderId || (isDigitalDownload ? 'DIGITAL' : ''),
          customerName: session.customer_details?.name || 'Collector',
          customerEmail: session.customer_details?.email || '',
          item: `${product.shortTitle} (${meta.formatLabel || matchedVariant.label})`,
          customerPaid: amountUsd,
          stripeFee,
          printifyCost: typeof printifyCostUsd === 'number' ? printifyCostUsd : 0,
          status: isDigitalDownload
            ? 'Digital Delivered'
            : printifyOrderId
              ? 'In Production'
              : isCustomizeLater
                ? 'Hold for Proof'
                : 'Hold for Visual Review',
        }),
      })
    } catch (err) {
      console.error('[Evermark Google Sheet Sync Error]:', err)
    }
  }

  return {
    recorded: true,
    shopId,
    printifyOrderId,
    masterRenderUrl,
  }
}
