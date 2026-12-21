// Our messages under the fields instead of the browser's, which still does
// the checking. See FieldError.astro.

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement

export const MESSAGE = '[data-field-error]'

const messageOf = (field: Element) =>
  field.closest('ds-field, fieldset')?.querySelector<HTMLElement>(`:scope > ${MESSAGE}`)

export const watchForm = (form: HTMLFormElement) => {
  form.addEventListener(
    'invalid',
    (event) => {
      event.preventDefault()
      const field = event.target as Field
      const message = messageOf(field)
      if (message) {
        message.textContent = (field.validity.valueMissing ? message.dataset.missing : message.dataset.invalid) ?? ''
        message.hidden = false
      }
      // The browser checks the fields in order: the first wrong one gets focus.
      if (field === [...form.elements].find((el) => (el as Field).validity?.valid === false)) field.focus()
    },
    true,
  )
  // Away as soon as the field is right, but no new message while typing.
  const recheck = (event: Event) => {
    const message = messageOf(event.target as Field)
    if (message && (event.target as Field).validity.valid) message.hidden = true
  }
  form.addEventListener('input', recheck)
  form.addEventListener('change', recheck)
}
