'use client'

import { Button, CheckboxInput, useStepNav } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import React, { useEffect, useState } from 'react'

import { withDependents, withNeeds } from '@/seed/parts'

export interface PartRow {
  key: string
  label: string
  status: string
  needs: string[]
}

// The Testdata page's checkboxes and buttons, and what the last run did.
export function TestDataForm({ apiRoute, en, rows, title }: { apiRoute: string; en: boolean; rows: PartRow[]; title: string }) {
  const router = useRouter()
  const { setStepNav } = useStepNav()
  const [chosen, setChosen] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ log: string[]; failed?: boolean }>()

  useEffect(() => setStepNav([{ label: title }]), [setStepNav, title])

  const labels = (keys: string[]) => rows.filter((r) => keys.includes(r.key)).map((r) => r.label)
  const extra = (keys: string[]) => labels(keys.filter((k) => !chosen.includes(k)))
  const alsoAdded = extra(withNeeds(chosen))
  const alsoRemoved = extra(withDependents(chosen))

  const toggle = (key: string) => setChosen((c) => (c.includes(key) ? c.filter((k) => k !== key) : [...c, key]))

  const run = async (action: 'seed' | 'clear') => {
    if (action === 'clear') {
      const all = labels(withDependents(chosen)).join(', ')
      if (!window.confirm(en ? `Remove the test data in: ${all}?` : `Fjerne testdataene i: ${all}?`)) return
    }
    setBusy(true)
    setResult(undefined)
    try {
      const response = await fetch(`${apiRoute}/testdata/${action}`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ parts: chosen }),
      })
      const body = (await response.json()) as { log?: string[]; message?: string; failed?: boolean }
      setResult({ log: body.log ?? [body.message ?? response.statusText], failed: !response.ok })
    } catch (error) {
      setResult({ log: [String(error)], failed: true })
    } finally {
      setBusy(false)
      router.refresh()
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
        <p style={gap}>{(en ? 'Adding also adds what they need: ' : 'Legger du inn, kommer også det de trenger: ') + alsoAdded.join(', ')}.</p>
      )}
      {alsoRemoved.length > 0 && (
        <p style={gap}>{(en ? 'Removing also removes what needs them: ' : 'Fjerner du, forsvinner også det som trenger dem: ') + alsoRemoved.join(', ')}.</p>
      )}
      <div style={{ display: 'flex', gap: 'var(--base)' }}>
        <Button buttonStyle="primary" disabled={busy || !chosen.length} margin={false} onClick={() => run('seed')}>
          {en ? 'Add test data' : 'Legg inn testdata'}
        </Button>
        <Button buttonStyle="secondary" disabled={busy || !chosen.length} margin={false} onClick={() => run('clear')}>
          {en ? 'Remove test data' : 'Fjern testdata'}
        </Button>
      </div>
      {busy && <p style={{ marginTop: 'var(--base)' }}>{en ? 'Working…' : 'Jobber …'}</p>}
      {result && (
        <div role="status" style={{ marginTop: 'var(--base)' }}>
          <p>
            <strong>
              {result.failed ? (en ? 'It stopped with an error:' : 'Det stoppet med en feil:') : en ? 'Done:' : 'Ferdig:'}
            </strong>
          </p>
          <pre style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{result.log.join('\n')}</pre>
        </div>
      )}
    </div>
  )
}
