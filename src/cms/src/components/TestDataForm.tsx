'use client'

import { Button, CheckboxInput, useStepNav } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import React, { useEffect, useState } from 'react'

import type { TestDataRun } from '@/seed/endpoints'
import { withDependents, withNeeds } from '@/seed/parts'

export interface PartRow {
  key: string
  label: string
  status: string
  needs: string[]
}

// Calls the test data API. An answer that isn't JSON, such as a gateway's
// error page, becomes an error with its text.
const call = async (url: string, init?: RequestInit) => {
  const response = await fetch(url, { credentials: 'include', ...init })
  const text = await response.text()
  let body: { run?: TestDataRun | null; message?: string } | undefined
  try {
    body = JSON.parse(text)
  } catch {
    body = undefined
  }
  if (!response.ok || !body) throw new Error(body?.message ?? `${response.status} ${text.slice(0, 200)}`)
  return body.run ?? undefined
}

// The Testdata page's checkboxes and buttons, and how the latest run went.
export function TestDataForm({
  apiRoute,
  en,
  rows,
  title,
}: {
  apiRoute: string
  en: boolean
  rows: PartRow[]
  title: string
}) {
  const router = useRouter()
  const { setStepNav } = useStepNav()
  const [chosen, setChosen] = useState<string[]>([])
  const [run, setRun] = useState<TestDataRun>()
  const [error, setError] = useState<string>()
  const busy = run?.status === 'running'

  useEffect(() => setStepNav([{ label: title }]), [setStepNav, title])

  // A run started before the page was opened, still going.
  useEffect(() => {
    call(`${apiRoute}/testdata/status`)
      .then((latest) => latest?.status === 'running' && setRun(latest))
      .catch(() => {})
  }, [apiRoute])

  // Follows a run until it is finished; a failed check is tried again.
  useEffect(() => {
    if (!busy) return
    const timer = setInterval(async () => {
      const latest = await call(`${apiRoute}/testdata/status`).catch(() => undefined)
      if (!latest) return
      setRun(latest)
      if (latest.status !== 'running') router.refresh()
    }, 1500)
    return () => clearInterval(timer)
  }, [apiRoute, busy, router])

  const labels = (keys: string[]) => rows.filter((r) => keys.includes(r.key)).map((r) => r.label)
  const extra = (keys: string[]) => labels(keys.filter((k) => !chosen.includes(k)))
  const alsoAdded = extra(withNeeds(chosen))
  const alsoRemoved = extra(withDependents(chosen))

  const toggle = (key: string) => setChosen((c) => (c.includes(key) ? c.filter((k) => k !== key) : [...c, key]))

  const start = async (action: 'seed' | 'clear') => {
    if (action === 'clear') {
      const all = labels(withDependents(chosen)).join(', ')
      if (!window.confirm(en ? `Remove the test data in: ${all}?` : `Fjerne testdataene i: ${all}?`)) return
    }
    setError(undefined)
    setRun(undefined)
    try {
      setRun(
        await call(`${apiRoute}/testdata/${action}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ parts: chosen }),
        }),
      )
    } catch (e) {
      setRun(undefined)
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  const gap = { marginBottom: 'var(--base)' }
  return (
    <div style={{ maxWidth: '45rem' }}>
      <div style={{ display: 'flex', gap: 'var(--base)', ...gap }}>
        <Button buttonStyle="pill" size="small" margin={false} onClick={() => setChosen(rows.map((r) => r.key))}>
          {en ? 'Select all' : 'Velg alle'}
        </Button>
        <Button buttonStyle="pill" size="small" margin={false} onClick={() => setChosen([])}>
          {en ? 'Select none' : 'Velg ingen'}
        </Button>
      </div>
      <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 calc(var(--base) * 1.5)' }}>
        {rows.map((row) => (
          <li key={row.key} style={{ marginBottom: 'calc(var(--base) / 2)' }}>
            <CheckboxInput
              id={`testdata-${row.key}`}
              checked={chosen.includes(row.key)}
              onToggle={() => toggle(row.key)}
              readOnly={busy}
              Label={
                <label htmlFor={`testdata-${row.key}`} style={{ marginLeft: 'calc(var(--base) / 2)' }}>
                  {row.label} <span style={{ color: 'var(--theme-elevation-500)' }}>({row.status})</span>
                </label>
              }
            />
          </li>
        ))}
      </ul>
      {alsoAdded.length > 0 && (
        <p style={gap}>
          {(en ? 'Adding also adds what they need: ' : 'Legger du inn, kommer også det de trenger: ') +
            alsoAdded.join(', ')}
          .
        </p>
      )}
      {alsoRemoved.length > 0 && (
        <p style={gap}>
          {(en ? 'Removing also removes what needs them: ' : 'Fjerner du, forsvinner også det som trenger dem: ') +
            alsoRemoved.join(', ')}
          .
        </p>
      )}
      <div style={{ display: 'flex', gap: 'var(--base)' }}>
        <Button buttonStyle="primary" disabled={busy || !chosen.length} margin={false} onClick={() => start('seed')}>
          {en ? 'Add test data' : 'Legg inn testdata'}
        </Button>
        <Button buttonStyle="secondary" disabled={busy || !chosen.length} margin={false} onClick={() => start('clear')}>
          {en ? 'Remove test data' : 'Fjern testdata'}
        </Button>
      </div>
      {(run || error) && (
        <div role="status" style={{ marginTop: 'var(--base)' }}>
          <p>
            <strong>
              {error
                ? en
                  ? 'Could not start:'
                  : 'Kunne ikke starte:'
                : {
                    running: en ? 'Working…' : 'Jobber …',
                    done: en ? 'Done:' : 'Ferdig:',
                    failed: en ? 'It stopped with an error:' : 'Det stoppet med en feil:',
                  }[run!.status]}
            </strong>
          </p>
          <pre style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{error ?? run!.log.join('\n')}</pre>
        </div>
      )}
    </div>
  )
}
