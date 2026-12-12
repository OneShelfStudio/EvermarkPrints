'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

interface VerifiedReview {
  _id: string
  rating: number
  title?: string
  comment: string
  reviewerName: string
  locationLabel?: string
}

export default function ProductVerifiedReviews({ productSlug }: { productSlug: string }) {
  const [reviews, setReviews] = useState<VerifiedReview[]>([])

  useEffect(() => {
    fetch(`/api/reviews?slug=${encodeURIComponent(productSlug)}`)
      .then((r) => (r.ok ? r.json() : { reviews: [] }))
      .then((d) => setReviews(d.reviews || []))
      .catch(() => {})
  }, [productSlug])

  return (
    <section className="bg-[#FCFBF8] border border-[#CBB89F] p-6 sm:p-8 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5D9C5] pb-4">
        <div>
          <span className="text-[11px] font-mono-tech uppercase tracking-[0.16em] text-[#9E472A] font-semibold block">
            VERIFIED BUYER REVIEWS
          </span>
          <h2 className="text-2xl font-editorial font-semibold text-[#261A13]">
            Customer Feedback for This Edition
          </h2>
        </div>
        <Link
          href={`/reviews?slug=${encodeURIComponent(productSlug)}`}
          className="px-4 py-2 bg-[#1B3027] hover:bg-[#264437] text-[#F7F4ED] text-[11px] font-mono-tech uppercase tracking-wider font-semibold transition"
        >
          Write a Verified Review
        </Link>
      </div>

      {reviews.length === 0 ? (
        <p className="text-xs sm:text-sm text-[#5C4D42]">
          Verified customer reviews appear here automatically once buyers submit feedback after delivery.
        </p>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {reviews.map((rev) => (
            <article
              key={rev._id}
              className="bg-[#FAF6F0] border border-[#D8C9B6] p-4 flex flex-col justify-between space-y-2"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-mono-tech text-[#1B3027] font-semibold">
                    {'★'.repeat(rev.rating)}
                    {'☆'.repeat(Math.max(0, 5 - rev.rating))} ({rev.rating}/5)
                  </span>
                  <span className="text-[10px] font-mono-tech uppercase tracking-wider text-[#9E472A]">
                    Verified Purchase
                  </span>
                </div>
                {rev.title && (
                  <h3 className="text-sm font-editorial font-semibold text-[#261A13]">
                    {rev.title}
                  </h3>
                )}
                <p className="text-xs text-[#4A3B31] leading-relaxed">{rev.comment}</p>
              </div>
              <p className="text-[11px] text-[#6E6256] pt-2 border-t border-[#E5D9C5]">
                {rev.reviewerName}
                {rev.locationLabel ? ` (${rev.locationLabel})` : ''}
              </p>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
