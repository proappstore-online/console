# Creator Console

Multi-tenant admin portal for ProAppStore creators.

- Subdomain: `console.proappstore.online`
- Dev: `pnpm install && pnpm dev`
- Build: `pnpm build`
- Deploy: `git push origin main` (auto-deploys via Cloudflare Pages)

For platform conventions, read
https://proappstore.online/skills.md
before writing or changing anything.

## Checks

CI pins Node 22 and pnpm 10.30.3; `.nvmrc` selects Node 22 for reproducibility
(`engines >=22` is only a minimum). On `ivochkinama` use `/opt/homebrew/opt/node@22/bin`;
Node 26 produces unrelated localStorage test failures. Run before committing:

```bash
pnpm install --frozen-lockfile
pnpm typecheck                                   # tsc -b
pnpm --filter @console/web test --reporter=dot   # Vitest suite (src)
pnpm build                                       # production build
```

Root `pnpm test` only typechecks; run the web suite explicitly. E2E is the separate
`pnpm --filter @console/web test:e2e` (Playwright: public smoke against production
plus flows against the local build with a synthetic fake API; auth-gated production
flows are not covered).

## Delivery mode

**Straight to `main`. No branches, no pull requests.** Declared 2026-08-16.

Commit directly to `main` and push. Do not run `git checkout -b`, `git switch -c`, or `gh pr create`.
If you find yourself on a non-`main` branch, stop and report it. A push to `main` deploys the console
to production through Cloudflare Pages. `.github/workflows/pw.yml` runs Playwright only for pushes that
touch `web/**` or `.github/workflows/pw.yml` itself, or via manual `workflow_dispatch`. A docs-only push
(e.g. `CLAUDE.md`, `README.md`) does not trigger it; do not report Playwright as passed for such a release.
