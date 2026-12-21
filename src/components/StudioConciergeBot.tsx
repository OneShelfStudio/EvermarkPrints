'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'

interface ChatMessage {
  role: 'assistant' | 'user'
  text: string
  actionUrl?: string
  actionLabel?: string
}

type ConciergeTab = 'chat' | 'email' | 'callback'

export default function StudioConciergeBot() {
  const [isOpen, setIsOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<ConciergeTab>('chat')
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text: 'Welcome to Evermark Prints. Ask a question, type your checkout email to track an order, or use the tabs above to send an email or request a callback.',
    },
  ])

  // Email / Callback form state
  const [contactName, setContactName] = useState('')
  const [contactEmail, setContactEmail] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [contactOrderNo, setContactOrderNo] = useState('')
  const [contactBestTime, setContactBestTime] = useState('')
  const [contactMessage, setContactMessage] = useState('')
  const [contactSubmitting, setContactSubmitting] = useState(false)
  const [contactStatus, setContactStatus] = useState<'idle' | 'sent' | 'error'>('idle')
  const [contactError, setContactError] = useState('')

  useEffect(() => {
    const handleOpen = (evt: Event) => {
      const custom = evt as CustomEvent<{ tab?: ConciergeTab }>
      if (custom?.detail?.tab) {
        setActiveTab(custom.detail.tab)
        setContactStatus('idle')
        setContactError('')
      }
      setIsOpen(true)
    }
    window.addEventListener('evermark:open-concierge', handleOpen)
    return () => window.removeEventListener('evermark:open-concierge', handleOpen)
  }, [])

  function switchTab(tab: ConciergeTab) {
    setActiveTab(tab)
    setContactStatus('idle')
    setContactError('')
  }

  async function sendQuestion(questionText: string) {
    const trimmed = questionText.trim()
    if (!trimmed || loading) return

    setMessages((prev) => [...prev, { role: 'user', text: trimmed }])
    setInput('')
    setLoading(true)

    try {
      const res = await fetch('/api/concierge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: trimmed }),
      })
      const data = await res.json()
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text:
            data.reply ||
            'Please visit /track to check your order status or use the Email Us or Request Call tab above.',
          actionUrl: data.actionUrl,
          actionLabel: data.actionLabel,
        },
      ])
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: 'You can track orders at /track, or use the Email Us or Request Call tab above.',
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  async function submitContactForm(e: React.FormEvent) {
    e.preventDefault()
    if (contactSubmitting) return
    setContactError('')
    setContactStatus('idle')

    const reqType = activeTab === 'callback' ? 'callback' : 'email'
    if (!contactEmail.trim() || !contactEmail.includes('@')) {
      setContactError('Please enter a valid email address.')
      return
    }
    if (reqType === 'callback' && contactPhone.trim().length < 7) {
      setContactError('Please enter a valid phone number for your callback.')
      return
    }
    if (contactMessage.trim().length < 3) {
      setContactError('Please add a brief note about how we can help.')
      return
    }

    setContactSubmitting(true)
    try {
      const res = await fetch('/api/concierge/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: reqType,
          name: contactName.trim(),
          email: contactEmail.trim(),
          phone: contactPhone.trim(),
          orderNumber: contactOrderNo.trim(),
          preferredTime: contactBestTime.trim(),
          message: contactMessage.trim(),
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.sent) {
        setContactStatus('error')
        setContactError(data.error || 'Could not send your request right now.')
      } else {
        setContactStatus('sent')
        setContactMessage('')
      }
    } catch {
      setContactStatus('error')
      setContactError('Network error. Please email concierge@evermarkprints.com directly.')
    } finally {
      setContactSubmitting(false)
    }
  }

  const modalNode =
    isOpen && typeof document !== 'undefined'
      ? createPortal(
          <div className="fixed bottom-4 right-3 sm:bottom-6 sm:right-6 z-50 w-[calc(100vw-24px)] max-w-sm sm:w-[380px] bg-[#FDFBF7] border-2 border-[#1B3027] shadow-2xl flex flex-col overflow-hidden max-h-[88vh]">
            {/* Header */}
            <div className="bg-[#1B3027] text-[#F7F4ED] px-4 py-3 flex items-center justify-between">
              <div>
                <p className="text-sm font-editorial font-semibold tracking-wide text-[#F7F4ED]">
                  Evermark Studio Concierge
                </p>
                <p className="text-[10px] font-mono-tech uppercase tracking-wider text-[#E5C178]">
                  Order Help · Email · Callback Requests
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-xs font-mono-tech text-[#E5C178] hover:text-white px-2 py-1"
                aria-label="Close Concierge"
              >
                Close
              </button>
            </div>

            {/* Mode Tabs */}
            <div className="grid grid-cols-3 bg-[#EFE6D8] border-b border-[#D8C9B6] text-[10px] font-mono-tech uppercase tracking-wider">
              {(
                [
                  { id: 'chat', label: 'Quick Help' },
                  { id: 'email', label: 'Email Us' },
                  { id: 'callback', label: 'Request Call' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => switchTab(tab.id)}
                  className={`py-2.5 font-semibold transition border-r last:border-r-0 border-[#D8C9B6] ${
                    activeTab === tab.id
                      ? 'bg-[#FDFBF7] text-[#1B3027] border-b-2 border-b-[#9E472A]'
                      : 'text-[#6E5C4D] hover:text-[#1B3027]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeTab === 'chat' ? (
              <>
                {/* Quick Prompt Buttons */}
                <div className="bg-[#F3E9DA] px-3 py-2 border-b border-[#D8C9B6] flex flex-wrap gap-1.5">
                  {[
                    'Track my order',
                    'How to attach photo/audio?',
                    'Fix a typo on my order',
                    'Any promo code?',
                  ].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendQuestion(q)}
                      className="px-2 py-1 bg-[#FDFBF7] hover:bg-[#1B3027] hover:text-[#F7F4ED] border border-[#CBB89F] text-[10px] text-[#261A13] font-medium transition"
                    >
                      {q}
                    </button>
                  ))}
                </div>

                {/* Messages */}
                <div className="p-3.5 space-y-3 max-h-[270px] overflow-y-auto text-xs bg-[#FDFBF7]">
                  {messages.map((m, idx) => (
                    <div
                      key={idx}
                      className={`p-3 leading-relaxed ${
                        m.role === 'user'
                          ? 'bg-[#1B3027] text-[#F7F4ED] ml-6'
                          : 'bg-[#F6EFE4] text-[#261A13] border border-[#D8C9B6] mr-4'
                      }`}
                    >
                      <p>{m.text}</p>
                      {m.actionUrl && (
                        <Link
                          href={m.actionUrl}
                          onClick={() => setIsOpen(false)}
                          className="inline-block mt-2 px-3 py-1.5 bg-[#9E472A] text-[#FDFBF7] font-mono-tech uppercase text-[10px]"
                        >
                          {m.actionLabel || 'View Now'}
                        </Link>
                      )}
                    </div>
                  ))}
                  {loading && (
                    <div className="text-[11px] font-mono-tech text-[#7A6858] px-2">
                      Checking studio records...
                    </div>
                  )}
                </div>

                {/* Input */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    sendQuestion(input)
                  }}
                  className="border-t border-[#D8C9B6] p-2.5 bg-[#F8F3EA] flex gap-2"
                >
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Type your email to track order, or ask a question..."
                    className="flex-grow border border-[#CBB89F] bg-[#FDFBF7] px-3 py-2 text-xs text-[#261A13] focus:border-[#1B3027] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="px-3.5 py-2 bg-[#1B3027] text-[#F7F4ED] text-xs font-mono-tech uppercase"
                  >
                    Send
                  </button>
                </form>
              </>
            ) : (
              <div className="p-4 overflow-y-auto bg-[#FDFBF7] space-y-3 text-xs">
                {contactStatus === 'sent' ? (
                  <div className="bg-[#F3EFE6] border border-[#1B3027] p-4 space-y-2 text-[#1B3027]">
                    <p className="font-semibold text-sm">
                      {activeTab === 'callback'
                        ? 'Callback Request Received'
                        : 'Message Sent'}
                    </p>
                    <p className="text-[#4A3B31] leading-relaxed">
                      {activeTab === 'callback'
                        ? 'Thank you. We sent a confirmation to your email and will call you back as soon as possible.'
                        : 'Thank you. We sent a confirmation receipt to your email and will reply directly within one business day.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => switchTab('chat')}
                      className="mt-2 px-3 py-1.5 bg-[#1B3027] text-[#F7F4ED] font-mono-tech uppercase text-[10px]"
                    >
                      Back to Quick Help
                    </button>
                  </div>
                ) : (
                  <form onSubmit={submitContactForm} className="space-y-2.5">
                    <p className="text-[#5C4D42] leading-relaxed">
                      {activeTab === 'callback'
                        ? 'Leave your phone number and best time to reach you. We will call you back directly.'
                        : 'Send a note straight to our studio team. We reply directly to your email.'}
                    </p>

                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        placeholder="Your name"
                        className="border border-[#CBB89F] bg-white px-2.5 py-2 text-xs text-[#261A13] focus:border-[#1B3027] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={contactOrderNo}
                        onChange={(e) => setContactOrderNo(e.target.value)}
                        placeholder="Order # (optional)"
                        className="border border-[#CBB89F] bg-white px-2.5 py-2 text-xs text-[#261A13] focus:border-[#1B3027] focus:outline-none"
                      />
                    </div>

                    <input
                      type="email"
                      required
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="Your email address"
                      className="w-full border border-[#CBB89F] bg-white px-2.5 py-2 text-xs text-[#261A13] focus:border-[#1B3027] focus:outline-none"
                    />

                    {activeTab === 'callback' && (
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="tel"
                          required
                          value={contactPhone}
                          onChange={(e) => setContactPhone(e.target.value)}
                          placeholder="Phone number"
                          className="border border-[#CBB89F] bg-white px-2.5 py-2 text-xs text-[#261A13] focus:border-[#1B3027] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={contactBestTime}
                          onChange={(e) => setContactBestTime(e.target.value)}
                          placeholder="Best time (e.g. 2-5 PM)"
                          className="border border-[#CBB89F] bg-white px-2.5 py-2 text-xs text-[#261A13] focus:border-[#1B3027] focus:outline-none"
                        />
                      </div>
                    )}

                    <textarea
                      required
                      rows={3}
                      value={contactMessage}
                      onChange={(e) => setContactMessage(e.target.value)}
                      placeholder={
                        activeTab === 'callback'
                          ? 'Briefly let us know how we can help before we call...'
                          : 'How can we help with your order or custom design?'
                      }
                      className="w-full border border-[#CBB89F] bg-white px-2.5 py-2 text-xs text-[#261A13] focus:border-[#1B3027] focus:outline-none resize-none"
                    />

                    {contactError && (
                      <p className="text-[11px] text-[#9E472A] font-medium">
                        {contactError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={contactSubmitting}
                      className="w-full py-2.5 bg-[#1B3027] hover:bg-[#254236] disabled:opacity-60 text-[#F7F4ED] text-[11px] font-mono-tech uppercase tracking-wider font-semibold transition"
                    >
                      {contactSubmitting
                        ? 'Sending...'
                        : activeTab === 'callback'
                          ? 'Submit Callback Request'
                          : 'Send Email to Concierge'}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>,
          document.body
        )
      : null

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="px-2 py-1.5 sm:px-3 sm:py-2 bg-[#1B3027] hover:bg-[#254236] text-[#F7F4ED] border border-[#D8AE64]/50 flex items-center gap-1.5 text-[10px] sm:text-[11px] font-mono-tech uppercase tracking-wider font-semibold transition shrink-0 whitespace-nowrap"
        aria-label="Studio Concierge & Order Status"
        title="Studio Concierge & Order Status"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-[#E5C178] animate-pulse shrink-0" />
        <span className="hidden sm:inline">Concierge</span>
        <span className="sm:hidden">Help</span>
      </button>
      {modalNode}
    </>
  )
}
