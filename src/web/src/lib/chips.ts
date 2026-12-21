// Enter on a chip chooses it, as Space does, instead of sending the form.
export const chooseOnEnter = (event: KeyboardEvent) => {
  const input = event.target as HTMLInputElement | null
  if (event.key !== 'Enter' || !input?.matches?.('.ds-chip > input')) return
  event.preventDefault()
  input.click()
}
