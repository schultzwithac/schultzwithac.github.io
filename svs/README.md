# SvS league archive

Static pages under /svs/. Current data is from user-supplied Yahoo results, weeks 1–13 of 2026, and Dec 8 projections for Week 14. `data.js` contains aligned owner, weekly score and matchup arrays; `site.js` computes tables. The championship ledger includes the owner-reported 2012 ESPN season. All pages use noindex, which is not access control. For future issues, add season/week directories and link from index; retain archived snapshots when updating season data.

2026 settings confirmed December 3: six playoff teams, no divisions/reseeding; tied playoff games use regular-season head-to-head record. The site is public even though Yahoo is private. Do not commit raw Yahoo exports or manager contact details.

The league menu is shared across all static pages. Edit `tools/sync-nav.py`, then run `python svs/tools/sync-nav.py` from the repository root and commit the generated HTML. Use `python svs/tools/sync-nav.py --check` before publishing new pages. List each published issue in HQ’s Dispatches section before running the generator. It sends the main Dispatch link directly to the newest listed season/week and adds older issues at the bottom of that dispatch; its ‘On this page’ links pick up the Past dispatches heading automatically. HQ retains the full archive.
