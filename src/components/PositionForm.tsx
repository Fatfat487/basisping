import { useEffect, useState } from 'react'
import type { Position } from '../types'
import { defaultBands } from '../engine/calc'
import { uid } from '../lib/id'
import { Button, Field, Input, Modal } from './ui'

export function PositionForm({ open, onClose, initial, onSave }: { open: boolean; onClose: () => void; initial?: Position | null; onSave: (p: Position) => void }) {
  const [ticker, setTicker] = useState('')
  const [shares, setShares] = useState('')
  const [cost, setCost] = useState('')
  const [broker, setBroker] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setTicker(initial?.ticker ?? '')
    setShares(initial ? String(initial.shares) : '')
    setCost(initial ? String(initial.avgCost) : '')
    setBroker(initial?.broker ?? '')
    setError('')
  }, [open, initial])

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const sh = Number(shares), c = Number(cost)
    if (!ticker.trim()) return setError('Ticker is required.')
    if (!(sh > 0)) return setError('Shares must be greater than 0.')
    if (!(c > 0)) return setError('Average cost basis must be greater than 0.')
    const id = initial?.id ?? uid('p')
    onSave({
      id,
      ticker: ticker.trim().toUpperCase(),
      shares: sh,
      avgCost: c,
      broker: broker.trim() || undefined,
      bands: initial?.bands ?? defaultBands(id),
      priceOverride: initial?.priceOverride ?? null,
      createdAt: initial?.createdAt ?? new Date().toISOString(),
    })
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title={initial ? 'Edit position' : 'Add position'}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Ticker"><Input autoFocus value={ticker} onChange={(e) => setTicker(e.target.value)} placeholder="AAPL" /></Field>
          <Field label="Broker (optional)">
            <Input list="brokers" value={broker} onChange={(e) => setBroker(e.target.value)} placeholder="Moomoo" />
            <datalist id="brokers"><option value="Moomoo" /><option value="Robinhood" /><option value="IBKR" /><option value="Schwab" /><option value="Fidelity" /></datalist>
          </Field>
          <Field label="Shares"><Input type="number" step="any" min="0" value={shares} onChange={(e) => setShares(e.target.value)} placeholder="10" /></Field>
          <Field label="Avg cost basis / share"><Input type="number" step="any" min="0" value={cost} onChange={(e) => setCost(e.target.value)} placeholder="150.00" /></Field>
        </div>
        {!initial && <p className="text-xs text-slate-500">Default alert rules: take-profit +15% and stop-loss −8% from cost basis. Edit them anytime.</p>}
        {error && <p className="text-sm text-rose-600">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary">{initial ? 'Save changes' : 'Add position'}</Button>
        </div>
      </form>
    </Modal>
  )
}
