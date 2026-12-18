p='src/components/AlertSimulator.tsx'
s=open(p).read()
a='''          <div className="mt-3 mb-1 text-[11px] font-medium uppercase tracking-wide text-slate-400">Email</div>'''
b='''          <div className="mt-3 mb-1 text-[11px] font-medium uppercase tracking-wide text-slate-400">Telegram</div>'''
assert a in s and b in s
s=s.replace(a,'<>\n'+a).replace(b,'<>\n'+b)
# close fragments: email block ends before telegram label; telegram block ends before card end
i=s.index('<>\n'+a)
j=s.index('<>\n'+b)
seg=s[i:j]
k=seg.rstrip().rfind(')}')
seg=seg[:k]+')}\n          </>'+seg[k+2:]
s=s[:i]+seg+s[j:]
j=s.index('<>\n'+b)
rest=s[j:]
k=rest.find(')}\n')
rest=rest[:k]+')}\n          </>'+rest[k+2:]
s=s[:j]+rest
open(p,'w').write(s)
