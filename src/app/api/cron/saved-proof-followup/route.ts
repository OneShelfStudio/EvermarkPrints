import { NextResponse } from 'next/server'
import { resolveSanityProjectId } from '@/lib/sanity'
import { sendShipmentNotificationEmail } from '@/lib/email'
import { getEvermarkProductBySlug } from '@/lib/catalog'

export const dynamic = 'force-dynamic'

/**
 * Daily Vercel Cron: Sends a single, zero-pressure 24-hour reminder email
 * to visitors who saved a custom proof via email but have not completed an order yet.
 */
export async function GET() {
  const sanityProjectId = resolveSanityProjectId()
  const sanityDataset = process.env.NEXT_PUBLIC_SANITY_DATASET || 'production'
  const sanityToken = process.env.SANITY_API_TOKEN
  const resendApiKey = process.env.RESEND_API_KEY
  const fromEmail =
    process.env.RESEND_FROM_EMAIL || 'Evermark Studio <orders@evermarkprints.com>'

  if (!sanityProjectId || !sanityToken || !resendApiKey) {
    return NextResponse.json({ ok: false, reason: 'Missing env config' }, { status: 200 })
  }

  const now = Date.now()
  const minCreatedIso = new Date(now - 72 * 60 * 60 * 1000).toISOString()
  const maxCreatedIso = new Date(now - 20 * 60 * 60 * 1000).toISOString()

  const query = encodeURIComponent(
    `*[_type == "evermarkSavedDesign" && defined(email) && !defined(followUpSentAt) && _createdAt >= "${minCreatedIso}" && _createdAt <= "${maxCreatedIso}"] | order(_createdAt desc)`
  )

  const res = await fetch(
    `https://${sanityProjectId}.api.sanity.io/v2024-01-01/data/query/${sanityDataset}?query=${query}`,
    {
      headers: { Authorization: `Bearer ${sanityToken}` },
      cache: 'no-store',
    }
  )

  if (!res.ok) {
    return NextResponse.json({ ok: false, reason: 'Sanity query failed' }, { status: 500 })
  }

  const data = await res.json()
  const leads: Array<{
    _id: string
    email: string
    productTitle?: string
    headline?: string
    shareUrl?: string
  }> = data?.result || []

  // Deduplicate by email and check if email already placed an order
  const seenEmails = new Set<string>()
  let sentCount = 0

  for (const lead of leads) {
    const email = String(lead.email || '').trim().toLowerCase()
    if (!email || seenEmails.has(email)) continue
    seenEmails.add(email)

    // Skip if customer already has an order in Sanity
    const orderQuery = encodeURIComponent(
      `count(*[_type == "evermarkOrder" && lower(customerEmail) == "${email}"])`
    )
    const orderCheckRes = await fetch(
      `https://${sanityProjectId}.api.sanity.io/v2024-01-01/data/query/${sanityDataset}?query=${orderQuery}`,
      { headers: { Authorization: `Bearer ${sanityToken}` }, cache: 'no-store' }
    )
    const orderCheck = orderCheckRes.ok ? await orderCheckRes.json() : { result: 0 }
    if (Number(orderCheck?.result || 0) > 0) {
      await markFollowUpSent(sanityProjectId, sanityDataset, sanityToken, lead._id)
      continue
    }

    const resumeUrl = lead.shareUrl || 'https://www.evermarkprints.com'
    const productTitle = lead.productTitle || 'Custom Keepsake'

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #FCFBF8; border: 1px solid #CBB89F; padding: 32px; color: #261A13;">
        <div style="border-bottom: 2px solid #1B3027; padding-bottom: 16px; margin-bottom: 24px;">
          <span style="font-size: 11px; letter-spacing: 0.18em; text-transform: uppercase; color: #9E472A; font-weight: 600;">SAVED DESIGN REMINDER · 15% OFF ACTIVE</span>
          <h1 style="font-size: 24px; margin: 6px 0 0; color: #1B3027;">Your Saved Proof Is Still Waiting</h1>
        </div>

        <p style="font-size: 14px; line-height: 1.6; color: #4A3B31;">
          You recently saved your custom design for <strong>${productTitle}</strong>. Your layout and 15% off code (<strong>WELCOME15</strong>) are still saved if you want to finish or adjust your wording.
        </p>

        <div style="text-align: center; margin: 28px 0;">
          <a href="${resumeUrl}" style="display: inline-block; background: #1B3027; color: #F7F4ED; text-decoration: none; padding: 13px 26px; font-size: 12px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.12em;">Resume Your Saved Design</a>
        </div>

        <p style="font-size: 12px; line-height: 1.5; color: #5C4D42;">
          Every physical order includes free tracked US shipping, and select wall art designs also offer a $19 instant printable digital download if you need your gift right away.
        </p>

        <div style="border-top: 1px solid #DDD5C7; padding-top: 16px; margin-top: 20px; font-size: 12px; color: #7A6F63; text-align: center;">
          Evermark Prints · Handcrafted in US Studios<br />
          Questions? Reply to this email or contact <a href="mailto:concierge@evermarkprints.com" style="color: #9E472A;">concierge@evermarkprints.com</a>.
        </div>
      </div>
    `

    const mailRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [email],
        reply_to: process.env.STUDIO_ALERT_EMAIL || 'ryanb@digital-dads-llc.com',
        subject: `Your saved ${productTitle} design (+ 15% off code WELCOME15)`,
        html,
      }),
    })

    if (mailRes.ok) {
      await markFollowUpSent(sanityProjectId, sanityDataset, sanityToken, lead._id)
      sentCount++
    }
  }

  // 2. Send post-delivery review request 7 days after shipment
  const sevenDaysAgoIso = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString()
  const reviewQuery = encodeURIComponent(
    `*[_type == "evermarkOrder" && defined(customerEmail) && defined(shippedAt) && shippedAt <= "${sevenDaysAgoIso}" && !defined(reviewRequestedAt)][0..10]`
  )
  let reviewSentCount = 0
  try {
    const revRes = await fetch(
      `https://${sanityProjectId}.api.sanity.io/v2024-01-01/data/query/${sanityDataset}?query=${reviewQuery}`,
      { headers: { Authorization: `Bearer ${sanityToken}` }, cache: 'no-store' }
    )
    const revData = revRes.ok ? await revRes.json() : { result: [] }
    const orders: Array<{
      _id: string
      stripeSessionId?: string
      customerEmail?: string
      customerName?: string
      productSlug?: string
    }> = revData?.result || []

    for (const order of orders) {
      const cEmail = String(order.customerEmail || '').trim().toLowerCase()
      if (!cEmail) continue
      const reviewUrl = `https://www.evermarkprints.com/reviews?order=${encodeURIComponent(
        order.stripeSessionId || cEmail
      )}&slug=${encodeURIComponent(order.productSlug || 'custom-star-map')}`

      const revHtml = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #FCFBF8; border: 1px solid #CBB89F; padding: 32px; color: #261A13;">
          <div style="border-bottom: 2px solid #1B3027; padding-bottom: 16px; margin-bottom: 24px;">
            <span style="font-size: 11px; letter-spacing: 0.18em; text-transform: uppercase; color: #9E472A; font-weight: 600;">DELIVERY CHECK-IN · VERIFIED REVIEW</span>
            <h1 style="font-size: 24px; margin: 6px 0 0; color: #1B3027;">How Did Your Keepsake Turn Out?</h1>
          </div>
          <p style="font-size: 14px; line-height: 1.6; color: #4A3B31;">
            Hello ${order.customerName || 'there'}, your Evermark Prints order should have arrived by now. If you have 30 seconds, we would appreciate an honest verified review of the print quality and packaging.
          </p>
          <div style="text-align: center; margin: 28px 0;">
            <a href="${reviewUrl}" style="display: inline-block; background: #1B3027; color: #F7F4ED; text-decoration: none; padding: 13px 26px; font-size: 12px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.12em;">Leave a Verified Review</a>
          </div>
          <div style="border-top: 1px solid #DDD5C7; padding-top: 16px; margin-top: 20px; font-size: 12px; color: #7A6F63; text-align: center;">
            Evermark Prints · US Archival Press<br />
            Need anything adjusted or replaced? Reply directly or email <a href="mailto:concierge@evermarkprints.com" style="color: #9E472A;">concierge@evermarkprints.com</a>.
          </div>
        </div>
      `
      const sendRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [cEmail],
          reply_to: process.env.STUDIO_ALERT_EMAIL || 'ryanb@digital-dads-llc.com',
          subject: 'Quick check-in on your Evermark Prints order',
          html: revHtml,
        }),
      })
      if (sendRes.ok) {
        await fetch(`https://${sanityProjectId}.api.sanity.io/v2024-01-01/data/mutate/${sanityDataset}`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${sanityToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            mutations: [{ patch: { id: order._id, set: { reviewRequestedAt: new Date().toISOString() } } }],
          }),
        }).catch(() => {})
        reviewSentCount++
      }
    }
  } catch {
    // Non-blocking
  }

  // 3. Printify Shipment & Tracking Fallback Sync (catches any shipment missed by webhook)
  let trackingSyncedCount = 0
  const printifyToken = process.env.PRINTIFY_API_TOKEN
  const shopId = process.env.PRINTIFY_SHOP_ID || '29416532'
  const sheetsWebhookUrl = process.env.EVERMARK_SHEETS_WEBHOOK_URL

  if (printifyToken) {
    try {
      const pRes = await fetch(
        `https://api.printify.com/v1/shops/${shopId}/orders.json?limit=15`,
        { headers: { Authorization: `Bearer ${printifyToken}` }, cache: 'no-store' }
      )
      if (pRes.ok) {
        const pJson = await pRes.json()
        for (const pOrder of pJson?.data || []) {
          const shipment = pOrder?.shipments?.[0]
          if (!shipment?.number) continue
          const findQ = encodeURIComponent(
            `*[_type == "evermarkOrder" && printifyOrderId == "${pOrder.id}"][0]{_id, stripeSessionId, customerEmail, customerName, productSlug, trackingNumber}`
          )
          const findRes = await fetch(
            `https://${sanityProjectId}.api.sanity.io/v2024-01-01/data/query/${sanityDataset}?query=${findQ}`,
            { headers: { Authorization: `Bearer ${sanityToken}` }, cache: 'no-store' }
          )
          const doc = findRes.ok ? (await findRes.json())?.result : null
          if (!doc || doc.trackingNumber) continue

          const carrier = String(shipment.carrier || 'USPS').toUpperCase()
          const trackingNumber = String(shipment.number)
          const trackingUrl =
            shipment.url ||
            `https://easyordertracking.aftership.com/${encodeURIComponent(trackingNumber)}`

          await fetch(`https://${sanityProjectId}.api.sanity.io/v2024-01-01/data/mutate/${sanityDataset}`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${sanityToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              mutations: [
                {
                  patch: {
                    id: doc._id,
                    set: {
                      trackingCarrier: carrier,
                      trackingNumber,
                      trackingUrl,
                      shippedAt: new Date().toISOString(),
                    },
                  },
                },
              ],
            }),
          }).catch(() => {})

          if (sheetsWebhookUrl) {
            await fetch(sheetsWebhookUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'update_tracking',
                printifyOrderId: String(pOrder.id),
                status: 'Shipped',
                trackingNumber,
              }),
            }).catch(() => {})
          }

          if (doc.customerEmail) {
            const prod = getEvermarkProductBySlug(doc.productSlug || 'custom-star-map')
            await sendShipmentNotificationEmail({
              orderId: doc.stripeSessionId || pOrder.id,
              customerEmail: doc.customerEmail,
              customerName: doc.customerName || 'Collector',
              productTitle: prod?.shortTitle || 'Custom Keepsake',
              formatLabel: prod?.physicalMedium || 'Studio Edition',
              trackingCarrier: carrier,
              trackingNumber,
              trackingUrl,
            })
          }
          trackingSyncedCount++
        }
      }
    } catch {
      // Non-blocking
    }
  }

  return NextResponse.json({
    ok: true,
    processed: leads.length,
    sent: sentCount,
    reviewRequestsSent: reviewSentCount,
    trackingSynced: trackingSyncedCount,
  })
}

async function markFollowUpSent(
  projectId: string,
  dataset: string,
  token: string,
  docId: string
) {
  await fetch(`https://${projectId}.api.sanity.io/v2024-01-01/data/mutate/${dataset}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      mutations: [
        {
          patch: {
            id: docId,
            set: { followUpSentAt: new Date().toISOString() },
          },
        },
      ],
    }),
  }).catch(() => {})
}
