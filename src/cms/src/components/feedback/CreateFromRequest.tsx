'use client'

import { Button, Link, useConfig, useDocumentInfo, useFormFields, useFormModified } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import React, { useState } from 'react'

import type { Created } from '@/feedback/createFromRequest'

const CREATABLE_STATUSES = ['ny', 'under-arbeid']

// The button on a «nytt team» or «nytt verktøy» report that creates what it
// asks for (TB-07, TB-08). The server decides who may; the button only
// creates from the saved report, so it waits for unsaved changes.
export function CreateFromRequest() {
  const router = useRouter()
  const { id } = useDocumentInfo()
  const {
    config: {
      routes: { admin: adminRoute, api: apiRoute },
      serverURL,
    },
  } = useConfig()
  const modified = useFormModified()
  const category = useFormFields(([fields]) => fields.category?.value)
  const savedStatus = useFormFields(([fields]) => fields.status?.initialValue)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [created, setCreated] = useState<Created>()

  const isTeam = category === 'nytt-team'
  const what = isTeam ? 'teamet' : 'verktøyet'

  if (created) {
    return (
      <div className="field-type" style={{ marginBottom: 'var(--base)' }}>
        <p>{isTeam ? 'Teamet er opprettet.' : 'Verktøyet er opprettet.'}</p>
        <Link href={`${adminRoute}/collections/${created.collection}/${created.id}`}>Åpne {what}</Link>
      </div>
    )
  }
  if (!id || !CREATABLE_STATUSES.includes(String(savedStatus))) return null

  const create = async () => {
    setBusy(true)
    setError(undefined)
    try {
      const response = await fetch(`${serverURL}${apiRoute}/tilbakemeldinger/${id}/opprett`, {
        method: 'POST',
        credentials: 'include',
      })
      const body = await response.json().catch(() => undefined)
      if (!response.ok) throw new Error(body?.message ?? `Noe gikk galt (${response.status}).`)
      setCreated(body as Created)
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="field-type" style={{ marginBottom: 'var(--base)' }}>
      <Button buttonStyle="primary" size="medium" margin={false} disabled={busy || modified} onClick={create}>
        {isTeam ? 'Opprett team' : 'Opprett verktøy'}
      </Button>
      <p className="field-description">
        {modified
          ? 'Lagre endringene i meldingen før du oppretter.'
          : `Oppretter ${what} fra meldingen slik den er lagret, og setter status til Rettet.`}
      </p>
      {error && (
        <p role="alert" style={{ color: 'var(--theme-error-500)' }}>
          {error}
        </p>
      )}
    </div>
  )
}
