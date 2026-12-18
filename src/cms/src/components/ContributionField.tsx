'use client'

import { TextField, useConfig } from '@payloadcms/ui'
import type { TextFieldClientProps } from 'payload'
import React, { useEffect, useId, useRef, useState } from 'react'

// The field for what a member contributes to the team with (RO-08): a plain
// text field that suggests the texts other memberships already have, read
// from /api/teammedlemskap/bidrag. The browser lists the suggestions that
// match what is typed, and anything else can still be written.
export function ContributionField(props: TextFieldClientProps) {
  const {
    config: {
      routes: { api: apiRoute },
      serverURL,
    },
  } = useConfig()
  const listId = useId()
  const inputRef = useRef<HTMLInputElement>(null!)
  const [suggestions, setSuggestions] = useState<string[]>([])

  useEffect(() => {
    const controller = new AbortController()
    fetch(`${serverURL}${apiRoute}/teammedlemskap/bidrag`, { credentials: 'include', signal: controller.signal })
      .then((response) => (response.ok ? response.json() : { values: [] }))
      .then(({ values }: { values: string[] }) => setSuggestions(values))
      .catch(() => {
        // Without suggestions the field is an ordinary text field.
      })
    return () => controller.abort()
  }, [serverURL, apiRoute])

  // TextField has no prop for the input's `list`, so it is set on the input.
  useEffect(() => {
    inputRef.current?.setAttribute('list', listId)
  }, [listId])

  return (
    <>
      <TextField {...props} inputRef={inputRef} />
      <datalist id={listId}>
        {suggestions.map((value) => (
          <option key={value} value={value} />
        ))}
      </datalist>
    </>
  )
}
