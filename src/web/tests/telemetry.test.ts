import { describe, expect, it, vi } from 'vitest'
import { redactAttributes, redactSql, redactText } from '../../shared/src/redact'
import { isIgnoredPath, redactLogs, redactSpans, startTelemetry } from '@ilag/shared/telemetry'

// Telemetry must not show who was looked up, what was searched for or who is asking.

describe('redactText', () => {
  it.each([
    ['/sok.json?q=kari+nordmann', '/sok.json'],
    ['https://ilag.no/api/brukere/oauth/entra/callback?code=abc&state=d', 'https://ilag.no/api/brukere/oauth/entra/callback'],
    ['CMS 500 on /team?where[name][equals]=Kari', 'CMS 500 on /team'],
    ['/folk/42', '/folk/[id]'],
    ['GET /api/personer/42?depth=2', 'GET /api/personer/[id]'],
    ['/admin/collections/brukere/7', '/admin/collections/brukere/[id]'],
    ['/api/media/file/kari-nordmann.jpg', '/api/media/file/[name]'],
    ['No user kari.nordmann@digdir.no', 'No user [email]'],
    ['Failed query: select $1\nparams: Kari,\n42\n    at run (a.js:1)', 'Failed query: select $1\nparams: [removed]\n    at run (a.js:1)'],
    ['Key (email)=(kari) already exists.', 'Key (email)=([removed]) already exists.'],
    ['invalid input syntax for type integer: "kari"', 'invalid input syntax for type integer: [removed]'],
  ])('cleans %j', (text, expected) => {
    expect(redactText(text)).toBe(expected)
  })

  it.each(['/organisering/team/42', '/api/brukere/me', '/folk', 'Why? Nobody knows.'])('keeps %j', (text) => {
    expect(redactText(text)).toBe(text)
  })
})

it('removes text literals from SQL', () => {
  expect(redactSql(`select "a" from "b" where "c" = 'O''Hara' and "d" = $1`)).toBe(
    `select "a" from "b" where "c" = '?' and "d" = $1`,
  )
})

it('drops who is asking, and cleans nested errors in logs', () => {
  const attributes = {
    'client.address': '10.0.0.1',
    'user_agent.original': 'Firefox',
    'url.query': 'q=kari',
    'http.response.status_code': 200,
    err: { message: 'Not found: kari@digdir.no', params: ['Kari'], cause: { detail: 'Key (name)=(Kari)', code: '23505' } },
  }
  redactAttributes(attributes)
  expect(attributes).toEqual({
    'http.response.status_code': 200,
    err: { message: 'Not found: [email]', cause: { code: '23505' } },
  })
})

it('cleans a span with its name, events and status', () => {
  const span = {
    name: 'GET /folk/42',
    attributes: { 'url.full': 'http://cms/api/personer/42?depth=1' },
    events: [{ attributes: { 'exception.message': 'kari@digdir.no' } }, {}],
    status: { code: 2, message: 'on /sok.json?q=kari' },
  }
  redactSpans.onEnd(span as never)
  expect(span).toEqual({
    name: 'GET /folk/[id]',
    attributes: { 'url.full': 'http://cms/api/personer/[id]' },
    events: [{ attributes: { 'exception.message': '[email]' } }, {}],
    status: { code: 2, message: 'on /sok.json' },
  })
})

it('sends only warnings and errors as logs', () => {
  const onEmit = vi.fn()
  const logs = redactLogs({ onEmit, forceFlush: vi.fn(), shutdown: vi.fn() })
  const record = (severityNumber: number) => ({
    severityNumber,
    body: 'Hi kari@digdir.no',
    attributes: {},
    setBody(body: string) {
      this.body = body
    },
  })
  logs.onEmit(record(9) as never)
  expect(onEmit).not.toHaveBeenCalled()
  logs.onEmit(record(13) as never)
  expect(onEmit.mock.calls[0]![0].body).toBe('Hi [email]')
})

it('leaves out health checks and static files', () => {
  for (const path of ['/health', '/api/health?x=1', '/_astro/a.js', '/_next/static/a.js']) expect(isIgnoredPath(path)).toBe(true)
  for (const path of ['/', '/healthy', '/api/team']) expect(isIgnoredPath(path)).toBe(false)
})

it('does nothing without a collector', () => {
  expect(startTelemetry({ env: {} })).toBeUndefined()
})
