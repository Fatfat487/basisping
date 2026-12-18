import type { WaitlistEntry } from '../../types'

/**
 * Optional remote waitlist capture.
 *
 * Set VITE_WAITLIST_ENDPOINT at build time to POST signups to a $0 form endpoint that
 * accepts a JSON body, e.g. a Google Apps Script web app or a Formspree form.
 * When unset (default), signups are only kept in this browser's localStorage.
 *
 * The request uses Content-Type: text/plain so browsers send it as a "simple request"
 * (no CORS preflight), which Apps Script web apps require. The response is read normally;
 * if the endpoint does not send CORS headers the browser hides the response and the
 * result is reported as "unknown" (the signup may still have been recorded).
 */
const env = (import.meta.env ?? {}) as Record<string, string | undefined>

export function waitlistEndpoint(raw: string | undefined = env.VITE_WAITLIST_ENDPOINT): string | null {
  const v = raw?.trim()
  if (!v) return null
  try {
    const u = new URL(v)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null
  } catch {
    return null
  }
}

export type WaitlistResult =
  | { status: 'local' } // no endpoint configured; stored in this browser only
  | { status: 'sent' } // endpoint responded 2xx
  | { status: 'unknown' } // request went out but the response was not readable (opaque/CORS)
  | { status: 'failed'; error: string } // endpoint responded with an error or network failed

type FetchLike = (input: string, init: RequestInit) => Promise<Response>

export async function submitWaitlist(
  entry: WaitlistEntry,
  endpoint: string | null = waitlistEndpoint(),
  fetchFn: FetchLike = (i, init) => fetch(i, init),
): Promise<WaitlistResult> {
  if (!endpoint) return { status: 'local' }
  try {
    const res = await fetchFn(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...entry, source: 'basisping-waitlist' }),
    })
    if (res.type === 'opaque') return { status: 'unknown' }
    if (!res.ok) return { status: 'failed', error: 'HTTP ' + res.status }
    return { status: 'sent' }
  } catch (err) {
    // A CORS-blocked response surfaces as a TypeError even though the POST was delivered.
    if (err instanceof TypeError) return { status: 'unknown' }
    return { status: 'failed', error: err instanceof Error ? err.message : String(err) }
  }
}
