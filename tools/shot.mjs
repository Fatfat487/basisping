import { spawn } from 'node:child_process'
const port = 9333
const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', `--remote-debugging-port=${port}`, '--user-data-dir=/tmp/bp-chrome', 'about:blank'], { stdio: 'ignore' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let targets
for (let i = 0; i < 40; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break } catch { await sleep(250) } }
const page = targets.find((t) => t.type === 'page')
const ws = new WebSocket(page.webSocketDebuggerUrl)
await new Promise((r) => (ws.onopen = r))
let id = 0; const pending = new Map(); const errors = []
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id) } if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(JSON.stringify(d.params.args)) }
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) })
const evalJs = async (expr) => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value
await send('Runtime.enable'); await send('Page.enable')
const W = Number(process.env.W || 1440), H = Number(process.env.H || 900)
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false })
const fs = await import('node:fs')
async function shot(name, full = false) {
  const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: full })
  fs.writeFileSync('/workspace/basisping/previews/' + name, Buffer.from(r.result.data, 'base64'))
}
const base = 'http://localhost:4173'
const clickText = (txt) => evalJs(`(() => { const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(txt)}); if(!b) return 'missing'; b.click(); return 'ok' })()`)

await send('Page.navigate', { url: base + '/' }); await sleep(1500)
await evalJs('localStorage.clear()')
await send('Page.navigate', { url: base + '/' }); await sleep(1500)
await shot('landing.png')

await send('Page.navigate', { url: base + '/app' }); await sleep(1200)
console.log('load sample', await clickText('Load Sample Portfolio')); await sleep(1200)
await shot('dashboard.png')

// simulator: select NVDA? apply +15% to all
console.log('sim +15', await clickText('+15%')); await sleep(800)

await evalJs(`document.getElementById('alerts').scrollIntoView()`); await sleep(500)
await shot('alerts-simulator.png')
// also capture email variant


console.log('history count text:', await evalJs(`[...document.querySelectorAll('span')].map(s=>s.textContent).filter(t=>/event\\(s\\)/.test(t)).join('|')`))
console.log('positions:', await evalJs(`document.querySelectorAll('tbody tr').length`))
console.log('errors:', JSON.stringify(errors))
ws.close(); chrome.kill()
