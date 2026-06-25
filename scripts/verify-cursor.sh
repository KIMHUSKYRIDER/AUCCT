#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

checks=0
failures=0

pass() {
  checks=$((checks + 1))
  echo "  ok: $1"
}

fail() {
  checks=$((checks + 1))
  failures=$((failures + 1))
  echo "  FAIL: $1" >&2
}

echo "Verifying Cursor Cloud Agent environment..."

[[ -f README.md ]] && pass "README.md exists" || fail "README.md missing"
[[ -f AGENTS.md ]] && pass "AGENTS.md exists" || fail "AGENTS.md missing"
[[ -f .cursor/environment.json ]] && pass ".cursor/environment.json exists" || fail ".cursor/environment.json missing"

if command -v git >/dev/null 2>&1; then
  pass "git available ($(git --version | head -1))"
else
  fail "git not available"
fi

if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  pass "inside git work tree"
else
  fail "not inside git work tree"
fi

if command -v node >/dev/null 2>&1; then
  pass "node available ($(node --version))"
else
  fail "node not available"
fi

if [[ -f package.json ]]; then
  pass "package.json exists"
else
  fail "package.json missing"
fi

if [[ -d node_modules ]] || npm --version >/dev/null 2>&1; then
  pass "npm available ($(npm --version 2>/dev/null || echo unknown))"
else
  fail "npm not available"
fi

if [[ -w "$ROOT" ]]; then
  pass "workspace is writable"
else
  fail "workspace is not writable"
fi

if [[ -f dist/server.js ]]; then
  pass "payment API build present"
elif [[ -f package.json ]]; then
  fail "payment API not built (run npm run build)"
fi

if [[ -f public/assets/aucct.js ]]; then
  pass "AUCCT payment method SDK present"
else
  fail "AUCCT payment method SDK missing"
fi

tmpfile="$ROOT/.cursor-verify-$$"
if echo "cursor-test" >"$tmpfile" 2>/dev/null; then
  rm -f "$tmpfile"
  pass "can create and delete files"
else
  fail "cannot write files in workspace"
fi

echo
if [[ "$failures" -eq 0 ]]; then
  echo "Cursor Cloud Agent environment OK ($checks checks passed)"
  exit 0
fi

echo "Cursor Cloud Agent verification failed ($failures of $checks checks failed)" >&2
exit 1
