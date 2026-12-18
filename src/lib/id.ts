export function uid(prefix = 'id'): string {
  const r = globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36)
  return prefix + '-' + r.slice(0, 12)
}
