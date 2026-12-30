'use client'

import { Link, NavGroup } from '@payloadcms/ui'
import { usePathname, useSearchParams } from 'next/navigation'
import React from 'react'

import type { FeedbackLink } from './feedbackLinks'

type NavLink = FeedbackLink & { openLabel: string }

// The links of FeedbackNav, made like Payload's own. Always links, also the
// current one: it leads back to the open feedback from another status.
export function FeedbackNavLinks({ group, links, listURL }: { group: string; links: NavLink[]; listURL: string }) {
  const onList = usePathname() === listURL
  const category = useSearchParams().get('where[category][equals]') ?? undefined

  return (
    <NavGroup label={group}>
      {links.map((link) => {
        const active = onList && link.category === category
        return (
          <Link
            aria-current={active ? 'page' : undefined}
            className="nav__link"
            href={link.href}
            id={`nav-tilbakemeldinger-${link.category ?? 'alle'}`}
            key={link.href}
            prefetch={false}
          >
            {active && <div className="nav__link-indicator" />}
            <span className="nav__link-label">{link.label}</span>
            {link.open ? (
              <span className="feedback-nav-count">
                <span aria-hidden="true">{link.open}</span>
                <span className="feedback-nav-count__text">{link.openLabel}</span>
              </span>
            ) : null}
          </Link>
        )
      })}
    </NavGroup>
  )
}
