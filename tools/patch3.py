p='src/pages/Landing.tsx'
s=open(p).read()
s=s.replace('<div className="grid gap-5 p-5 md:grid-cols-[0.95fr_1.15fr]">','<div className="space-y-4 p-5">')
s=s.replace('<div className="grid grid-cols-2 gap-3">\n          <Field label="Ticker">','<div className="grid grid-cols-3 gap-3">\n          <Field label="Ticker">')
s=s.replace('<div className="mt-4 space-y-2 text-sm">','<div className="mt-4 grid gap-2 text-sm sm:grid-cols-2">')
open(p,'w').write(s)
