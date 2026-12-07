import { describe, it, expect } from 'vitest'
import { parseHash, hashFor, deriveSlug, mergeApps, appTabsFor, effectiveAppTab, defaultAppTab, appModeOf, modeHomeTab, operatorRecordHash, parseOperatorRecord, parseConnectorSetup, type AppEntry } from './nav'

describe('parseHash', () => {
  it('defaults to dashboard for empty/`#`/`#/`', () => {
    expect(parseHash('')).toEqual({ view: 'dashboard', param: null, tab: null, settingsTab: null })
    expect(parseHash('#')).toEqual({ view: 'dashboard', param: null, tab: null, settingsTab: null })
    expect(parseHash('#/')).toEqual({ view: 'dashboard', param: null, tab: null, settingsTab: null })
    expect(parseHash('#/dashboard')).toEqual({ view: 'dashboard', param: null, tab: null, settingsTab: null })
  })

  it('parses an app-detail route with its slug param', () => {
    expect(parseHash('#/apps/interns')).toEqual({ view: 'app-detail', param: 'interns', tab: null, settingsTab: null })
    expect(parseHash('#/apps/my-cool-app')).toEqual({ view: 'app-detail', param: 'my-cool-app', tab: null, settingsTab: null })
  })

  it('parses an app-detail route with a deep-linked tab', () => {
    expect(parseHash('#/apps/interns/research')).toEqual({ view: 'app-detail', param: 'interns', tab: 'research', settingsTab: null })
    expect(parseHash('#/apps/interns/data')).toEqual({ view: 'app-detail', param: 'interns', tab: 'data', settingsTab: null })
    expect(parseHash('#/apps/interns/control')).toEqual({ view: 'app-detail', param: 'interns', tab: 'control', settingsTab: null })
    expect(parseHash('#/apps/interns/settings')).toEqual({ view: 'app-detail', param: 'interns', tab: 'settings', settingsTab: null })
    expect(parseHash('#/apps/interns/server')).toEqual({ view: 'app-detail', param: 'interns', tab: 'server', settingsTab: null })
  })

  it('parses settings subtabs for app-detail settings routes', () => {
    expect(parseHash('#/apps/interns/settings/access')).toEqual({
      view: 'app-detail',
      param: 'interns',
      tab: 'settings',
      settingsTab: 'access',
    })
  })

  it('maps the old settings/data route to the top-level data tab', () => {
    expect(parseHash('#/apps/interns/settings/data')).toEqual({
      view: 'app-detail',
      param: 'interns',
      tab: 'data',
      settingsTab: null,
    })
  })

  it('ignores an unrecognized tab segment (tab: null)', () => {
    expect(parseHash('#/apps/interns/bogus')).toEqual({ view: 'app-detail', param: 'interns', tab: null, settingsTab: null })
  })

  it('ignores unrecognized settings subtab segments', () => {
    expect(parseHash('#/apps/interns/settings/bogus')).toEqual({
      view: 'app-detail',
      param: 'interns',
      tab: 'settings',
      settingsTab: null,
    })
    expect(parseHash('#/apps/interns/build/data')).toEqual({
      view: 'app-detail',
      param: 'interns',
      tab: 'build',
      settingsTab: null,
    })
  })

  it('treats a bare `apps/` (no slug) as dashboard, not a broken app-detail', () => {
    expect(parseHash('#/apps/')).toEqual({ view: 'dashboard', param: null, tab: null, settingsTab: null })
  })

  it('parses known top-level views', () => {
    for (const v of ['publish', 'payouts', 'services', 'admin', 'profile', 'ui-library', 'provision', 'directory'] as const) {
      expect(parseHash(`#/${v}`)).toEqual({ view: v, param: null, tab: null, settingsTab: null })
    }
  })

  it('falls back to dashboard for the retired subscription view', () => {
    expect(parseHash('#/subscription')).toEqual({ view: 'dashboard', param: null, tab: null, settingsTab: null })
  })

  it('falls back to dashboard for unknown routes', () => {
    expect(parseHash('#/totally-unknown')).toEqual({ view: 'dashboard', param: null, tab: null, settingsTab: null })
  })
})

describe('hashFor', () => {
  it('is the inverse of parseHash', () => {
    expect(hashFor('dashboard')).toBe('#/')
    expect(hashFor('publish')).toBe('#/publish')
    expect(hashFor('provision')).toBe('#/provision')
    expect(hashFor('app-detail', 'interns')).toBe('#/apps/interns')
  })

  it('appends the tab for app-detail routes that carry one', () => {
    expect(hashFor('app-detail', 'interns', 'control')).toBe('#/apps/interns/control')
    expect(hashFor('app-detail', 'interns', 'data')).toBe('#/apps/interns/data')
    expect(hashFor('app-detail', 'interns', 'server')).toBe('#/apps/interns/server')
    expect(hashFor('app-detail', 'interns', null)).toBe('#/apps/interns')
    // a tab without a param is meaningless — no app route, no tab
    expect(hashFor('dashboard', null, 'control')).toBe('#/')
  })

  it('appends settings subtabs for app-detail settings routes', () => {
    expect(hashFor('app-detail', 'interns', 'settings', 'access')).toBe('#/apps/interns/settings/access')
    expect(hashFor('app-detail', 'interns', 'build', 'access')).toBe('#/apps/interns/build')
  })

  it('round-trips a parsed app-detail route (with + without tab)', () => {
    const bare = parseHash('#/apps/foo-bar')
    expect(hashFor(bare.view, bare.param, bare.tab)).toBe('#/apps/foo-bar')
    const tabbed = parseHash('#/apps/foo-bar/research')
    expect(hashFor(tabbed.view, tabbed.param, tabbed.tab)).toBe('#/apps/foo-bar/research')
    const subtabbed = parseHash('#/apps/foo-bar/settings/access')
    expect(hashFor(subtabbed.view, subtabbed.param, subtabbed.tab, subtabbed.settingsTab)).toBe('#/apps/foo-bar/settings/access')
  })

  it('app-detail without a param falls back to the bare view (no slug)', () => {
    // Doesn't occur in practice (app-detail always carries a slug); documents the edge.
    expect(hashFor('app-detail', null)).toBe('#/app-detail')
  })
})

describe('deriveSlug', () => {
  it('lowercases and hyphenates', () => {
    expect(deriveSlug('My Cool App')).toBe('my-cool-app')
    expect(deriveSlug('Hello, World!')).toBe('hello-world')
  })

  it('trims leading/trailing separators', () => {
    expect(deriveSlug('  spaced  ')).toBe('spaced')
    expect(deriveSlug('---dashes---')).toBe('dashes')
  })

  it('prefixes `app-` when it would start with a non-letter', () => {
    expect(deriveSlug('123 game')).toBe('app-123-game')
  })

  it('returns empty string when there is nothing usable', () => {
    expect(deriveSlug('!!!')).toBe('')
    expect(deriveSlug('   ')).toBe('')
  })

  it('caps length at 56 chars', () => {
    expect(deriveSlug('a'.repeat(100)).length).toBe(56)
  })
})

describe('mergeApps', () => {
  const app = (id: string, createdAt: string): AppEntry => ({ id, name: id, createdAt })

  it('marks published apps and flags those that also have an agent team', () => {
    const merged = mergeApps(
      [app('alpha', '2026-01-01T00:00:00.000Z')],
      [{ slug: 'alpha', name: 'Alpha', createdAt: 0 }],
    )
    expect(merged).toHaveLength(1)
    expect(merged[0]).toMatchObject({ id: 'alpha', published: true, hasAgentTeam: true })
  })

  it('adds project-only (unpublished) entries from agent-teams projects', () => {
    const merged = mergeApps([], [{ slug: 'beta', name: 'Beta', createdAt: 1_700_000_000_000 }])
    expect(merged).toHaveLength(1)
    expect(merged[0]).toMatchObject({ id: 'beta', name: 'Beta', published: false, hasAgentTeam: true })
    expect(merged[0]!.createdAt).toBe(new Date(1_700_000_000_000).toISOString())
  })

  it('dedupes by id (a published app is not duplicated by its project)', () => {
    const merged = mergeApps(
      [app('gamma', '2026-02-01T00:00:00.000Z')],
      [{ slug: 'gamma', name: 'Gamma', createdAt: 0 }, { slug: 'delta', name: 'Delta', createdAt: 0 }],
    )
    expect(merged.map((a) => a.id).sort()).toEqual(['delta', 'gamma'])
  })

  it('sorts newest-first by createdAt', () => {
    const merged = mergeApps(
      [app('old', '2025-01-01T00:00:00.000Z'), app('new', '2026-01-01T00:00:00.000Z')],
      [],
    )
    expect(merged.map((a) => a.id)).toEqual(['new', 'old'])
  })

  it('a published app without a matching project has hasAgentTeam=false', () => {
    const merged = mergeApps([app('solo', '2026-01-01T00:00:00.000Z')], [])
    expect(merged[0]).toMatchObject({ published: true, hasAgentTeam: false })
  })
})

describe('operator tab (#240)', () => {
  const base: AppEntry = { id: 'stash', name: 'Stash', createdAt: '2026-01-01T00:00:00.000Z' }
  const keys = (app: AppEntry | undefined) => appTabsFor(app).map((t) => t.key)

  it('deep-links to #/apps/<slug>/operator and back', () => {
    expect(parseHash('#/apps/stash/operator')).toEqual({ view: 'app-detail', param: 'stash', tab: 'operator', settingsTab: null })
    expect(hashFor('app-detail', 'stash', 'operator')).toBe('#/apps/stash/operator')
  })

  it('is offered only when the backend admitted the caller — never inferred from the team role (platform#297)', () => {
    expect(keys({ ...base, teamRole: 'owner' })).not.toContain('operator') // probe not answered yet
    expect(appTabsFor({ ...base, teamRole: 'owner' }, 'refused').map((t) => t.key)).not.toContain('operator')
    for (const teamRole of ['owner', 'admin', 'viewer', null, undefined]) {
      expect(appTabsFor({ ...base, teamRole }, 'allowed').map((t) => t.key), String(teamRole)).toContain('operator')
    }
    expect(appTabsFor(undefined, 'allowed').map((t) => t.key)).toContain('operator') // a deep link to an app outside the list
  })

  it('an app the caller only administers offers the operator view alone, and only once admitted', () => {
    const admin: AppEntry = { ...base, adminOnly: true }
    expect(appTabsFor(admin, 'allowed').map((t) => t.key)).toEqual(['operator'])
    expect(appTabsFor(admin, 'unknown')).toEqual([])
    expect(appTabsFor(admin, 'refused')).toEqual([])
    expect(effectiveAppTab(admin, 'build')).toBe('operator')
    expect(effectiveAppTab({ ...base, teamRole: 'owner' }, 'build')).toBe('build')
  })

  it('mergeApps adds administered apps after owner/team apps, which win on the same id', () => {
    const merged = mergeApps(
      [{ ...base, teamRole: 'owner' }],
      [],
      [{ id: 'stash', name: 'Dup', createdAt: base.createdAt }, { id: 'clinic', name: 'Clinic', createdAt: '2026-02-01T00:00:00.000Z' }],
    )
    expect(merged.find((a) => a.id === 'stash')).toMatchObject({ teamRole: 'owner' })
    expect(merged.find((a) => a.id === 'stash')?.adminOnly).toBeUndefined()
    expect(merged.find((a) => a.id === 'clinic')).toMatchObject({ adminOnly: true, published: true })
  })
})

describe('operator record deep links (#240)', () => {
  it('round-trips resource and key, escaping both', () => {
    const hash = operatorRecordHash('stash', 'members', 'a/b c#?')
    expect(hash).toBe('#/apps/stash/operator/members/a%2Fb%20c%23%3F')
    expect(parseOperatorRecord(hash)).toEqual({ resourceId: 'members', key: 'a/b c#?' })
    // The app route still lands on the operator tab.
    expect(parseHash(hash)).toMatchObject({ view: 'app-detail', param: 'stash', tab: 'operator' })
  })

  it('is null for any other route or a malformed escape', () => {
    for (const h of ['#/apps/stash/operator', '#/apps/stash/operator/members', '#/apps/stash/build/members/u1', '#/apps/stash/operator/members/u1/extra', '#/profile', '#/apps/stash/operator/members/%E0%A4%A']) {
      expect(parseOperatorRecord(h), h).toBeNull()
    }
  })
})

describe('connector setup landing (platform#258)', () => {
  const hash = '#/connectors/github/setup?installation_id=5&setup_action=install&state=s.t&code=c0de'
  it('routes to the connector-setup view', () => {
    expect(parseHash(hash)).toEqual({ view: 'connector-setup', param: null, tab: null, settingsTab: null })
  })
  it('extracts the params GitHub returned', () => {
    expect(parseConnectorSetup(hash)).toEqual({ installation_id: '5', setup_action: 'install', state: 's.t', code: 'c0de' })
    expect(parseConnectorSetup('#/connectors/github/setup')).toEqual({})
  })
})

describe('Operate | Develop workspace modes (console#18)', () => {
  const app: AppEntry = { id: 'rideshare', name: 'Rideshare', createdAt: '2026-01-01T00:00:00.000Z', published: true }
  const keys = (mode: 'operate' | 'develop') => appTabsFor(app, 'allowed', mode).map((t) => t.key)

  it('an app opens on the operator view, the metrics when refused, Build before it is published', () => {
    expect(defaultAppTab(app, 'allowed')).toBe('operator')
    expect(defaultAppTab(app, 'unknown')).toBe('operator') // the operator view shows Loading until the probe answers
    expect(defaultAppTab(app, 'refused')).toBe('analytics')
    expect(defaultAppTab({ ...app, published: false }, 'refused')).toBe('build')
    expect(defaultAppTab({ ...app, adminOnly: true }, 'unknown')).toBe('operator')
    expect(parseHash('#/apps/rideshare').tab).toBeNull()
  })

  it('each mode shows only its own tabs, Settings in both', () => {
    expect(keys('operate')).toEqual(['operator', 'analytics', 'logs', 'enquiries', 'promoters', 'spending', 'settings'])
    expect(keys('develop')).toEqual(['build', 'research', 'data', 'test', 'control', 'server', 'contributions', 'style', 'settings'])
    expect(appTabsFor({ ...app, adminOnly: true }, 'allowed', 'develop').map((t) => t.key)).toEqual(['operator'])
  })

  it('a deep-linked tab selects its mode; a mode switch lands on its first tab', () => {
    expect(appModeOf('research')).toBe('develop')
    expect(appModeOf('analytics')).toBe('operate')
    expect(appModeOf('settings')).toBeNull()
    expect(modeHomeTab('develop', 'allowed')).toBe('build')
    expect(modeHomeTab('operate', 'allowed')).toBe('operator')
    expect(modeHomeTab('operate', 'refused')).toBe('analytics')
  })
})
