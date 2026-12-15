export function formatEvermarkOrderNumber(sessionIdOrOrder: string): string {
  const raw = String(sessionIdOrOrder || '').trim()
  if (!raw) return 'EVM-ORDER'
  if (/^EVM-[A-Z0-9]{6,}$/i.test(raw)) return raw.toUpperCase()
  const alnum = raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
  const suffix = alnum.slice(-6) || '000000'
  return `EVM-${suffix}`
}
