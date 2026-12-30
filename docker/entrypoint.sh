#!/bin/sh
# Rewrites the runtime configuration bundle that index.html loads before the
# application code, and version.json. Running this on every container start is what lets one
# pre-built image be pointed at a different gateway without a rebuild.
set -eu

ROOT="${NGINX_HTML_ROOT:-/usr/share/nginx/html}"
API_URL="${VOCONE_API_URL:-https://api.vocdoni.io/v2}"
REFRESH_MS="${VOCONE_REFRESH_MS:-15000}"

cat > "${ROOT}/runtime-config.js" <<EOF
window.__RUNTIME_CONFIG__ = {
  VOCONE_API_URL: '${API_URL}',
  VOCONE_REFRESH_MS: '${REFRESH_MS}',
}
EOF

# The release comes from the deploy; the commit and its CI run are built into the image.
VERSION="${RELEASE_VERSION:-dev}"
if ! printf '%s\n' "$VERSION" | grep -Eqx 'dev|v(0|[1-9][0-9]*)(\.(0|[1-9][0-9]*)){2}'; then
  echo "RELEASE_VERSION must be vX.Y.Z: $VERSION" >&2
  exit 1
fi
printf '{"version": "%s", "commit": "%s", "build": "%s"}\n' \
  "$VERSION" "${BUILD_COMMIT:-}" "${BUILD_URL:-}" > "${ROOT}/version.json"

echo "runtime-config.js written: api=${API_URL} refresh=${REFRESH_MS}ms"
