# Releases, hosting credits and outages

## What publishes, and what does not
- The site is on Netlify and is **not** linked to GitHub. A push, a pull request or a merge publishes nothing there. Only the deploy command at the end of a release does.
- The API is on Railway and follows `main`: every merge to `main` restarts it. So merge only a combined, tested release.
- GitHub Actions uses no Netlify credits.

## Credits (Netlify, read in its documentation on 2026-12-31)
| Use | Credits |
|---|---|
| Production deploy | 15 each; a failed deploy or a rollback costs nothing |
| Deploy preview | 0 |
| Bandwidth | 20 per GB |
| Web requests | 2 per 10,000 |

The plan gives 1,000 credits a month and they do not roll over; bought packs do. At zero every project of the team is paused. In December 2026, 66 deploys used 990 credits.

Rule: one combined release at a time, at most 8 a month (120 credits). An urgent fix of a security, data or financial error may go alone, with its reason in `PROGRESS.md`.

## Warnings
- Netlify itself writes at 50, 75 and 100 %. Other limits (70/85/95 %) cannot be set there, and its documentation names no address to read the balance by program. The balance is read by hand in *Usage & billing* before a release.
- Automatic refill is off by default and stays off unless the owner decides otherwise.
- `.github/workflows/uptime.yml` asks the site, the API and the Shopify page every half hour and opens one issue while something is down.

## When something is down
1. `bash scripts/uptime_check.sh` says which part does not answer.
2. The site only: open Netlify *Usage & billing*. "Site not available" means the credits are used up.
3. The API only: look at the last Railway deploy, then roll back to the commit named in `PROGRESS.md`.
4. After a release: Netlify's previous deploy can be published again from the *Deploys* page without credits; the API goes back by reverting the merge.
5. `bash scripts/release_site.sh --check <commit>` confirms that site and API run the same version.
