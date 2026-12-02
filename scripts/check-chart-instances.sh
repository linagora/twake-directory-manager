#!/bin/bash
# The chart's `instances`, which the helm job's default render does not
# reach: rendered with one, and every list it must refuse at render.
#
# Usage: scripts/check-chart-instances.sh (helm on the PATH)

set -euo pipefail

chart="$(cd "$(dirname "$0")/.." && pwd)/helm/twake-directory-manager"
base=(
  --set ldap.url=ldap://ldap.example.org
  --set 'ldap.bindDn=cn=admin\,dc=example\,dc=org'
  --set 'ldap.base=dc=example\,dc=org'
  --set oidc.server=https://auth.example.org
  --set oidc.baseUrl=https://directory.example.org
  --set secrets.ldapPassword=secret
  --set secrets.oidcClientSecret=secret
  --set secrets.oidcSessionSecret=a-session-key-of-its-own-at-least-32-chars
)
api=(--set 'instances[0].name=api' --set 'instances[0].port=8082')
failed=0

out=$(helm template test "$chart" "${base[@]}" "${api[@]}" \
  --set 'instances[0].extraEnv.DM_AUTH_PLUGINS=core/auth/hmac' \
  --set 'instances[0].extraEnv.DM_CONSOLE=false' \
  --set 'instances[0].secretEnv.DM_AUTH_HMAC=sync:secret:sync')
for expected in \
  'DM_INSTANCES: "console,api"' \
  'DM_INSTANCE_API_PORT: "8082"' \
  'DM_INSTANCE_API_AUTH_PLUGINS: "core/auth/hmac"' \
  'DM_INSTANCE_API_CONSOLE: "false"' \
  'DM_INSTANCE_API_AUTH_HMAC: "sync:secret:sync"' \
  'containerPort: 8082' \
  'targetPort: api' \
  'bin/healthcheck.mjs'; do
  if ! grep -qF -- "$expected" <<<"$out"; then
    echo "instances: rendered without $expected"
    failed=1
  fi
done

# The message the render must fail with, then the --set arguments
refuses() {
  local message=$1
  shift
  if out=$(helm template test "$chart" "${base[@]}" "$@" 2>&1); then
    echo "not refused: $*"
    failed=1
  elif ! grep -qF -- "$message" <<<"$out"; then
    echo "refused, but not with \"$message\": $*"
    printf "  %s\n" "$out"
    failed=1
  fi
}

refuses 'is not an instance name' --set 'instances[0].name=Api' --set 'instances[0].port=8082'
refuses 'is already the console' --set 'instances[0].name=console' --set 'instances[0].port=8082'
refuses "is already the console's port" --set 'instances[0].name=http' --set 'instances[0].port=8082'
refuses 'is listed twice' "${api[@]}" --set 'instances[1].name=api' --set 'instances[1].port=8083'
refuses 'needs a port' --set 'instances[0].name=api'
refuses 'is already service.port' --set 'instances[0].name=api' --set 'instances[0].port=8081'
refuses 'is already api.port' "${api[@]}" --set 'instances[1].name=sync' --set 'instances[1].port=8082'
refuses 'which is not a DM_* variable' "${api[@]}" --set 'instances[0].extraEnv.NODE_ENV=x'
refuses 'use its port' "${api[@]}" --set 'instances[0].extraEnv.DM_PORT=1'
refuses 'cannot launch instances' "${api[@]}" --set 'instances[0].extraEnv.DM_INSTANCES=a'
refuses 'cannot launch instances' "${api[@]}" --set 'instances[0].secretEnv.DM_INSTANCE_X_PORT=1'
refuses 'which the image composes' "${api[@]}" --set 'instances[0].extraEnv.DM_PLUGINS=x'
refuses 'in both extraEnv and secretEnv' "${api[@]}" --set 'instances[0].extraEnv.DM_AUTH_HMAC=a' --set 'instances[0].secretEnv.DM_AUTH_HMAC=b'
refuses 'put DM_INSTANCE_API_<VARIABLE> in that Secret' "${api[@]}" --set secrets.existingSecret=mine --set 'instances[0].secretEnv.DM_AUTH_HMAC=b'

if [ "$failed" -ne 0 ]; then exit 1; fi
echo "helm: the chart renders instances and refuses what it must"
