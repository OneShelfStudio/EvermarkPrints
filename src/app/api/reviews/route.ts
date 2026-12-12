import { NextResponse } from 'next/server'
import { resolveSanityProjectId } from '@/lib/sanity'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const slug = searchParams.get('slug') || ''
  const sanityProjectId = resolveSanityProjectId()
  const sanityDataset = process.env.NEXT_PUBLIC_SANITY_DATASET || 'production'
  const sanityToken = process.env.SANITY_API_TOKEN

  if (!sanityProjectId) {
    return NextResponse.json({ reviews: [] })
  }

  const filter = slug
    ? `*[_type == "evermarkReview" && productSlug == "${slug.replace(/[^a-zA-Z0-9-]/g, '')}"] | order(_createdAt desc)[0..49]`
    : `*[_type == "evermarkReview"] | order(_createdAt desc)[0..49]`

  const headers: Record<string, string> = {}
  if (sanityToken) headers.Authorization = `Bearer ${sanityToken}`

  try {
    const res = await fetch(
      `https://${sanityProjectId}.api.sanity.io/v2024-01-01/data/query/${sanityDataset}?query=${encodeURIComponent(
        filter
      )}`,
      { headers, cache: 'no-store' }
    )
    if (!res.ok) return NextResponse.json({ reviews: [] })
    const data = await res.json()
    return NextResponse.json({ reviews: data?.result || [] })
  } catch {
    return NextResponse.json({ reviews: [] })
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const { orderRef, productSlug, rating, title, comment, reviewerName } = body

    const cleanRef = String(orderRef || '').trim()
    const cleanComment = String(comment || '').trim()
    const cleanTitle = String(title || '').trim()
    const numRating = Math.min(5, Math.max(1, Math.round(Number(rating) || 5)))

    if (!cleanRef || !cleanComment) {
      return NextResponse.json(
        { error: 'Please provide your order email or reference and a short review.' },
        { status: 400 }
      )
    }

    const sanityProjectId = resolveSanityProjectId()
    const sanityDataset = process.env.NEXT_PUBLIC_SANITY_DATASET || 'production'
    const sanityToken = process.env.SANITY_API_TOKEN

    if (!sanityProjectId || !sanityToken) {
      return NextResponse.json(
        { error: 'Review storage is not configured.' },
        { status: 503 }
      )
    }

    // Verify against real orders in Sanity by stripeSessionId or customerEmail
    const safeRefLower = cleanRef.toLowerCase().replace(/"/g, '')
    const orderQuery = encodeURIComponent(
      `*[_type == "evermarkOrder" && (stripeSessionId == "${cleanRef.replace(/"/g, '')}" || lower(customerEmail) == "${safeRefLower}")][0]{_id, stripeSessionId, customerName, productSlug, shippingAddress}`
    )
    const orderRes = await fetch(
      `https://${sanityProjectId}.api.sanity.io/v2024-01-01/data/query/${sanityDataset}?query=${orderQuery}`,
      { headers: { Authorization: `Bearer ${sanityToken}` }, cache: 'no-store' }
    )
    const orderData = orderRes.ok ? await orderRes.json() : null
    const matchedOrder = orderData?.result || null

    if (!matchedOrder) {
      return NextResponse.json(
        {
          error:
            'We could not match that order ID or email to a completed purchase. Please use the email address from your order confirmation.',
        },
        { status: 403 }
      )
    }

    const docId = `evermark_review_${String(matchedOrder.stripeSessionId || matchedOrder._id).replace(/[^a-zA-Z0-9_-]/g, '')}`
    const resolvedName =
      String(reviewerName || '').trim() || matchedOrder.customerName || 'Verified Buyer'
    const cityState = matchedOrder.shippingAddress?.city
      ? `${matchedOrder.shippingAddress.city}, ${matchedOrder.shippingAddress.state || 'US'}`
      : 'United States'

    const mutateRes = await fetch(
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
                _type: 'evermarkReview',
                createdAt: new Date().toISOString(),
                stripeSessionId: matchedOrder.stripeSessionId || '',
                productSlug: productSlug || matchedOrder.productSlug || 'custom-star-map',
                rating: numRating,
                title: cleanTitle.slice(0, 100),
                comment: cleanComment.slice(0, 800),
                reviewerName: resolvedName.slice(0, 60),
                locationLabel: cityState,
                verified: true,
              },
            },
          ],
        }),
      }
    )

    if (!mutateRes.ok) {
      return NextResponse.json({ error: 'Failed to save review.' }, { status: 500 })
    }

    return NextResponse.json({ ok: true, id: docId })
  } catch {
    return NextResponse.json({ error: 'Unable to submit review.' }, { status: 500 })
  }
}
