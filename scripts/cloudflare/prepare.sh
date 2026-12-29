#!/usr/bin/env bash
# Adapts a built dist/ for its site, in place. Usage: prepare.sh [--noindex] [dir]   (dir defaults to dist)
#   --noindex   every site but production: dev, staging and the pull request previews
# COMMIT and RUN, when set, go into version.json, which smoke.sh compares with the served site.
set -euo pipefail

dir=dist
noindex=false
for arg in "$@"; do
  case $arg in
    --noindex) noindex=true ;;
    *) dir=$arg ;;
  esac
done

marker='# Added by scripts/cloudflare/prepare.sh'
[ -f "$dir/index.html" ] || { echo "prepare: no build in $dir, run pnpm build first" >&2; exit 1; }
[ -f "$dir/_headers" ] || { echo "prepare: $dir has no _headers, so its commit does not ship public/_headers" >&2; exit 1; }
if grep -qF "$marker" "$dir/_headers"; then echo "prepare: $dir is already prepared, run pnpm build again" >&2; exit 1; fi

# A build of an older commit can carry a `_redirects` with a catch-all rule, which Cloudflare rejects as a
# loop. `not_found_handling` in wrangler.jsonc is the fallback.
rm -f "$dir/_redirects"

printf '{"commit": "%s", "run": "%s"}\n' "${COMMIT:-local}" "${RUN:-local}" >"$dir/version.json"

# Only production is indexable, and only it gets a robots.txt. The other sites must not disallow crawling there:
# a crawler that cannot fetch a page never sees its noindex.
if [ "$noindex" = true ]; then
  rm -f "$dir/robots.txt"
  printf '\n%s\n/*\n  X-Robots-Tag: noindex\n' "$marker" >>"$dir/_headers"
else
  printf 'User-agent: *\nAllow: /\n' >"$dir/robots.txt"
fi
echo "prepare: $dir ready (noindex: $noindex)"
