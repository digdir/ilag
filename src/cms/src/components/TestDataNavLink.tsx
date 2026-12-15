'use client'

import { Link, NavGroup } from '@payloadcms/ui'
import { usePathname } from 'next/navigation'
import React from 'react'

// The Testdata page's link in the navigation, made like Payload's own.
export function TestDataNavLink({ group, href, label }: { group: string; href: string; label: string }) {
  const active = usePathname() === href
  const content = (
    <>
      {active && <div className="nav__link-indicator" />}
      <span className="nav__link-label">{label}</span>
    </>
  )
  return (
    <NavGroup label={group}>
      {active ? (
        <div className="nav__link" id="nav-testdata">
          {content}
        </div>
      ) : (
        <Link className="nav__link" href={href} id="nav-testdata" prefetch={false}>
          {content}
        </Link>
      )}
    </NavGroup>
  )
}
