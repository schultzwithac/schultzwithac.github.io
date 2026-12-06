# SvS league archive

Static pages under /svs/. Current data is from user-supplied Yahoo screenshots, weeks 1–12 of 2026, and projections for weeks 13–14. `data.js` contains aligned owner, weekly score and matchup arrays; `site.js` computes tables. The championship ledger includes the owner-reported 2012 ESPN season. Seat recipients and photos are not yet supplied. All pages use noindex, which is not access control. For future issues, add season/week directories and link from index; retain archived snapshots when updating season data.

2026 settings confirmed December 3: six playoff teams, no divisions/reseeding; tied playoff games use regular-season head-to-head record. The site is public even though Yahoo is private. Do not commit raw Yahoo exports or manager contact details.

The league menu is shared across all static pages. Edit `tools/sync-nav.py`, then run `python svs/tools/sync-nav.py` from the repository root and commit the generated HTML. Use `python svs/tools/sync-nav.py --check` before publishing new pages. Dispatch links to the HQ section rather than requiring a weekly navigation rewrite.
