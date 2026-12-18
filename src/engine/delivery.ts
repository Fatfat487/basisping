import type { AlertEvent } from '../types'
import { formatMoney, formatPct, formatShares } from './calc'

export interface EmailPreview {
  from: string
  subject: string
  text: string
  html: string
}

export interface TelegramPreview {
  parseMode: 'HTML'
  text: string
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function headline(e: AlertEvent): string {
  const verb = e.kind === 'take_profit' ? 'reached take-profit' : 'hit stop-loss'
  return e.ticker + ' ' + verb + ' ' + formatPct(e.bandPercent, e.bandPercent % 1 === 0 ? 0 : 1) + ' from cost basis'
}

export function renderEmailAlert(e: AlertEvent): EmailPreview {
  const kind = e.kind === 'take_profit' ? 'Take-profit' : 'Stop-loss'
  const lines = [
    headline(e),
    '',
    'Position: ' + e.ticker + (e.broker ? ' (' + e.broker + ')' : '') + ' · ' + formatShares(e.shares) + ' shares',
    'Avg cost basis: ' + formatMoney(e.avgCost),
    'Trigger (' + kind + ' ' + formatPct(e.bandPercent, e.bandPercent % 1 === 0 ? 0 : 1) + '): ' + formatMoney(e.triggerPrice),
    'Current price: ' + formatMoney(e.price),
    'Unrealized P&L: ' + (e.pnlUsd >= 0 ? '+' : '-') + formatMoney(Math.abs(e.pnlUsd)) + ' (' + formatPct(e.pnlPct) + ')',
    '',
    'Fired: ' + new Date(e.firedAt).toUTCString() + (e.simulated ? ' · SIMULATED TEST' : ''),
    '',
    'BasisPing — alerts vs. what you actually paid. Not investment advice.',
  ]
  const color = e.kind === 'take_profit' ? '#059669' : '#e11d48'
  const html = '<div style="font-family:Inter,Arial,sans-serif;max-width:520px;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden">'
    + '<div style="background:' + color + ';color:#fff;padding:14px 18px;font-weight:600">' + esc(headline(e)) + (e.simulated ? ' <span style="opacity:.8;font-weight:400">· simulated</span>' : '') + '</div>'
    + '<table style="width:100%;border-collapse:collapse;font-size:14px;color:#0f172a">'
    + row('Position', esc(e.ticker) + (e.broker ? ' · ' + esc(e.broker) : '') + ' · ' + formatShares(e.shares) + ' sh')
    + row('Avg cost basis', formatMoney(e.avgCost))
    + row('Trigger price', formatMoney(e.triggerPrice))
    + row('Current price', formatMoney(e.price))
    + row('Unrealized P&amp;L', (e.pnlUsd >= 0 ? '+' : '-') + formatMoney(Math.abs(e.pnlUsd)) + ' (' + formatPct(e.pnlPct) + ')')
    + '</table><div style="padding:10px 18px;font-size:12px;color:#64748b">BasisPing · Not investment advice.</div></div>'
  return {
    from: 'BasisPing Alerts <alerts@basisping.example>',
    subject: (e.simulated ? '[TEST] ' : '') + '[BasisPing] ' + headline(e),
    text: lines.join('\n'),
    html,
  }
}

function row(k: string, v: string) {
  return '<tr><td style="padding:8px 18px;color:#64748b;border-top:1px solid #f1f5f9">' + k + '</td><td style="padding:8px 18px;text-align:right;font-variant-numeric:tabular-nums;border-top:1px solid #f1f5f9">' + v + '</td></tr>'
}

export function renderTelegramAlert(e: AlertEvent): TelegramPreview {
  const icon = e.kind === 'take_profit' ? '🟢' : '🔴'
  const pct = (n: number) => formatPct(n, n % 1 === 0 ? 0 : 1)
  const text = [
    (e.simulated ? '<b>[TEST]</b> ' : '') + icon + ' <b>' + esc(headline(e)) + '</b>',
    '',
    '<b>' + esc(e.ticker) + '</b>' + (e.broker ? ' · ' + esc(e.broker) : '') + ' · ' + formatShares(e.shares) + ' sh',
    'Cost basis: <code>' + formatMoney(e.avgCost) + '</code>',
    'Trigger ' + pct(e.bandPercent) + ': <code>' + formatMoney(e.triggerPrice) + '</code>',
    'Price now: <code>' + formatMoney(e.price) + '</code>',
    'P&amp;L: <b>' + (e.pnlUsd >= 0 ? '+' : '-') + formatMoney(Math.abs(e.pnlUsd)) + ' (' + formatPct(e.pnlPct) + ')</b>',
  ].join('\n')
  return { parseMode: 'HTML', text }
}
