#!/usr/bin/env bash
# Adapts a built dist/ for its site, in place. Usage: prepare.sh [--noindex] [dir]   (dir defaults to dist)
#   --noindex   every site but production: dev, staging and the pull request previews
# VERSION (vX.Y.Z, default dev), COMMIT and BUILD (the CI run's url), when set, go into version.json, which smoke.sh
# compares with the served site.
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

[[ ${VERSION:-dev} =~ ^(dev|v(0|[1-9][0-9]*)(\.(0|[1-9][0-9]*)){2})$ ]] || { echo "prepare: VERSION must be vX.Y.Z: $VERSION" >&2; exit 1; }
printf '{"version": "%s", "commit": "%s", "build": "%s"}\n' "${VERSION:-dev}" "${COMMIT:-local}" "${BUILD:-}" >"$dir/version.json"

# Here and not in public/_headers, so that a deploy of an older commit has the rule too.
printf '\n%s\n/version.json\n  Cache-Control: no-store\n' "$marker" >>"$dir/_headers"

# Only production is indexable, and only it gets a robots.txt. The other sites must not disallow crawling there:
# a crawler that cannot fetch a page never sees its noindex.
if [ "$noindex" = true ]; then
  rm -f "$dir/robots.txt"
  printf '\n/*\n  X-Robots-Tag: noindex\n' >>"$dir/_headers"
else
  printf 'User-agent: *\nAllow: /\n' >"$dir/robots.txt"
fi
echo "prepare: $dir ready (noindex: $noindex)"
