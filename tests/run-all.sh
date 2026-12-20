#!/usr/bin/env bash
# Runs every browser suite against a local copy of the app (wrangler dev + local KV, never the live site).
# Usage (from the repo root or tests/):  bash tests/run-all.sh
# Needs Node and Microsoft Edge (or set PW_CHANNEL=chrome). First run installs the dev tools into tests/node_modules.
set -u
cd "$(dirname "$0")"
TESTS="$PWD"; ROOT="$(cd .. && pwd)"; STATE="$TESTS/.state"; PORT=8787
[ -d node_modules/playwright-core ] || npm install --no-audit --no-fund >/dev/null
WR="$TESTS/node_modules/.bin/wrangler"

PID=
stop() { if [ -n "$PID" ]; then kill "$PID" 2>/dev/null; wait "$PID" 2>/dev/null; PID=; fi; }
start() { # fresh local KV seeded with tests/seed.json (food items etc. — see calories.mjs)
  stop; rm -rf "$STATE"
  (cd "$ROOT" && "$WR" kv key put --binding EZ_DATA "ez-life-style:state:v5" --path "$TESTS/seed.json" --local --persist-to "$STATE" >/dev/null 2>&1)
  (cd "$ROOT" && exec "$WR" dev --port $PORT --ip 127.0.0.1 --persist-to "$STATE" >"$STATE.log" 2>&1) & PID=$!
  for _ in $(seq 1 90); do curl -s -o /dev/null "http://127.0.0.1:$PORT/" && return 0; sleep 1; done
  echo "server did not start (see tests/.state.log)"; exit 1
}
trap stop EXIT

fail=0
for suite in calories logs regress; do
  start
  echo "== $suite"
  node "$suite.mjs" | tee "$STATE.$suite.out" | grep -E "^FAIL|^PASS [0-9]|^JS errors"
  grep -q "^FAIL" "$STATE.$suite.out" && fail=1
  grep -q "^JS errors: none" "$STATE.$suite.out" || fail=1
done
exit $fail
