import { spawn } from 'node:child_process'
const port = 9334
const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--remote-debugging-port=' + port, '--user-data-dir=/tmp/bp-chrome2', 'about:blank'], { stdio: 'ignore' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let targets
for (let i = 0; i < 40; i++) { try { targets = await (await fetch('http://127.0.0.1:' + port + '/json')).json(); break } catch { await sleep(250) } }
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl)
await new Promise((r) => (ws.onopen = r))
let id = 0; const pending = new Map(); const errors = []
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id) } if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.text) }
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) })
const ev = async (e) => (await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result?.result?.value
await send('Page.enable'); await send('Runtime.enable')
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
const fs = await import('node:fs')
const shot = async (n, full) => { const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: !!full }); fs.writeFileSync('/workspace/basisping/previews/' + n, Buffer.from(r.result.data, 'base64')) }
const click = (t) => ev("(() => { const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===" + JSON.stringify(t) + "); if(!b) return 'missing'; b.click(); return 'ok' })()")
const base = 'http://localhost:4173'
await send('Page.navigate', { url: base + '/' }); await sleep(1200)
await ev('localStorage.clear()')
await send('Page.navigate', { url: base + '/pricing' }); await sleep(300)
await send('Page.navigate', { url: base + '/' }); await sleep(1000)
console.log('direct /pricing status path:', await ev('location.pathname + " | " + document.title'))
await ev("document.getElementById('pricing').scrollIntoView()"); await sleep(600)
await shot('landing-pricing.png')
console.log('waitlist', await click('Join the Pro waitlist')); await sleep(400)
await ev("(() => { const i=document.querySelector('input[type=email]'); const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(i,'tester@example.com'); i.dispatchEvent(new Event('input',{bubbles:true})) })()")
await sleep(200)
console.log('submit', await click('Join waitlist')); await sleep(400)
console.log('waitlist stored:', await ev("JSON.parse(localStorage.getItem('basisping:state:v1')).state.waitlist.length"))
await shot('waitlist-modal.png')

await send('Page.navigate', { url: base + '/app' }); await sleep(1200)
console.log('app path renders dashboard:', await ev("document.body.innerText.includes('Add position')"))
console.log('import csv', await click('Import broker CSV')); await sleep(300)
for (const b of ['Moomoo', 'Robinhood', 'IBKR', 'Generic']) {
  console.log('sample', b, await click(b)); await sleep(300)
  console.log('  detected:', await ev("[...document.querySelectorAll('span')].map(s=>s.textContent).find(t=>t.startsWith('Detected'))"))
  const btn = await ev("[...document.querySelectorAll('button')].map(b=>b.textContent.trim()).find(t=>t.startsWith('Import ') && t.endsWith('position(s)'))")
  console.log('  ', btn, await click(btn)); await sleep(500)
}
console.log('rows:', await ev("document.querySelectorAll('tbody tr').length"), 'plan:', await ev("document.body.innerText.match(/Positions\\n(\\d+)/)?.[1]"))
await ev("window.scrollTo(0,0)"); await sleep(300)
await click('Import broker CSV'); await sleep(300); await ev('window.scrollTo(0,0)'); await shot('csv-import.png')
// JSON export content check
console.log('export json positions:', await ev("JSON.parse(localStorage.getItem('basisping:state:v1')).state.positions.map(p=>p.ticker+'@'+p.broker).join(',')"))
// duplicate suppression check: run alert check twice
await click('Run alert check'); await sleep(300)
const h1 = await ev("[...document.querySelectorAll('span')].map(s=>s.textContent).find(t=>/event\\(s\\)/.test(t))")
await click('Run alert check'); await sleep(300)
const h2 = await ev("[...document.querySelectorAll('span')].map(s=>s.textContent).find(t=>/event\\(s\\)/.test(t))")
console.log('history after check1/check2:', h1, h2, await ev("[...document.querySelectorAll('p')].map(p=>p.textContent).find(t=>t.startsWith('Alert check'))"))
console.log('errors', JSON.stringify(errors))
ws.close(); chrome.kill()
