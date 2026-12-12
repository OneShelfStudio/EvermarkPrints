import { NextResponse } from 'next/server'
import { resolveSanityProjectId } from '@/lib/sanity'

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
        subject: `Your saved ${productTitle} design (+ 15% off code WELCOME15)`,
        html,
      }),
    })

    if (mailRes.ok) {
      await markFollowUpSent(sanityProjectId, sanityDataset, sanityToken, lead._id)
      sentCount++
    }
  }

  return NextResponse.json({ ok: true, processed: leads.length, sent: sentCount })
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
