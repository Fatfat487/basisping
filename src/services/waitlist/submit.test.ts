import { describe, expect, it, vi } from 'vitest'
import { submitWaitlist, waitlistEndpoint } from './submit'

const entry = { email: 'a@example.com', plan: 'pro' as const, brokers: 'IBKR', createdAt: '2026-12-18T00:00:00.000Z' }

describe('waitlistEndpoint', () => {
  it('returns null when unset or blank', () => {
    expect(waitlistEndpoint(undefined)).toBeNull()
    expect(waitlistEndpoint('')).toBeNull()
    expect(waitlistEndpoint('   ')).toBeNull()
  })
  it('accepts http(s) URLs and rejects anything else', () => {
    expect(waitlistEndpoint('https://example.com/hook')).toBe('https://example.com/hook')
    expect(waitlistEndpoint('javascript:alert(1)')).toBeNull()
    expect(waitlistEndpoint('not a url')).toBeNull()
  })
})

describe('submitWaitlist', () => {
  it('stays local when no endpoint is configured and never calls fetch', async () => {
    const f = vi.fn()
    expect(await submitWaitlist(entry, null, f)).toEqual({ status: 'local' })
    expect(f).not.toHaveBeenCalled()
  })
  it('POSTs JSON as text/plain to the endpoint', async () => {
    const f = vi.fn(async () => new Response('ok', { status: 200 }))
    expect(await submitWaitlist(entry, 'https://example.com/hook', f)).toEqual({ status: 'sent' })
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://example.com/hook')
    expect(init.method).toBe('POST')
    expect((init.headers as Record<string, string>)['Content-Type']).toMatch(/^text\/plain/)
    expect(JSON.parse(init.body as string)).toMatchObject({ email: 'a@example.com', plan: 'pro', source: 'basisping-waitlist' })
  })
  it('reports failure on non-2xx', async () => {
    const f = vi.fn(async () => new Response('no', { status: 500 }))
    expect(await submitWaitlist(entry, 'https://example.com/hook', f)).toEqual({ status: 'failed', error: 'HTTP 500' })
  })
  it('reports unknown when the response is hidden by CORS', async () => {
    const f = vi.fn(async () => { throw new TypeError('Failed to fetch') })
    expect(await submitWaitlist(entry, 'https://example.com/hook', f)).toEqual({ status: 'unknown' })
  })
})
