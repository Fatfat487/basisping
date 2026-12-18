import { describe, expect, it } from 'vitest'
import type { Position } from '../types'
import { evaluatePosition, firedKey, runAlertCheck, simulatePrice } from './alerts'
import { renderEmailAlert, renderTelegramAlert } from './delivery'

const pos = (bands: number[], over: Partial<Position> = {}): Position => ({
  id: 'p1', ticker: 'AAPL', shares: 10, avgCost: 100, createdAt: '2026-01-01T00:00:00Z', priceOverride: null,
  bands: bands.map((percent, i) => ({ id: 'b' + i, percent, enabled: true })),
  ...over,
})
const t0 = new Date('2026-12-18T00:00:00Z')

describe('evaluatePosition', () => {
  it('reports trigger prices and breaches for multi-band rules', () => {
    const ev = evaluatePosition(pos([15, 30, -8]), 116)
    expect(ev.pnlPct).toBeCloseTo(16)
    expect(ev.pnlUsd).toBeCloseTo(160)
    expect(ev.bands.map((b) => b.triggerPrice)).toEqual([115, 130, 92])
    expect(ev.bands.map((b) => b.breached)).toEqual([true, false, false])
    expect(ev.bands.map((b) => b.kind)).toEqual(['take_profit', 'take_profit', 'stop_loss'])
  })
  it('ignores disabled bands', () => {
    const p = pos([15])
    p.bands[0].enabled = false
    expect(evaluatePosition(p, 200).bands[0].breached).toBe(false)
  })
})

describe('runAlertCheck', () => {
  it('fires take-profit when price >= cost*(1+x)', () => {
    const r = runAlertCheck([pos([15, -8])], { p1: 115 }, {}, { now: t0 })
    expect(r.events).toHaveLength(1)
    expect(r.events[0].kind).toBe('take_profit')
    expect(r.events[0].triggerPrice).toBeCloseTo(115)
    expect(r.fired[firedKey('p1', 'b0')]).toBe(t0.toISOString())
  })
  it('fires stop-loss when price <= cost*(1-x)', () => {
    const r = runAlertCheck([pos([15, -8])], { p1: 91 }, {}, { now: t0 })
    expect(r.events).toHaveLength(1)
    expect(r.events[0].kind).toBe('stop_loss')
    expect(r.events[0].bandPercent).toBe(-8)
  })
  it('fires nothing inside the bands', () => {
    const r = runAlertCheck([pos([15, -8])], { p1: 100 }, {})
    expect(r.events).toHaveLength(0)
  })
  it('fires multiple bands at once for multi-band rules', () => {
    const r = runAlertCheck([pos([10, 15, 30, -8])], { p1: 131 }, {})
    expect(r.events.map((e) => e.bandPercent)).toEqual([10, 15, 30])
  })
  it('suppresses duplicate fires while still breached', () => {
    const p = [pos([15, -8])]
    const first = runAlertCheck(p, { p1: 120 }, {}, { now: t0 })
    const second = runAlertCheck(p, { p1: 121 }, first.fired, { now: new Date('2026-12-18T01:00:00Z') })
    expect(second.events).toHaveLength(0)
    expect(second.suppressed).toEqual([{ positionId: 'p1', bandId: 'b0', ticker: 'AAPL' }])
    expect(second.fired[firedKey('p1', 'b0')]).toBe(t0.toISOString())
  })
  it('re-arms after price returns inside the band and fires again on re-cross', () => {
    const p = [pos([15])]
    const first = runAlertCheck(p, { p1: 120 }, {})
    const back = runAlertCheck(p, { p1: 110 }, first.fired)
    expect(back.fired).toEqual({})
    const again = runAlertCheck(p, { p1: 116 }, back.fired)
    expect(again.events).toHaveLength(1)
  })
  it('uses per-position price override over provider price', () => {
    const r = runAlertCheck([pos([15], { priceOverride: 120 })], { p1: 100 }, {})
    expect(r.events).toHaveLength(1)
    expect(r.events[0].price).toBe(120)
  })
  it('keeps fired state when a quote is missing', () => {
    const fired = { [firedKey('p1', 'b0')]: t0.toISOString() }
    const r = runAlertCheck([pos([15])], {}, fired)
    expect(r.fired).toEqual(fired)
    expect(r.events).toHaveLength(0)
  })
  it('drops fired entries for deleted positions', () => {
    const r = runAlertCheck([], {}, { 'gone:b0': t0.toISOString() })
    expect(r.fired).toEqual({})
  })
  it('marks simulated events', () => {
    const r = runAlertCheck([pos([15])], { p1: 120 }, {}, { simulated: true })
    expect(r.events[0].simulated).toBe(true)
  })
  it('evaluates several positions independently', () => {
    const a = pos([15], { id: 'a', ticker: 'AAA' })
    const b = pos([-8], { id: 'b', ticker: 'BBB' })
    const r = runAlertCheck([a, b], { a: 120, b: 90 }, {})
    expect(r.events.map((e) => e.ticker).sort()).toEqual(['AAA', 'BBB'])
  })
})

describe('simulatePrice', () => {
  it('applies percent moves', () => {
    expect(simulatePrice(100, 15)).toBeCloseTo(115)
    expect(simulatePrice(200, -5)).toBeCloseTo(190)
  })
})

describe('delivery previews', () => {
  const e = runAlertCheck([pos([15], { broker: 'Moomoo' })], { p1: 116 }, {}, { now: t0, simulated: true }).events[0]
  it('renders email subject and body with cost basis context', () => {
    const m = renderEmailAlert(e)
    expect(m.subject).toContain('[TEST]')
    expect(m.subject).toContain('AAPL reached take-profit +15% from cost basis')
    expect(m.text).toContain('Avg cost basis: $100.00')
    expect(m.text).toContain('Trigger (Take-profit +15%): $115.00')
    expect(m.text).toContain('+$160.00 (+16.00%)')
    expect(m.html).toContain('Moomoo')
  })
  it('renders Telegram HTML message', () => {
    const m = renderTelegramAlert(e)
    expect(m.parseMode).toBe('HTML')
    expect(m.text).toContain('🟢')
    expect(m.text).toContain('<b>AAPL</b> · Moomoo')
    expect(m.text).toContain('Price now: <code>$116.00</code>')
  })
})
