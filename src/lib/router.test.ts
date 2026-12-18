import { describe, expect, it } from 'vitest'
import { basePath, hrefFor, routeFromLocation } from './router'

describe('routeFromLocation', () => {
  const cases: [string, string, string, string][] = [
    // [base, pathname, hash, expected]
    ['/', '/', '', '/'],
    ['/', '/app', '', '/app'],
    ['/', '/', '#/app', '/app'],
    ['/', '/', '#pricing', '/'],
    ['./', '/basisping/', '', '/'],
    ['./', '/basisping/', '#/app', '/app'],
    ['./', '/basisping/', '#/app/', '/app'],
    ['./', '/basisping/app', '', '/app'],
    ['./', '/basisping/index.html', '#/app', '/app'],
    ['./', '/basisping/', '#calculator', '/'],
    ['/basisping/', '/basisping/', '', '/'],
    ['/basisping/', '/basisping/', '#/app', '/app'],
    ['/basisping/', '/basisping/app', '', '/app'],
    ['/basisping/', '/basisping/', '#/unknown', '/'],
  ]
  it.each(cases)('base=%s path=%s hash=%s -> %s', (base, pathname, hash, expected) => {
    expect(routeFromLocation({ pathname, hash }, base)).toBe(expected)
  })
})

describe('basePath / hrefFor', () => {
  it('derives the app root from a relative base', () => {
    expect(basePath('./', '/basisping/')).toBe('/basisping/')
    expect(basePath('./', '/basisping/app')).toBe('/basisping/')
    expect(basePath('./', '/')).toBe('/')
  })
  it('uses an absolute base as-is', () => {
    expect(basePath('/basisping/', '/basisping/app')).toBe('/basisping/')
    expect(basePath('/basisping', '/')).toBe('/basisping/')
  })
  it('builds subpath-safe hrefs', () => {
    expect(hrefFor('/', '/basisping/', '/basisping/')).toBe('/basisping/')
    expect(hrefFor('/app', '/basisping/', '/basisping/')).toBe('/basisping/#/app')
    expect(hrefFor('/app', './', '/basisping/')).toBe('/basisping/#/app')
    expect(hrefFor('/', './', '/')).toBe('/')
  })
})
