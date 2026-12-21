import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { Window } from 'happy-dom'
import { describe, expect, it } from 'vitest'

import FieldError from '../src/components/FieldError.astro'
import { watchForm } from '../src/lib/fieldErrors'

const message = async (props: Record<string, unknown>) => {
  const container = await AstroContainer.create()
  return container.renderToString(FieldError, { props })
}

// A form with a text field, an e-mail field and a group of choices, each with its message.
const setup = async () => {
  const { document } = new Window()
  document.body.innerHTML = `
    <form>
      <fieldset>
        <legend>Hva gjelder det?</legend>
        <label><input type="radio" name="kind" value="a" required /> A</label>
        <label><input type="radio" name="kind" value="b" required /> B</label>
        ${await message({ missing: 'Velg hva det gjelder.' })}
      </fieldset>
      <ds-field>
        <label for="text">Tekst</label>
        <textarea id="text" required></textarea>
        ${await message({ missing: 'Skriv noe.' })}
      </ds-field>
      <ds-field>
        <label for="email">E-post</label>
        <input id="email" type="email" />
        ${await message({ missing: 'Skriv e-post.', invalid: 'Skriv en gyldig e-post.' })}
      </ds-field>
      <button type="submit">Send</button>
    </form>`
  const form = document.querySelector('form')! as unknown as HTMLFormElement
  watchForm(form)
  const sent: Event[] = []
  form.addEventListener('submit', (event) => sent.push(event))
  const submit = () => {
    const event = new document.defaultView!.SubmitEvent('submit', { cancelable: true }) as unknown as Event
    form.dispatchEvent(event)
    return event
  }
  const shown = () =>
    [...form.querySelectorAll<HTMLElement>('[data-field-error]')].filter((m) => !m.hidden).map((m) => m.textContent)
  const el = <T extends Element>(selector: string) => form.querySelector(selector) as unknown as T
  return { document, form, sent, submit, shown, el }
}

describe('field error', () => {
  it('is hidden and empty until something is wrong, with the messages ready', async () => {
    const html = await message({ missing: 'Skriv noe.', invalid: 'Feil form.' })

    expect(html).toContain('class="ds-validation-message"')
    expect(html).toContain('data-field="validation"')
    expect(html).toContain('data-missing="Skriv noe."')
    expect(html).toContain('data-invalid="Feil form."')
    expect(html).toMatch(/<p[^>]*hidden[^>]*><\/p>/)
  })

  it('shows an error from the server from the start', async () => {
    const html = await message({ error: 'Beskriv kort hva som er feil.' })

    expect(html).not.toMatch(/<p[^>]*hidden/)
    expect(html).toContain('>Beskriv kort hva som er feil.</p>')
  })

  it('leaves the button enabled and the checking to the script, not the browser', async () => {
    const { form, el } = await setup()

    expect(form.noValidate).toBe(true)
    expect(el<HTMLButtonElement>('button').disabled).toBe(false)
  })

  it('shows a message under each empty field when the form is sent, and stops it', async () => {
    const { submit, shown, sent } = await setup()

    const event = submit()

    expect(event.defaultPrevented).toBe(true)
    expect(sent).toHaveLength(0)
    expect(shown()).toEqual(['Velg hva det gjelder.', 'Skriv noe.'])
  })

  it('moves focus to the first field that is wrong', async () => {
    const { document, submit, el } = await setup()
    el<HTMLInputElement>('input[value="a"]').checked = true

    submit()

    expect(document.activeElement).toBe(el('textarea'))
  })

  it('counts spaces alone as empty, as the server does', async () => {
    const { submit, shown, el } = await setup()
    el<HTMLInputElement>('input[value="b"]').checked = true
    el<HTMLTextAreaElement>('textarea').value = '   '

    submit()

    expect(shown()).toEqual(['Skriv noe.'])
  })

  it('says when a value has the wrong form', async () => {
    const { submit, shown, el } = await setup()
    el<HTMLInputElement>('input[value="b"]').checked = true
    el<HTMLTextAreaElement>('textarea').value = 'Hei'
    el<HTMLInputElement>('#email').value = 'ikke-epost'

    submit()

    expect(shown()).toEqual(['Skriv en gyldig e-post.'])
  })

  it('takes a message away as soon as its field is right, and lets a right form through', async () => {
    const { document, submit, shown, sent, el } = await setup()
    submit()

    const text = el<HTMLTextAreaElement>('textarea')
    text.value = 'Hei'
    text.dispatchEvent(new document.defaultView!.Event('input', { bubbles: true }) as unknown as Event)
    expect(shown()).toEqual(['Velg hva det gjelder.'])

    const choice = el<HTMLInputElement>('input[value="a"]')
    choice.checked = true
    choice.dispatchEvent(new document.defaultView!.Event('change', { bubbles: true }) as unknown as Event)
    expect(shown()).toEqual([])

    expect(submit().defaultPrevented).toBe(false)
    expect(sent).toHaveLength(1)
  })
})
