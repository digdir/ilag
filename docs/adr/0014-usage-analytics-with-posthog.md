# ADR-0014: Usage analytics with PostHog, cookieless until the visitor accepts

- **Status:** Accepted (2026-12-18)
- **Requirements:** NF-08, NF-09, NF-10
- **Related:** the implementation in its own pull request

## Context

ilag should measure how its pages are used, to improve the content and the
solution (NF-08). Two requirements restrict it, and must ship with it:

- It must not send personal data about other employees, such as the names of
  people the visitor looked up (NF-09).
- When the visitor declines cookies, it must be anonymous and without
  identifiers (NF-10).

The privacy assessment and the employee representatives' part in it (open
question 3 in the specification) are settled for measuring use, in tt02 and
in production. The prototype measured with PostHog, but sent the names of the
colleagues a visitor looked at, and kept tracking after the visitor declined.

ilag's pages are full of names: a person's page has their name as its title,
links to people have their names as text, and some addresses carry text in
their query, such as the page a report is about. Any tool that records page
titles, link texts or full addresses sends those names unless told not to.

tt02 and production run the same images, so a setting that differs between
them has to be read when ilag runs, not when it is built.

## Options

- **PostHog, in its EU region.** The tool the prototype used, with data
  stored in the EU. It can count without cookies or storage in the browser
  (cookieless mode, with a hash made on PostHog's servers), and switch to
  ordinary tracking only when the visitor accepts. It records by default far
  more than ilag may send: page titles, the text and attributes of what was
  clicked, full addresses, session recordings.
- **Another hosted tool**, such as Matomo Cloud or Plausible. Similar
  trade-offs, with no setup to build on from the prototype.
- **Measuring on our own server**, from the Astro middleware's requests. No
  third party and no cookies, but only page views, nothing about what is
  clicked, and the counting, storage and reports would be ours to build.

## Decision

We measure with PostHog in its EU region, from the frontend:

- **Off unless configured.** The frontend loads PostHog only where
  `POSTHOG_KEY` is set, read from the environment when it runs. tt02 and
  production set it in their ConfigMaps, each with its own PostHog project;
  local development and the tests don't.
- **Cookieless until accepted.** PostHog runs with `cookieless_mode:
  'on_reject'` and is opted out by default. Until the visitor accepts, and
  after they decline, it sets no cookies, stores nothing and sends no
  identifier (NF-10). A panel asks on the first visit, and «Måling av bruk»
  in the footer opens it again.
- **No names in events.** Every event passes through a `before_send`
  function that removes the page title and the query and fragment of
  addresses in ilag. Clicks are recorded without the element's text or
  attributes (`mask_all_text`, `mask_all_element_attributes`). Session
  recording, error capture and surveys are off, and ilag never identifies a
  visitor to PostHog (NF-09).

## Consequences

- PostHog shows which pages are used and where people click, by path and
  element, but not what the clicked thing said, nor which person's page was
  seen beyond its ID.
- The PostHog project must allow cookieless events, or PostHog drops
  everything sent before the visitor accepts. It should also discard client
  IP addresses.
- The settings in `src/web/src/lib/analytics.ts` are what keep the data
  clean. New features that put names in page titles or queries are covered;
  ones that put them in a path, or send their own events, have to be checked
  against NF-09.
- Turning it off in an environment is a change to its ConfigMap: an empty
  `POSTHOG_KEY`.
