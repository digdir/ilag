import { Card } from '@payloadcms/ui'
import React from 'react'

interface Props {
  heading: string
  text: string
  cards: { id: number; href: string; title: string }[]
}

// A dashboard section with one card per thing the user may change, like
// Payload's collection cards. Used by the widgets MyTeams, MyTools and MyUnits.
export function CardList({ heading, text, cards }: Props) {
  return (
    <section style={{ marginBottom: 'calc(var(--base) * 2)' }}>
      <h2 style={{ marginBottom: 'var(--base)' }}>{heading}</h2>
      <p style={{ marginBottom: 'var(--base)' }}>{text}</p>
      <ul
        style={{
          display: 'grid',
          gap: 'var(--base)',
          gridTemplateColumns: 'repeat(auto-fill, minmax(16rem, 1fr))',
          listStyle: 'none',
          margin: 0,
          padding: 0,
        }}
      >
        {cards.map(({ id, href, title }) => (
          <li key={id}>
            <Card href={href} title={title} titleAs="h3" />
          </li>
        ))}
      </ul>
    </section>
  )
}
