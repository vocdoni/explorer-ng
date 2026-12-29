#!/usr/bin/env bash
# Checks what the explorer needs from its host: the SPA fallback, the cache rules and the `/*` headers of _headers.
# Usage: smoke.sh <base-url> [--noindex]   (--noindex: any site but production)
# --noindex expects `X-Robots-Tag: noindex` everywhere and no robots.txt. BUILD_DIR=<dir> reads the expected
# headers from that build, and checks that the site serves its entry script, /version.json, /runtime-config.js
# and production's /robots.txt byte for byte as the build has them, so a site serving another commit fails.
set -euo pipefail

base=${1:?usage: smoke.sh <base-url> [--noindex]}
base=${base%/}
noindex=false
[ "${2:-}" != --noindex ] || noindex=true
build_dir=${BUILD_DIR:-}
headers_file=public/_headers
[ -z "$build_dir" ] || headers_file=$build_dir/_headers

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
fails=0
fail() { echo "FAIL $*"; fails=$((fails + 1)); }

# get <path> [curl args]: leaves the status in $status, the headers in $tmp/h (CR stripped) and the body in $tmp/b.
get() {
  local path=$1
  shift
  status=$(curl -sS -m 20 -o "$tmp/b" -D "$tmp/raw" -w '%{http_code}' "$@" "$base$path") || status=000
  tr -d '\r' <"$tmp/raw" >"$tmp/h" 2>/dev/null || : >"$tmp/h"
}
# header <name>: the value served, spaces removed so `public,max-age=0` equals `public, max-age=0`.
header() { { grep -i "^$1:" "$tmp/h" || true; } | head -1 | cut -d: -f2- | tr -d ' '; }
expect_status() { [ "$status" = "$2" ] || fail "$1: status $status, expected $2"; }
expect_header() {
  local got want
  got=$(header "$2")
  want=$(printf '%s' "$3" | tr -d ' ')
  [ "$got" = "$want" ] || fail "$1: $2 is '$got', expected '$want'"
}
expect_type() { case $(header content-type) in "$2"*) ;; *) fail "$1: content-type is '$(header content-type)', expected $2" ;; esac; }
expect_shell() { grep -q '<div id="root">' "$tmp/b" || fail "$1: the body is not the app shell"; }
expect_robots() {
  if [ "$noindex" = true ]; then expect_header "$1" x-robots-tag noindex; else expect_header "$1" x-robots-tag ''; fi
}
# Every `Name: value` line of the first `/*` block, comments left out.
expect_security() {
  local name value
  while IFS= read -r line; do
    name=${line%%:*}
    value=${line#*: }
    expect_header "$1" "$name" "$value"
  done < <(awk '$0 == "/*" { on = 1; next } on && !/^[ \t]/ { exit } on && !/^[ \t]*#/ { sub(/^[ \t]+/, ""); print }' "$headers_file")
}

[ -n "$(awk '$0 == "/*" { print; exit }' "$headers_file")" ] || { echo "no /* block in $headers_file" >&2; exit 1; }

get /
expect_status / 200; expect_type / text/html; expect_shell /
expect_header / cache-control 'public, max-age=0, must-revalidate'
expect_security /; expect_robots /
asset=$(grep -o '/assets/[^"]*\.js' "$tmp/b" | head -1 || true)

# A cold load of a route, with a query string and with a trailing slash: the shell, at the URL asked for.
for path in '/process/smoke?tab=votes' /verify/; do
  get "$path"
  expect_status "$path" 200; expect_type "$path" text/html; expect_shell "$path"
  expect_header "$path" cache-control 'public, max-age=0, must-revalidate'
  expect_security "$path"; expect_robots "$path"
done

get /index.html
expect_status /index.html 200; expect_shell /index.html; expect_header /index.html cache-control no-cache

get /runtime-config.js
expect_status /runtime-config.js 200; expect_header /runtime-config.js cache-control no-cache
grep -q '__RUNTIME_CONFIG__' "$tmp/b" || fail "/runtime-config.js: not the runtime config"
case $(header content-type) in *javascript*) ;; *) fail "/runtime-config.js: content-type is '$(header content-type)'" ;; esac

# Without the file, the SPA fallback answers /robots.txt with the shell, which crawlers read as "no rules".
get /robots.txt
expect_status /robots.txt 200; expect_robots /robots.txt
if [ "$noindex" = true ]; then
  expect_shell /robots.txt
else
  expect_type /robots.txt text/plain
  grep -qx 'Allow: /' "$tmp/b" || fail "/robots.txt: does not allow crawling"
fi

if [ -z "$asset" ]; then
  fail "/: no /assets/*.js script in the shell"
else
  get "$asset"
  expect_status "$asset" 200; expect_header "$asset" cache-control 'public, max-age=31536000, immutable'
  case $(header content-type) in *javascript*) ;; *) fail "$asset: content-type is '$(header content-type)'" ;; esac
  expect_security "$asset"
fi

# The site must serve this build, not another host's or an older one.
if [ -n "$build_dir" ]; then
  built=$(grep -o '/assets/[^"]*\.js' "$build_dir/index.html" 2>/dev/null | head -1 || true)
  if [ -z "$built" ]; then fail "$build_dir/index.html: no /assets/*.js script"
  elif [ -n "$asset" ] && [ "$asset" != "$built" ]; then fail "/: serves entry $asset, the build in $build_dir has $built"; fi
  files=(version.json runtime-config.js)
  [ "$noindex" = true ] || files+=(robots.txt)
  for file in "${files[@]}"; do
    if [ ! -f "$build_dir/$file" ]; then fail "$build_dir/$file: missing from the build"; continue; fi
    get "/$file"
    expect_status "/$file" 200
    cmp -s "$tmp/b" "$build_dir/$file" || fail "/$file: differs from $build_dir/$file"
    [ "$file" != version.json ] || expect_header /version.json cache-control 'public, max-age=0, must-revalidate'
  done
fi

if [ "$fails" -gt 0 ]; then echo "$fails failed against $base"; exit 1; fi
echo "all cases pass against $base"
