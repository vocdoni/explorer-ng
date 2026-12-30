#!/bin/sh
# Runs entrypoint.sh on a scratch directory. Usage: sh docker/entrypoint_test.sh
set -eu

here=$(cd "$(dirname "$0")" && pwd)
root=$(mktemp -d)
trap 'rm -rf "$root"' EXIT

# expect WANT ENV...: version.json as entrypoint.sh writes it under ENV.
expect() {
  want=$1; shift
  env -u RELEASE_VERSION NGINX_HTML_ROOT="$root" "$@" sh "$here/entrypoint.sh" >/dev/null
  got=$(cat "$root/version.json")
  [ "$got" = "$want" ] || { echo "got $got, want $want" >&2; exit 1; }
}
expect '{"version": "v1.0.0", "commit": "abc", "build": "https://ci.test/1"}' \
  RELEASE_VERSION=v1.0.0 BUILD_COMMIT=abc BUILD_URL=https://ci.test/1
expect '{"version": "dev", "commit": "abc", "build": ""}' BUILD_COMMIT=abc BUILD_URL=
for bad in banana v1.2 v01.2.3 'v1.0.0"'; do
  if NGINX_HTML_ROOT="$root" RELEASE_VERSION="$bad" sh "$here/entrypoint.sh" >/dev/null 2>&1; then
    echo "accepted RELEASE_VERSION=$bad" >&2; exit 1
  fi
done
echo "entrypoint: ok"
