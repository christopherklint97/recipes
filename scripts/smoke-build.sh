#!/usr/bin/env bash
# Smoke test of the production server output (.output, from `bun run build`) as the container
# runs it: migrations on a throwaway DB, then the health endpoint, SSR of the login page, the
# auth redirect, a login and an authenticated SSR page (route loaders call server functions).
# Usage: bun run build && scripts/smoke-build.sh
set -euo pipefail
cd "$(dirname "$0")/.."

[ -f .output/server/index.mjs ] || { echo "smoke: no .output; run bun run build first" >&2; exit 1; }

tmp=$(mktemp -d)
port=${SMOKE_PORT:-3999}
base="http://127.0.0.1:$port"
password=$(head -c 18 /dev/urandom | base64)
export NODE_ENV=production PORT=$port HOST=127.0.0.1 DATABASE_URL="$tmp/smoke.db"
export AUTH_USERNAME=smoke AUTH_SECRET=$(head -c 48 /dev/urandom | base64)
AUTH_PASSWORD_HASH=$(bun scripts/hash-password.ts "$password")
export AUTH_PASSWORD_HASH

fail() {
	echo "smoke: FAIL: $*" >&2
	[ -f "$tmp/server.log" ] && tail -40 "$tmp/server.log" >&2
	exit 1
}

bun scripts/migrate.ts >/dev/null
bun .output/server/index.mjs >"$tmp/server.log" 2>&1 &
pid=$!
trap 'kill $pid 2>/dev/null || true; rm -rf "$tmp"' EXIT

for i in $(seq 1 40); do
	curl -sf --max-time 2 "$base/api/health" >/dev/null && break
	kill -0 $pid 2>/dev/null || fail "server exited"
	[ "$i" = 40 ] && fail "no healthy response from /api/health"
	sleep 0.5
done
echo "ok   /api/health"

code=$(curl -s -o "$tmp/login.html" -w '%{http_code}' "$base/login")
[ "$code" = 200 ] || fail "/login returned $code"
grep -q '<title>Recipes</title>' "$tmp/login.html" || fail "/login is not server-rendered"
echo "ok   /login SSR"

loc=$(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' "$base/week")
case "$loc" in 30?\ */login*) ;; *) fail "/week without a session: expected a redirect to /login, got $loc" ;; esac
echo "ok   /week redirects to /login"

code=$(curl -s -o /dev/null -w '%{http_code}' -X POST -F username=smoke -F password=wrong "$base/api/auth/login")
[ "$code" = 401 ] || fail "wrong password returned $code"
echo "ok   wrong password rejected"

cookie=$(curl -s -D - -o /dev/null -X POST -F username=smoke -F "password=$password" "$base/api/auth/login" |
	tr -d '\r' | sed -n 's/^[Ss]et-[Cc]ookie: \(recipes_session=[^;]*\).*/\1/p')
[ -n "$cookie" ] || fail "login did not set a session cookie"
echo "ok   login"

code=$(curl -s -o "$tmp/week.html" -w '%{http_code}' -H "Cookie: $cookie" "$base/week")
[ "$code" = 200 ] || fail "/week with a session returned $code"
grep -q '<html' "$tmp/week.html" || fail "/week is not server-rendered"
echo "ok   /week SSR with a session"

echo "smoke: all checks passed"
