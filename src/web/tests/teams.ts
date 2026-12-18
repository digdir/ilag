// Teams as the CMS returns them, members included, for the team page tests.

const membership = (id: number, fullName: string, roles: string[], person = {}, contributesToTeamWith: string | null = null) => ({
  id,
  contributesToTeamWith,
  person: { id: 100 + id, fullName, active: true, ...person },
  // The seeded roles' codes are their names in lower case.
  roles: roles.map((name, i) => ({ id: i + 1, name, code: name.toLowerCase() })),
})

export const skjemabygger = {
  id: 7,
  name: 'Team Skjemabygger',
  description: 'Utvikler og forvalter verktøyet for å lage digitale skjema.',
  teamType: { id: 1, name: 'Produktteam' },
  // In the order they were chosen, not the styringsfundament's.
  userGroups: ['naeringslivet', 'innbyggarar'],
  tools: [
    { id: 4, name: 'OKR', toolType: 'metode' },
    { id: 1, name: 'Figma', toolType: 'verktoy' },
  ],
  links: [
    { id: 'a1', label: '#team-skjemabygger på Slack', url: 'https://digdir.slack.com/archives/C0000000', type: 'kommunikasjon' },
    { id: 'a2', label: 'Kildekoden på GitHub', url: 'https://github.com/digdir/skjemabygger', type: 'kodelager' },
    { id: 'a3', label: 'Tavla vår i Miro', url: 'https://miro.com/app/board/eksempel' },
    { id: 'a4', label: 'Designsystemet på GitHub', url: 'https://github.com/digdir/designsystemet', type: 'kodelager' },
  ],
  members: {
    docs: [
      membership(1, 'Magnus Johansen', ['Teameier'], {
        location: { id: 1, name: 'Leikanger' },
        units: [{ id: 1, name: 'Organisasjonslæring' }],
      }),
      membership(2, 'Emma Kristiansen', ['Teamleder', 'Produkteier'], {}, 'Frontendutvikler'),
      // Has left Digdir, but is still registered in the team.
      membership(3, 'Ida Haugen', ['Teammedlem'], { active: false }),
    ],
  },
}

export const nettverk = {
  id: 8,
  name: 'Fagnettverk for universell utforming',
  description: null,
  teamType: { id: 5, name: 'Fagnettverk' },
  userGroups: ['interne'],
  members: { docs: [] },
}

export const teamTypes = {
  docs: [
    { id: 5, name: 'Fagnettverk' },
    { id: 1, name: 'Produktteam' },
  ],
}

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

// What a logged-in visitor's request carries.
export const cookie = 'payload-token=visitor-token'
