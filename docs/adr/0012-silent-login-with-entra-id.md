# ADR-0012: Silent login with Entra ID

- **Status:** Accepted (2026-12-18); point 5 replaced by [ADR-0017](0017-break-glass-login-on-its-own-page.md)
- **Requirements:** NF-02 (log in with Entra ID, Digdir's existing login), NF-11
  (nothing without logging in), NF-12 (Payload's own email and password login
  as the fallback when Entra ID doesn't work)
- **Related:** [ADR-0001](0001-login-and-sessions.md),
  [ADR-0002](0002-password-login-only-for-break-glass-accounts.md)

## Context

[ADR-0001](0001-login-and-sessions.md) sends everyone without a session to
`/logg-inn`, where they press «Logg inn med Entra ID». Nearly everyone at
Digdir is already signed in to Microsoft, in the browser or through the
device's own sign-in, so Entra ID sends them straight back without asking
anything. The button is a click that decides nothing, at the first visit and
again every time the 8-hour session runs out.

The login page still has jobs the button hides: the email and password form
when Entra ID doesn't work (NF-12), and a way out that stays out after logging
out.

## Options

- **The middleware sends people straight to Entra ID**, instead of to
  `/logg-inn`. Someone not signed in to Microsoft lands on Microsoft's login
  page. When Entra ID is down, people see Microsoft's error instead of the
  email and password form, so the fallback is hard to find.
- **The login page tries Entra ID silently first (chosen).** It sends people
  to Entra ID with `prompt=none`, the OpenID Connect way of saying «don't show
  anything». Someone signed in comes back logged in. Anyone else gets an error
  back from Entra ID instead of a login screen, and is sent to the login page
  as today.
- **A proxy in front of the site**, such as Azure App Service authentication.
  Rejected in ADR-0001 for the login as a whole, for the same reasons.

## Decision

1. **The login page tries first.** When the CMS lists a provider marked
   `silent` (Entra ID), a `GET /logg-inn` redirects to
   `/api/brukere/oauth/<provider>/login?redirect=…&silent`. The CMS adds
   `prompt=none` to the authorization request.
2. **«You have to sign in» is not a failure.** When the provider answers a
   silent login with `login_required`, `interaction_required`,
   `consent_required` or `account_selection_required`, and the state matches,
   the callback sends the user to `/logg-inn?redirect=…` without the «login
   failed» alert. Any other error is a failed login, as before.
3. **No loops.** Before redirecting, the login page sets the cookie
   `ilag-stille-innlogging` for 60 seconds on `/logg-inn`. While it is there,
   the login page shows itself instead of trying again. This covers the
   answers above and a session cookie that doesn't stick.
4. **Logging out stays logged out.** `/logg-ut` sets `ilag-utlogget` until the
   browser closes. While it is there, the login page doesn't try silently. The
   middleware removes it at the first request with a session, however that
   session was made.
5. **The login page shows itself after a failed login** (`?feil`) and on a
   password login (`POST`), so the email and password form (NF-12) is always
   reachable.
6. **Data endpoints answer 401.** Scripts fetch `/sok.json` and can't follow a
   redirect to Entra ID, so without a session it answers 401 instead of
   redirecting to the login page.

## Consequences

- People signed in to Microsoft never see the login page, also when the
  session expires after 8 hours. ADR-0001's session length and revocation are
  unchanged.
- Someone signed in with more than one Microsoft account may get
  `account_selection_required`, and presses the button as before.
- After logging out, someone who closes and reopens the browser is logged in
  silently again. Logging out of ilag still doesn't log anyone out of
  Microsoft (ADR-0001).
- A silent login that Entra ID can't answer at all, for example because it is
  down, shows the «login failed» alert and the email and password form.
- The admin panel's own login page, `/admin/login`, keeps its button.
- Ansattporten (NF-13, an alternative to Entra ID) is not tried silently
  unless it is marked `silent` in `src/cms/src/auth/providers.ts`.
