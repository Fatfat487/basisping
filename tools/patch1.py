p='src/pages/Landing.tsx'
s=open(p).read()
s=s.replace('<div className="grid gap-5 p-5 md:grid-cols-[1.1fr_1fr]">','<div className="grid gap-5 p-5 md:grid-cols-[0.95fr_1.15fr]">')
s=s.replace('<span className="text-xs uppercase tracking-wide text-slate-400">{ticker','<span className="whitespace-nowrap text-xs uppercase tracking-wide text-slate-400">{ticker')
s=s.replace('<div className="mt-1 text-right text-sm text-slate-300">{calc.valid ? (calc.pnl >= 0','<div className="mt-1 text-sm text-slate-300">{calc.valid ? (calc.pnl >= 0')
s=s.replace('<div className="flex items-baseline justify-between">\n            <span className="whitespace-nowrap','<div className="flex items-baseline justify-between gap-2">\n            <span className="whitespace-nowrap')
old_tp='''<div className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2">
              <span className="text-emerald-300">Take-profit {formatPct(tpPct, 0)}</span>
              <span className="font-medium">{calc.valid ? formatMoney(calc.tpPrice) : '—'}</span>
              <span className="text-xs text-slate-400">{calc.tpHit ? 'TRIGGERED' : calc.valid ? formatPct(calc.tpDist.pctFromPrice) + ' away' : ''}</span>
            </div>'''
new_tp='''<div className="rounded-lg bg-white/5 px-3 py-2">
              <div className="flex items-center justify-between gap-2 whitespace-nowrap">
                <span className="text-emerald-300">Take-profit {formatPct(tpPct, 0)}</span>
                <span className="font-medium">{calc.valid ? formatMoney(calc.tpPrice) : '—'}</span>
              </div>
              <div className={'mt-0.5 text-right text-xs ' + (calc.tpHit ? 'font-semibold text-emerald-400' : 'text-slate-400')}>{calc.tpHit ? 'TRIGGERED' : calc.valid ? formatPct(calc.tpDist.pctFromPrice) + ' away' : ''}</div>
            </div>'''
old_sl='''<div className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2">
              <span className="text-rose-300">Stop-loss {formatPct(slPct, 0)}</span>
              <span className="font-medium">{calc.valid ? formatMoney(calc.slPrice) : '—'}</span>
              <span className="text-xs text-slate-400">{calc.slHit ? 'TRIGGERED' : calc.valid ? formatPct(calc.slDist.pctFromPrice) + ' away' : ''}</span>
            </div>'''
new_sl='''<div className="rounded-lg bg-white/5 px-3 py-2">
              <div className="flex items-center justify-between gap-2 whitespace-nowrap">
                <span className="text-rose-300">Stop-loss {formatPct(slPct, 0)}</span>
                <span className="font-medium">{calc.valid ? formatMoney(calc.slPrice) : '—'}</span>
              </div>
              <div className={'mt-0.5 text-right text-xs ' + (calc.slHit ? 'font-semibold text-rose-400' : 'text-slate-400')}>{calc.slHit ? 'TRIGGERED' : calc.valid ? formatPct(calc.slDist.pctFromPrice) + ' away' : ''}</div>
            </div>'''
assert old_tp in s and old_sl in s
s=s.replace(old_tp,new_tp).replace(old_sl,new_sl)
s=s.replace('<Field label="Avg cost basis / share">','<Field label="Avg cost basis">')
open(p,'w').write(s)

p='src/components/AlertSimulator.tsx'
s=open(p).read()
start=s.index('          <div className="flex rounded-lg border border-slate-200 p-0.5 text-xs">')
end=s.index('</div>\n        </div>', start)+len('</div>')
s=s[:start]+'          <Badge tone="sky">Email + Telegram</Badge>'+s[end:]
s=s.replace("  const [channel, setChannel] = useState<'email' | 'telegram'>('email')\n","")
s=s.replace("{email && channel === 'email' && (","{email && (")
s=s.replace("{tg && channel === 'telegram' && (","{tg && (")
s=s.replace('''          <div className="mt-3 overflow-hidden rounded-lg border border-slate-200 text-xs">''','''          <div className="mt-3 mb-1 text-[11px] font-medium uppercase tracking-wide text-slate-400">Email</div>
          <div className="overflow-hidden rounded-lg border border-slate-200 text-xs">''')
s=s.replace('''          <div className="mt-3 rounded-lg bg-[#d7e8d3] p-3">''','''          <div className="mt-3 mb-1 text-[11px] font-medium uppercase tracking-wide text-slate-400">Telegram</div>
          <div className="rounded-lg bg-[#d7e8d3] p-3">''')
open(p,'w').write(s)
print("patched")
