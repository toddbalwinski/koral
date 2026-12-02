import { describe, expect, it } from 'vitest'
import vercelJson from '/vercel.json?raw'
import netlify from '/public/_headers?raw'

// Vercel (vercel.json) and Netlify (public/_headers) must send the same security headers.
// npm run e2e serves the app with vercel.json's, so a page that breaks the policy fails there.

const vercel = JSON.parse(vercelJson) as {
  headers: { source: string; headers: { key: string; value: string }[] }[]
}

describe('security headers', () => {
  const all = vercel.headers.find((h) => h.source === '/(.*)')!.headers

  it('sends a Content-Security-Policy with no inline or eval scripts', () => {
    const csp = all.find((h) => h.key === 'Content-Security-Policy')?.value ?? ''
    expect(csp).toContain("script-src 'self';")
    expect(csp).toContain("frame-ancestors 'none'")
    expect(csp).not.toMatch(/unsafe-eval|script-src[^;]*unsafe-inline/)
  })

  it('matches between Vercel and Netlify', () => {
    for (const { key, value } of all) expect(netlify).toContain(`  ${key}: ${value}\n`)
  })
})
