# EZ LIFE STYLE TRACKER

## Workflow rule
After every completed change, run all tests, then git add -A, commit with a clear message, and git push automatically. Never ask the user to run commands.

## Notes
- Run all tests: `bash tests/run-all.sh` (installs test tools into `tests/node_modules` on first use; runs every suite against a local `wrangler dev` copy, never the live site). Exit code 0 = all suites passed with no JS errors.
- `git push` to `main` deploys to Cloudflare (https://ez-athlete.raydiusyt.workers.dev). Bump the service worker cache version in `sw.js` when app files change, and confirm the live `sw.js` shows the new version after pushing.
