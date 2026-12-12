'use client'

import { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { EVERMARK_CATALOG } from '@/lib/catalog'

interface VerifiedReview {
  _id: string
  productSlug: string
  rating: number
  title?: string
  comment: string
  reviewerName: string
  locationLabel?: string
  createdAt: string
}

function ReviewsContent() {
  const searchParams = useSearchParams()
  const initialOrder = searchParams.get('order') || ''
  const initialSlug = searchParams.get('slug') || EVERMARK_CATALOG[0].slug

  const [reviews, setReviews] = useState<VerifiedReview[]>([])
  const [orderRef, setOrderRef] = useState(initialOrder)
  const [productSlug, setProductSlug] = useState(initialSlug)
  const [reviewerName, setReviewerName] = useState('')
  const [rating, setRating] = useState(5)
  const [title, setTitle] = useState('')
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null)

  async function loadReviews() {
    try {
      const res = await fetch('/api/reviews')
      if (res.ok) {
        const data = await res.json()
        setReviews(data.reviews || [])
      }
    } catch {
      // Non-blocking
    }
  }

  useEffect(() => {
    loadReviews()
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setStatusMsg(null)

    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderRef,
          productSlug,
          rating,
          title,
          comment,
          reviewerName,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setStatusMsg({ ok: false, text: data.error || 'Could not submit review.' })
      } else {
        setStatusMsg({
          ok: true,
          text: 'Thank you. Your verified review has been published.',
        })
        setTitle('')
        setComment('')
        await loadReviews()
      }
    } catch {
      setStatusMsg({ ok: false, text: 'Network error submitting review.' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-5 sm:px-8 py-12 md:py-16 space-y-12">
      <div className="border-b border-[#CBB89F] pb-6 space-y-2">
        <span className="text-[11px] font-mono-tech uppercase tracking-[0.18em] text-[#9E472A] font-semibold block">
          VERIFIED CUSTOMER REVIEWS
        </span>
        <h1 className="text-3xl sm:text-5xl font-editorial font-semibold text-[#261A13]">
          Share Your Keepsake Feedback
        </h1>
        <p className="text-sm text-[#4A3B31] max-w-2xl">
          Every review below is tied to a completed order on Evermark Prints. Enter your checkout email or order ID to verify your purchase and post a review.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-[#FCFBF8] border border-[#CBB89F] p-6 space-y-4 shadow-sm"
        >
          <h2 className="text-xl font-editorial font-semibold text-[#1B3027]">
            Leave a Verified Review
          </h2>

          <div className="space-y-1">
            <label className="text-xs font-mono-tech uppercase tracking-wider text-[#261A13] block">
              Order Email or Order ID
            </label>
            <input
              type="text"
              required
              value={orderRef}
              onChange={(e) => setOrderRef(e.target.value)}
              placeholder="you@example.com or cs_live_..."
              className="w-full border border-[#CBB89F] bg-[#FAF6F0] px-3 py-2 text-xs text-[#261A13]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-mono-tech uppercase tracking-wider text-[#261A13] block">
              Product Ordered
            </label>
            <select
              value={productSlug}
              onChange={(e) => setProductSlug(e.target.value)}
              className="w-full border border-[#CBB89F] bg-[#FAF6F0] px-3 py-2 text-xs text-[#261A13]"
            >
              {EVERMARK_CATALOG.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.shortTitle}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-mono-tech uppercase tracking-wider text-[#261A13] block">
              Your Name (Optional)
            </label>
            <input
              type="text"
              value={reviewerName}
              onChange={(e) => setReviewerName(e.target.value)}
              placeholder="First name and last initial"
              className="w-full border border-[#CBB89F] bg-[#FAF6F0] px-3 py-2 text-xs text-[#261A13]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-mono-tech uppercase tracking-wider text-[#261A13] block">
              Rating
            </label>
            <div className="flex gap-2">
              {[5, 4, 3, 2, 1].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setRating(val)}
                  className={`px-3 py-1.5 border text-xs font-mono-tech transition ${
                    rating === val
                      ? 'bg-[#1B3027] text-[#F7F4ED] border-[#1B3027]'
                      : 'bg-[#FAF6F0] text-[#261A13] border-[#CBB89F]'
                  }`}
                >
                  {val} Star{val === 1 ? '' : 's'}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-mono-tech uppercase tracking-wider text-[#261A13] block">
              Review Headline
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Short summary of your order"
              className="w-full border border-[#CBB89F] bg-[#FAF6F0] px-3 py-2 text-xs text-[#261A13]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-mono-tech uppercase tracking-wider text-[#261A13] block">
              Your Review
            </label>
            <textarea
              rows={4}
              required
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="How did the print quality, packaging, or gift reaction turn out?"
              className="w-full border border-[#CBB89F] bg-[#FAF6F0] px-3 py-2 text-xs text-[#261A13]"
            />
          </div>

          {statusMsg && (
            <div
              className={`p-3 text-xs border ${
                statusMsg.ok
                  ? 'bg-[#EDF4EF] border-[#1B3027] text-[#1B3027]'
                  : 'bg-rose-50 border-rose-300 text-rose-900'
              }`}
            >
              {statusMsg.text}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 px-4 bg-[#1B3027] hover:bg-[#264437] disabled:opacity-60 text-[#F7F4ED] text-xs font-mono-tech uppercase tracking-[0.14em] font-semibold transition"
          >
            {submitting ? 'Verifying Order...' : 'Submit Verified Review'}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-4">
          <h2 className="text-xl font-editorial font-semibold text-[#1B3027]">
            Published Verified Reviews ({reviews.length})
          </h2>

          {reviews.length === 0 ? (
            <div className="p-6 bg-[#F3EFE6] border border-[#CBB89F] text-sm text-[#4A3B31]">
              Verified reviews from recent US deliveries will appear here as customers submit them.
            </div>
          ) : (
            <div className="space-y-4">
              {reviews.map((rev) => {
                const prod = EVERMARK_CATALOG.find((p) => p.slug === rev.productSlug)
                return (
                  <article
                    key={rev._id}
                    className="bg-[#FCFBF8] border border-[#CBB89F] p-5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono-tech text-[#1B3027] font-semibold">
                        {'★'.repeat(rev.rating)}
                        {'☆'.repeat(Math.max(0, 5 - rev.rating))} ({rev.rating}/5)
                      </span>
                      <span className="px-2 py-0.5 bg-[#EDF4EF] border border-[#1B3027]/30 text-[10px] font-mono-tech uppercase tracking-wider text-[#1B3027]">
                        Verified Purchase
                      </span>
                    </div>
                    {rev.title && (
                      <h3 className="text-base font-editorial font-semibold text-[#261A13]">
                        {rev.title}
                      </h3>
                    )}
                    <p className="text-sm text-[#4A3B31] leading-relaxed">{rev.comment}</p>
                    <div className="pt-2 border-t border-[#E5D9C5] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6E6256]">
                      <span>
                        {rev.reviewerName}
                        {rev.locationLabel ? ` (${rev.locationLabel})` : ''}
                      </span>
                      {prod && (
                        <Link
                          href={`/create/${prod.slug}`}
                          className="underline text-[#9E472A]"
                        >
                          {prod.shortTitle}
                        </Link>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default function ReviewsPage() {
  return (
    <Suspense
      fallback={
        <div className="py-20 text-center text-sm text-[#5C554D]">
          Loading verified reviews...
        </div>
      }
    >
      <ReviewsContent />
    </Suspense>
  )
}
