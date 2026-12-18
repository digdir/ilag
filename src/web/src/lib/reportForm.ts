import { PayloadSDKError } from '@ilag/shared'

import { FEEDBACK_SENT } from './feedback'

// Receives a form from a ReportDialog, such as a new team (TB-07) or tool
// (TB-08). The page has no form of its own: a GET goes back to `back`, and so
// does a sent report, where the footer thanks for it. Otherwise the page shows
// the error, which the dialog shows in its place.

/** The posted form's values. */
export type ReportFields = {
  /** A text field, trimmed; empty if it is missing. */
  text: (field: string) => string
  /** The IDs posted under a field, such as the people picked or a chosen type. */
  ids: (field: string) => number[]
  /** Every value posted under a field, such as the chips picked. */
  texts: (field: string) => string[]
}

export type ReportResult = { redirect: string; status: 302 | 303 } | { error: string; status: number }

/**
 * Reads the form and hands it to `send`, which returns what is missing
 * without sending anything, or sends it to the CMS as the visitor.
 */
export async function receiveReport(
  request: Request,
  back: string,
  send: (fields: ReportFields) => Promise<string | void>,
): Promise<ReportResult> {
  if (request.method !== 'POST') return { redirect: back, status: 302 }
  const form = await request.formData()
  const fields: ReportFields = {
    text: (field) => String(form.get(field) ?? '').trim(),
    ids: (field) => form.getAll(field).flatMap((value) => (/^\d+$/.test(String(value)) ? [Number(value)] : [])),
    texts: (field) => form.getAll(field).map(String),
  }
  try {
    const missing = await send(fields)
    if (missing) return { error: missing, status: 400 }
    return { redirect: `${back}?${FEEDBACK_SENT}`, status: 303 }
  } catch (e) {
    if (!(e instanceof PayloadSDKError)) throw e
    return { error: 'Meldingen ble ikke sendt. Prøv igjen om litt.', status: e.status >= 500 ? 502 : 400 }
  }
}
