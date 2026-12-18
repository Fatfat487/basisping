import { describe, expect, it } from 'vitest'
import { distanceToTrigger, isBreached, marketValue, pnlPercent, pnlUsd, progressToBand, triggerPrice } from './calc'

describe('cost-basis P&L', () => {
  it('computes P&L % vs average cost basis', () => {
    expect(pnlPercent(115, 100)).toBeCloseTo(15)
    expect(pnlPercent(92, 100)).toBeCloseTo(-8)
    expect(pnlPercent(231.4, 198.2)).toBeCloseTo(16.7508, 3)
  })
  it('computes P&L $ using shares', () => {
    expect(pnlUsd(231.4, 198.2, 25)).toBeCloseTo(830, 6)
    expect(pnlUsd(248.9, 265.3, 12)).toBeCloseTo(-196.8, 6)
  })
  it('computes market value', () => {
    expect(marketValue(10, 3)).toBe(30)
  })
  it('guards against zero/invalid cost', () => {
    expect(pnlPercent(10, 0)).toBe(0)
    expect(pnlPercent(NaN, 10)).toBe(0)
  })
})

describe('trigger prices', () => {
  it('computes take-profit and stop-loss trigger prices from cost basis', () => {
    expect(triggerPrice(100, 15)).toBeCloseTo(115)
    expect(triggerPrice(100, -8)).toBeCloseTo(92)
    expect(triggerPrice(198.2, 15)).toBeCloseTo(227.93)
  })
  it('detects breaches inclusively at the trigger', () => {
    expect(isBreached(115, 100, 15)).toBe(true)
    expect(isBreached(114.99, 100, 15)).toBe(false)
    expect(isBreached(92, 100, -8)).toBe(true)
    expect(isBreached(92.01, 100, -8)).toBe(false)
  })
  it('computes distance to trigger', () => {
    const d = distanceToTrigger(110, 100, 15)
    expect(d.breached).toBe(false)
    expect(d.priceGap).toBeCloseTo(5)
    expect(d.pctFromPrice).toBeCloseTo(4.5454, 3)
    expect(d.pctPoints).toBeCloseTo(5)
    const s = distanceToTrigger(95, 100, -8)
    expect(s.pctFromPrice).toBeCloseTo(-3.1579, 3)
    expect(distanceToTrigger(120, 100, 15).breached).toBe(true)
  })
  it('computes progress toward a band', () => {
    expect(progressToBand(107.5, 100, 15)).toBeCloseTo(0.5)
    expect(progressToBand(95, 100, 15)).toBe(0)
    expect(progressToBand(130, 100, 15)).toBe(1)
    expect(progressToBand(96, 100, -8)).toBeCloseTo(0.5)
  })
})
