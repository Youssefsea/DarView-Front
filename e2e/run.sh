#!/usr/bin/env bash
# Starts the dev mock API + the production Next server, runs one e2e script, stops both.
# usage: bash e2e/run.sh e2e/flow.mjs   (run `npm run build` first)
cd "$(dirname "$0")/.."
pkill -f 'next start' 2>/dev/null; pkill -f 'node server.mjs' 2>/dev/null; sleep 0.5
(cd tools/mock-api && PORT=4000 node server.mjs >/tmp/mock.log 2>&1) & M=$!
npx next start -p 3000 >/tmp/web.log 2>&1 & W=$!
for i in $(seq 1 40); do curl -sf localhost:3000 >/dev/null && curl -sf localhost:4000/api/v1/health >/dev/null && break; sleep 0.5; done
node "$@"; CODE=$?
kill $M $W 2>/dev/null; pkill -f 'next start' 2>/dev/null; pkill -f 'node server.mjs' 2>/dev/null; wait 2>/dev/null; exit $CODE
