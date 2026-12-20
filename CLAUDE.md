# EZ LIFE STYLE TRACKER

## Workflow rule
After every completed change, run all tests, then git add -A, commit with a clear message, and git push automatically. Never ask the user to run commands.

After every change: test, commit, git push, then deploy with `npx wrangler deploy` (if push doesn't auto-deploy), and verify the live site.

## Notes
- Run all tests: `bash tests/run-all.sh` (installs test tools into `tests/node_modules` on first use; runs every suite against a local `wrangler dev` copy, never the live site). Exit code 0 = all suites passed with no JS errors.
- `git push` to `main` auto-deploys via Cloudflare Workers Builds (https://ez-athlete.raydiusyt.workers.dev); the build result appears as the "Workers Builds: ez-athlete" check on the commit (public GitHub API: `repos/RayEz0/ez-athlete/commits/<sha>/check-runs`). Local `wrangler` is not logged in, so `npx wrangler deploy` only works after `wrangler login`. Bump the service worker cache version in `sw.js` when app files change, and confirm the live `sw.js` shows the new version after pushing.
