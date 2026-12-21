import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const requestType: 'email' | 'callback' =
      body.type === 'callback' ? 'callback' : 'email'
    const name = String(body.name || '').trim().slice(0, 120)
    const email = String(body.email || '').trim().toLowerCase().slice(0, 160)
    const phone = String(body.phone || '').trim().slice(0, 40)
    const orderNumber = String(body.orderNumber || '').trim().slice(0, 80)
    const preferredTime = String(body.preferredTime || '').trim().slice(0, 120)
    const message = String(body.message || '').trim().slice(0, 2000)

    if (!email || !email.includes('@')) {
      return NextResponse.json(
        { error: 'Please enter a valid email address.' },
        { status: 400 }
      )
    }

    if (requestType === 'callback' && phone.length < 7) {
      return NextResponse.json(
        { error: 'Please enter a valid phone number so we can call you back.' },
        { status: 400 }
      )
    }

    if (!message || message.length < 3) {
      return NextResponse.json(
        { error: 'Please include a short note about how we can help.' },
        { status: 400 }
      )
    }

    const apiKey = process.env.RESEND_API_KEY
    const ownerEmail = process.env.STUDIO_ALERT_EMAIL || 'ryanb@digital-dads-llc.com'
    const fromEmail =
      process.env.RESEND_CONCIERGE_FROM || 'Evermark Studio <concierge@evermarkprints.com>'

    if (!apiKey) {
      return NextResponse.json(
        { error: 'Email service is temporarily unavailable. Please email concierge@evermarkprints.com.' },
        { status: 500 }
      )
    }

    const label = requestType === 'callback' ? 'Callback Request' : 'Concierge Message'
    const ownerSubject = `[Evermark ${label}] ${name || email}${orderNumber ? ` (${orderNumber})` : ''}`

    const ownerHtml = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #FCFBF8; border: 1px solid #DDD5C7; padding: 28px; color: #261A13;">
        <div style="border-bottom: 2px solid #1B3027; padding-bottom: 12px; margin-bottom: 20px;">
          <span style="font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #9E472A; font-weight: 700;">EVERMARK CONCIERGE · ${label.toUpperCase()}</span>
          <h2 style="margin: 6px 0 0; font-size: 20px; color: #1B3027;">New ${label}</h2>
        </div>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 18px;">
          <tr><td style="padding: 6px 0; color: #6E6256; width: 130px;"><strong>Name:</strong></td><td>${escapeHtml(name || 'Not provided')}</td></tr>
          <tr><td style="padding: 6px 0; color: #6E6256;"><strong>Email:</strong></td><td><a href="mailto:${escapeHtml(email)}" style="color: #9E472A;">${escapeHtml(email)}</a></td></tr>
          ${
            requestType === 'callback'
              ? `<tr><td style="padding: 6px 0; color: #6E6256;"><strong>Phone:</strong></td><td><strong>${escapeHtml(phone)}</strong></td></tr>
                 <tr><td style="padding: 6px 0; color: #6E6256;"><strong>Best Time:</strong></td><td>${escapeHtml(preferredTime || 'Anytime during business hours')}</td></tr>`
              : ''
          }
          ${
            orderNumber
              ? `<tr><td style="padding: 6px 0; color: #6E6256;"><strong>Order #:</strong></td><td>${escapeHtml(orderNumber)}</td></tr>`
              : ''
          }
        </table>
        <div style="background: #F3EFE6; border-left: 4px solid #1B3027; padding: 14px 16px; font-size: 14px; line-height: 1.5; white-space: pre-wrap;">${escapeHtml(message)}</div>
        <p style="font-size: 12px; color: #7A6F63; margin-top: 18px;">Reply directly to this email to respond to ${escapeHtml(name || email)}.</p>
      </div>
    `

    const ownerRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [ownerEmail],
        reply_to: email,
        subject: ownerSubject,
        html: ownerHtml,
      }),
    })

    if (!ownerRes.ok) {
      return NextResponse.json(
        { error: 'Unable to send your request right now. Please try again.' },
        { status: 502 }
      )
    }

    // Send customer receipt so they know their request went through
    const receiptHtml = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #FCFBF8; border: 1px solid #DDD5C7; padding: 28px; color: #261A13;">
        <div style="border-bottom: 2px solid #1B3027; padding-bottom: 12px; margin-bottom: 20px;">
          <span style="font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #9E472A; font-weight: 700;">EVERMARK PRINTS CONCIERGE</span>
          <h2 style="margin: 6px 0 0; font-size: 20px; color: #1B3027;">We Received Your ${label}</h2>
        </div>
        <p style="font-size: 14px; line-height: 1.6;">Hi ${escapeHtml(name || 'there')},</p>
        <p style="font-size: 14px; line-height: 1.6; color: #4A3B31;">
          ${
            requestType === 'callback'
              ? `Thank you for reaching out. We received your callback request for <strong>${escapeHtml(phone)}</strong> and will reach out as soon as possible${preferredTime ? ` (noted best time: ${escapeHtml(preferredTime)})` : ''}.`
              : 'Thank you for reaching out. We received your message and will reply directly to this email within one business day.'
          }
        </p>
        <div style="background: #F3EFE6; border-left: 4px solid #1B3027; padding: 12px 16px; font-size: 13px; color: #4A3B31; white-space: pre-wrap; margin: 18px 0;">${escapeHtml(message)}</div>
        <p style="font-size: 12px; color: #7A6F63; margin-top: 20px;">
          Evermark Prints · Reply anytime to this email if you need to add more details.
        </p>
      </div>
    `

    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [email],
        reply_to: ownerEmail,
        subject:
          requestType === 'callback'
            ? 'We received your Evermark Prints callback request'
            : 'We received your message at Evermark Prints',
        html: receiptHtml,
      }),
    }).catch(() => {})

    return NextResponse.json({ sent: true, type: requestType })
  } catch {
    return NextResponse.json(
      { error: 'Unable to submit your request right now.' },
      { status: 500 }
    )
  }
}
