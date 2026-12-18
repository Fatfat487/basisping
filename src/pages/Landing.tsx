import { useMemo, useState } from 'react'
import { distanceToTrigger, formatMoney, formatPct, isBreached, pnlPercent, pnlUsd, triggerPrice } from '../engine/calc'
import { hrefFor, navigate } from '../lib/router'
import { submitWaitlist, waitlistEndpoint, type WaitlistResult } from '../services/waitlist/submit'
import { checkoutConfig, checkoutProviderLabel } from '../config/checkout'
import type { AppStore } from '../state/useAppState'
import { Badge, Button, Card, Field, Input, Logo, Modal } from '../components/ui'

export function WaitlistModal({ open, onClose, store, plan }: { open: boolean; onClose: () => void; store: AppStore; plan: 'free' | 'pro' }) {
  const [email, setEmail] = useState('')
  const [brokers, setBrokers] = useState('')
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<WaitlistResult | null>(null)
  const remote = waitlistEndpoint() !== null
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!valid || busy) return
    const entry = { email: email.trim().toLowerCase(), plan, brokers, createdAt: new Date().toISOString() }
    store.addWaitlist(entry) // always keep a local copy in this browser
    setBusy(true)
    const r = await submitWaitlist(entry)
    setBusy(false)
    setResult(r)
    setDone(true)
  }
  const reset = () => { setDone(false); setResult(null) }
  return (
    <Modal open={open} onClose={() => { onClose(); reset() }} title={plan === 'pro' ? 'Join the BasisPing Pro waitlist' : 'Get product updates'}>
      {done ? (
        <div className="space-y-3">
          <div className="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">You're on the list as <b>{email}</b>. We'll only use this to tell you when Pro opens.</div>
          {(!result || result.status === 'local') && (
            <p className="text-xs text-slate-500">Saved locally in this browser ({store.state.waitlist.length} signup{store.state.waitlist.length === 1 ? '' : 's'} on this device). No data was sent anywhere.</p>
          )}
          {result?.status === 'sent' && <p className="text-xs text-slate-500">Your signup was sent to the BasisPing waitlist.</p>}
          {result?.status === 'unknown' && <p className="text-xs text-slate-500">Your signup was submitted to the BasisPing waitlist and saved in this browser.</p>}
          {result?.status === 'failed' && <p className="text-xs text-amber-700">We couldn't reach the waitlist service ({result.error}), so your signup is saved in this browser only. Please try again later.</p>}
          <Button variant="primary" onClick={() => { onClose(); reset() }}>Done</Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {plan === 'pro' && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
              <div className="font-medium text-slate-800">Pro — ${checkoutConfig.proPriceMonthlyUsd}/mo · checkout placeholder</div>
              <div className="mt-1">Checkout provider: <b>{checkoutProviderLabel(checkoutConfig.provider)}</b>. Configure <code>VITE_LEMONSQUEEZY_CHECKOUT_URL</code> or <code>VITE_STRIPE_PAYMENT_LINK</code> to enable paid checkout. No payment is taken here.</div>
            </div>
          )}
          <Field label="Email"><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></Field>
          <Field label="Which brokers do you use? (optional)"><Input value={brokers} onChange={(e) => setBrokers(e.target.value)} placeholder="e.g. Moomoo, IBKR" /></Field>
          {remote && <p className="text-xs text-slate-500">Your email is sent to the BasisPing waitlist and kept in this browser.</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={!valid || busy}>{busy ? 'Joining…' : 'Join waitlist'}</Button>
          </div>
        </form>
      )}
    </Modal>
  )
}

function Calculator() {
  const [ticker, setTicker] = useState('AAPL')
  const [shares, setShares] = useState('25')
  const [cost, setCost] = useState('198.20')
  const [price, setPrice] = useState('231.40')
  const [tp, setTp] = useState('15')
  const [sl, setSl] = useState('8')
  const n = (s: string) => { const v = Number(s); return Number.isFinite(v) ? v : 0 }
  const sh = n(shares), cb = n(cost), px = n(price), tpPct = Math.abs(n(tp)), slPct = -Math.abs(n(sl))
  const calc = useMemo(() => {
    const valid = cb > 0 && px > 0
    return {
      valid,
      pnlPct: pnlPercent(px, cb),
      pnl: pnlUsd(px, cb, sh),
      tpPrice: triggerPrice(cb, tpPct),
      slPrice: triggerPrice(cb, slPct),
      tpDist: distanceToTrigger(px, cb, tpPct),
      slDist: distanceToTrigger(px, cb, slPct),
      tpHit: valid && isBreached(px, cb, tpPct),
      slHit: valid && isBreached(px, cb, slPct),
    }
  }, [cb, px, sh, tpPct, slPct])

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
        <div>
          <div className="text-sm font-semibold text-slate-900">Live cost-basis calculator</div>
          <div className="text-xs text-slate-500">Edit any field — trigger prices update instantly.</div>
        </div>
        <Badge tone="emerald">Interactive demo</Badge>
      </div>
      <div className="space-y-4 p-5">
        <div className="grid grid-cols-3 gap-3">
          <Field label="Ticker"><Input value={ticker} onChange={(e) => setTicker(e.target.value.toUpperCase())} /></Field>
          <Field label="Shares"><Input type="number" min="0" step="any" value={shares} onChange={(e) => setShares(e.target.value)} /></Field>
          <Field label="Avg cost basis"><Input type="number" min="0" step="any" value={cost} onChange={(e) => setCost(e.target.value)} /></Field>
          <Field label="Current price"><Input type="number" min="0" step="any" value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
          <Field label="Take-profit band +%"><Input type="number" min="0" step="any" value={tp} onChange={(e) => setTp(e.target.value)} /></Field>
          <Field label="Stop-loss band −%"><Input type="number" min="0" step="any" value={sl} onChange={(e) => setSl(e.target.value)} /></Field>
        </div>
        <div className="rounded-xl bg-slate-900 p-4 text-slate-100 num">
          <div className="flex items-baseline justify-between gap-2">
            <span className="whitespace-nowrap text-xs uppercase tracking-wide text-slate-400">{ticker || '—'} unrealized P&amp;L</span>
            <span className={'text-2xl font-semibold ' + (calc.pnlPct >= 0 ? 'text-emerald-400' : 'text-rose-400')}>{calc.valid ? formatPct(calc.pnlPct) : '—'}</span>
          </div>
          <div className="mt-1 text-sm text-slate-300">{calc.valid ? (calc.pnl >= 0 ? '+' : '-') + formatMoney(Math.abs(calc.pnl)) + ' on ' + formatMoney(cb * sh) + ' cost' : ''}</div>
          <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
            <div className="rounded-lg bg-white/5 px-3 py-2">
              <div className="flex items-center justify-between gap-2 whitespace-nowrap">
                <span className="text-emerald-300">Take-profit {formatPct(tpPct, 0)}</span>
                <span className="font-medium">{calc.valid ? formatMoney(calc.tpPrice) : '—'}</span>
              </div>
              <div className={'mt-0.5 text-right text-xs ' + (calc.tpHit ? 'font-semibold text-emerald-400' : 'text-slate-400')}>{calc.tpHit ? 'TRIGGERED' : calc.valid ? formatPct(calc.tpDist.pctFromPrice) + ' away' : ''}</div>
            </div>
            <div className="rounded-lg bg-white/5 px-3 py-2">
              <div className="flex items-center justify-between gap-2 whitespace-nowrap">
                <span className="text-rose-300">Stop-loss {formatPct(slPct, 0)}</span>
                <span className="font-medium">{calc.valid ? formatMoney(calc.slPrice) : '—'}</span>
              </div>
              <div className={'mt-0.5 text-right text-xs ' + (calc.slHit ? 'font-semibold text-rose-400' : 'text-slate-400')}>{calc.slHit ? 'TRIGGERED' : calc.valid ? formatPct(calc.slDist.pctFromPrice) + ' away' : ''}</div>
            </div>
          </div>
          <div className="mt-4 border-t border-white/10 pt-3 text-xs text-slate-400">
            Flat price alert at {calc.valid ? formatMoney(cb * 1.15) : '—'} would ignore later buys. BasisPing re-anchors to your <b className="text-slate-200">actual average cost</b> every time you add shares.
          </div>
        </div>
      </div>
    </Card>
  )
}

const comparison = [
  ['Alert anchor', 'A fixed price you typed once', 'Your live average cost basis per position'],
  ['After dollar-cost averaging', 'Drifts: old price no longer reflects what you paid', 'Bands move automatically with your new average cost'],
  ['Multiple brokers', 'Separate apps, separate alert lists', 'One view across Moomoo, Robinhood, IBKR & more'],
  ['Rule in plain terms', '"Tell me at $230"', '"Tell me at +15% / −8% from what I paid"'],
  ['Multiple targets', 'One price per alert', 'Multi-band ±% rules per position (Pro)'],
]

export function Landing({ store }: { store: AppStore }) {
  const [modal, setModal] = useState<null | 'pro' | 'free'>(null)
  const openPro = () => {
    if (checkoutConfig.url) window.open(checkoutConfig.url, '_blank', 'noopener')
    else setModal('pro')
  }
  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3">
          <a href={hrefFor("/")} onClick={(e) => { e.preventDefault(); navigate('/') }}><Logo /></a>
          <nav className="hidden items-center gap-6 text-sm text-slate-600 md:flex">
            <a href="#calculator" className="hover:text-slate-900">Calculator</a>
            <a href="#compare" className="hover:text-slate-900">Why cost basis</a>
            <a href="#pricing" className="hover:text-slate-900">Pricing</a>
          </nav>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setModal('pro')}>Pro waitlist</Button>
            <Button variant="primary" size="sm" onClick={() => navigate('/app')}>Open app →</Button>
          </div>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl gap-10 px-5 pb-16 pt-14 lg:grid-cols-[1fr_1.05fr] lg:items-center">
        <div>
          <Badge tone="emerald">Broker-agnostic · Cost-basis alerts</Badge>
          <h1 className="mt-4 text-4xl font-semibold leading-[1.1] tracking-tight text-slate-900 md:text-5xl">
            Know the moment your positions move <span className="text-emerald-600">±X%</span> from what you actually paid
          </h1>
          <p className="mt-5 max-w-xl text-lg text-slate-600">
            Flat price alerts go stale the moment you buy more. BasisPing tracks your real average cost basis across every broker and pings you when a holding crosses your take-profit or stop-loss bands.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button variant="primary" size="lg" onClick={() => navigate('/app')}>Open the live app</Button>
            <Button variant="secondary" size="lg" onClick={() => setModal('pro')}>Join the Pro waitlist</Button>
          </div>
          <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">
            <span>✓ No broker login required</span>
            <span>✓ CSV import: Moomoo · Robinhood · IBKR</span>
            <span>✓ Data stays in your browser</span>
          </div>
        </div>
        <div id="calculator"><Calculator /></div>
      </section>

      <section id="compare" className="border-y border-slate-200 bg-slate-50 py-16">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="text-3xl font-semibold tracking-tight text-slate-900">Cost-basis alerts vs. flat price alerts</h2>
          <p className="mt-2 max-w-2xl text-slate-600">Your returns are measured from what you paid — your alerts should be too.</p>
          <div className="mt-8 overflow-hidden rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr><th className="px-4 py-3 font-medium"> </th><th className="px-4 py-3 font-medium">Flat price alerts</th><th className="px-4 py-3 font-medium text-emerald-700">BasisPing</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {comparison.map(([k, a, b]) => (
                  <tr key={k}><td className="px-4 py-3 font-medium text-slate-900">{k}</td><td className="px-4 py-3 text-slate-500">{a}</td><td className="px-4 py-3 text-slate-800">{b}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {[
              ['Import once', 'Drop a broker CSV or paste it. Columns are auto-mapped and previewed before import.'],
              ['Set ±% bands', 'Take-profit, stop-loss and custom bands per position, with live trigger prices and distance-to-trigger.'],
              ['Get pinged', 'Preview exactly what your Email and Telegram alerts will say; simulate moves to test rules.'],
            ].map(([t, d]) => (
              <Card key={t} className="p-5"><div className="text-sm font-semibold text-slate-900">{t}</div><p className="mt-1.5 text-sm text-slate-600">{d}</p></Card>
            ))}
          </div>
        </div>
      </section>

      <section id="pricing" className="py-16">
        <div className="mx-auto max-w-5xl px-5">
          <h2 className="text-center text-3xl font-semibold tracking-tight text-slate-900">Simple pricing</h2>
          <p className="mt-2 text-center text-slate-600">Start free. Upgrade when you track more than three positions.</p>
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            <Card className="p-6">
              <div className="text-sm font-medium text-slate-500">Free</div>
              <div className="mt-1 text-4xl font-semibold num">$0<span className="text-base font-normal text-slate-500">/mo</span></div>
              <ul className="mt-5 space-y-2 text-sm text-slate-700">
                {['Up to 3 positions', 'Daily checks', 'Manual entry', 'JSON backup & restore'].map((f) => <li key={f}>✓ {f}</li>)}
              </ul>
              <Button className="mt-6 w-full" onClick={() => navigate('/app')}>Start free</Button>
            </Card>
            <Card className="relative border-emerald-300 p-6 ring-1 ring-emerald-200">
              <span className="absolute -top-3 right-5"><Badge tone="emerald">For multi-broker investors</Badge></span>
              <div className="text-sm font-medium text-emerald-700">Pro</div>
              <div className="mt-1 text-4xl font-semibold num">$12<span className="text-base font-normal text-slate-500">/mo</span></div>
              <ul className="mt-5 space-y-2 text-sm text-slate-700">
                {['Unlimited positions', 'Broker CSV import', 'Multi-band ±% alerts', 'Email & Telegram delivery'].map((f) => <li key={f}>✓ {f}</li>)}
              </ul>
              <Button variant="primary" className="mt-6 w-full" onClick={openPro}>Join the Pro waitlist</Button>
            </Card>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-slate-900 py-8 text-sm text-slate-400">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-3 px-5 md:flex-row">
          <Logo dark />
          <p>BasisPing is an alerting tool, not investment advice. Demo prices are illustrative.</p>
        </div>
      </footer>
      <WaitlistModal open={modal !== null} onClose={() => setModal(null)} store={store} plan={modal ?? 'pro'} />
    </div>
  )
}
