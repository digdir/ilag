# ADR-0017: The break-glass login gets its own page

- **Status:** Proposed
- **Requirements:** NF-02 (log in with Entra ID, Digdir's existing login), NF-12
  (Payload's own email and password login as the fallback when Entra ID doesn't
  work)
- **Related:** [ADR-0001](0001-login-and-sessions.md),
  [ADR-0002](0002-password-login-only-for-break-glass-accounts.md),
  [ADR-0012](0012-silent-login-with-entra-id.md), which this changes in point 5

## Context

Someone who isn't logged in to ilag silently (ADR-0012) lands on `/logg-inn`.
It shows a button, «Logg inn med Entra ID», and below it a fold-out
«Logg inn med e-post og passord». After a failed login, the alert tells them
to log in with email and password instead.

Both get in the way of ordinary users:

- Most people at Digdir don't know that «Entra ID» is the account they use for
  their PC, Teams and Outlook.
- The email and password form only works for the one break-glass account the
  administrators share (ADR-0002). For everyone else it is a dead end, and the
  alert sends them straight to it when they are already stuck.

ADR-0012 says, in point 5, that the login page shows itself after a failed
login and on a password login so that the email and password form is always
reachable from `/logg-inn`. Moving the form changes that point.

## Options

- **A page of its own, `/logg-inn/reserve` (chosen).** Not linked from
  `/logg-inn`. The administrators bookmark it, and the runbook names it next
  to where the password is kept.
- **Payload's `/admin/login`, and no form in the frontend.** Less code, and the
  admin panel already has its own login page. But it only logs administrators
  in to the frontend if the session cookie is shared between the CMS and the
  frontend, and it loses the frontend's own rate limit that ADR-0002 asks for.
- **A small link at the bottom of `/logg-inn`**, «Reserveinnlogging for
  administratorer». Easy to find in a hurry, but every user still sees an
  option that isn't for them.

## Decision

1. **`/logg-inn` offers only the login providers**, with no email and password
   form, when at least one provider is configured. The button names the
   account the way people know it: the Entra ID provider's label becomes
   «Digdir-bruker», so the button reads «Logg inn med Digdir-bruker». The
   admin panel's button changes with it.
2. **The email and password form moves to `/logg-inn/reserve`**, headed
   «Reserveinnlogging for administratorer». It comes back to the page in
   `redirect`, as the form does today, and is where ADR-0002's rate limit and
   logging of password logins apply in the frontend. It never tries a silent
   login, so it works while Entra ID is down.
3. **Nothing on `/logg-inn` links to it.** Hiding the address isn't what keeps
   it safe: ADR-0002 makes Payload refuse a password login for every account
   that isn't marked as a break-glass account. It is hidden so ordinary users
   aren't offered something they can't use.
4. **Help goes to operations.** `/logg-inn` says which account to use, and
   both the page and the alert after a failed login tell people who can't log
   in to contact drift@digdir.no, instead of pointing them to the password
   form.
5. **Without any provider configured**, as in local development and the
   end-to-end tests, `/logg-inn` still shows the email and password form,
   since there is nothing else to log in with.

This replaces point 5 of ADR-0012: after a failed login, `/logg-inn` shows
itself with the provider button and the alert, and the form is reachable at
`/logg-inn/reserve`. The rest of ADR-0012 is unchanged.

## Consequences

- Ordinary users see one way in, named after the account they already have.
- During an Entra ID outage, administrators have to know the address of the
  break-glass page. It goes in the runbook with the password, and in the
  README.
- When a silent login can't be answered at all, for example because Entra ID
  is down, users see the alert and the contact address, not the form
  (ADR-0012's consequences said the form).
- There are three login pages: `/logg-inn` for everyone, `/logg-inn/reserve`
  for the break-glass account, and `/admin/login` in the CMS, which keeps both
  its button and its form.
- The page is only as safe as ADR-0002's restrictions. Until they are built,
  any user with a password can log in on it, as on `/logg-inn` today.
- When this is accepted, ADR-0012's status notes that its point 5 is replaced
  by this record.
