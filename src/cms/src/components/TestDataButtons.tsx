'use client'

import { Button } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import React, { useState } from 'react'

// The Testdata widget's buttons, and what the last run did.
export function TestDataButtons({ apiRoute, en }: { apiRoute: string; en: boolean }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ log: string[]; failed?: boolean }>()

  const run = async (action: 'seed' | 'clear') => {
    if (action === 'clear' && !window.confirm(en ? 'Remove the test data?' : 'Fjerne testdataene?')) return
    setBusy(true)
    setResult(undefined)
    try {
      const response = await fetch(`${apiRoute}/testdata/${action}`, { method: 'POST', credentials: 'include' })
      const body = (await response.json()) as { log?: string[]; message?: string; failed?: boolean }
      setResult({ log: body.log ?? [body.message ?? response.statusText], failed: !response.ok })
    } catch (error) {
      setResult({ log: [String(error)], failed: true })
    } finally {
      setBusy(false)
      router.refresh()
    }
  }

  return (
    <div>
      <div style={{ display: 'flex', gap: 'var(--base)' }}>
        <Button buttonStyle="primary" disabled={busy} margin={false} onClick={() => run('seed')}>
          {en ? 'Add test data' : 'Legg inn testdata'}
        </Button>
        <Button buttonStyle="secondary" disabled={busy} margin={false} onClick={() => run('clear')}>
          {en ? 'Remove test data' : 'Fjern testdata'}
        </Button>
      </div>
      {busy && <p style={{ marginTop: 'var(--base)' }}>{en ? 'Working…' : 'Jobber …'}</p>}
      {result && (
        <div role="status" style={{ marginTop: 'var(--base)' }}>
          <p>
            <strong>
              {result.failed
                ? en
                  ? 'It stopped with an error:'
                  : 'Det stoppet med en feil:'
                : en
                  ? 'Done:'
                  : 'Ferdig:'}
            </strong>
          </p>
          <pre style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{result.log.join('\n')}</pre>
        </div>
      )}
    </div>
  )
}
