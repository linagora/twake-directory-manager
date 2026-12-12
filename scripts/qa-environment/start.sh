#!/bin/bash
#
# Starts a long lived console + OpenLDAP + Dex stack for manual or agent driven exploratory QA.
# OpenLDAP gets the Twake schemas (ldap/*-schema.ldif), the ppolicy overlay (pwdReset, the
# password policies), the memberof overlay (an account's mailing lists) and the seed data of
# ldap/seed.ldif; Dex authenticates against it.
#
#   scripts/qa-environment/build.sh    # once, and whenever the code under test changes
#   scripts/qa-environment/start.sh
#
# The stack runs OpenLDAP from the upstream release, in the image build.sh makes from openldap/
# (2.6 by default; QA_OPENLDAP_VERSION=2.7.2 scripts/qa-environment/build.sh for another one,
# #399). The 2.4 compatibility check of #118 runs the same stack on osixia/openldap:1.5.0:
#
#   QA_LDAP_IMAGE=osixia/openldap:1.5.0 scripts/qa-environment/build.sh
#   QA_LDAP_IMAGE=osixia/openldap:1.5.0 scripts/qa-environment/start.sh
#
# Accounts (password "secret"): admin administers the whole directory, sophie.martin the Sales
# organization, eric.dubois Engineering; henry is the helpdesk of Human Resources and iris a
# reader there (ldap-rest 2.10.0, #424); alice, bob, carol, dave, erin, frank (disabled) and
# grace (in transit) administer nothing.
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
GENERATED_DIR="$SCRIPT_DIR/.generated"

QA_PROJECT="${QA_PROJECT:-twake-directory-manager-qa}"
export QA_APP_PORT="${QA_APP_PORT:-18600}"
export QA_SSO_PORT="${QA_SSO_PORT:-18601}"
export QA_API_PORT="${QA_API_PORT:-18602}"

APP_URL="http://localhost:$QA_APP_PORT"

compose() {
  docker compose -p "$QA_PROJECT" -f "$SCRIPT_DIR/docker-compose.yaml" "$@"
}

ldap_exec() {
  compose exec -T ldap "$@"
}

for image in twake-directory-manager-qa "${QA_LDAP_IMAGE:-twake-directory-manager-qa-ldap}"; do
  case "$image" in twake-directory-manager-qa*) ;; *) continue ;; esac
  if ! docker image inspect "$image" >/dev/null 2>&1; then
    echo "The $image image is missing, build it first: scripts/qa-environment/build.sh" >&2
    exit 1
  fi
done

# The API alone beside the console, where the image's ldap-rest runs several servers (2.7.0):
# the compatibility run on the floor of the range has one server, and the API's tests skip.
# The service `qa-sync` signs its requests as `admin`, who administers the whole directory.
mkdir -p "$GENERATED_DIR"
ldap_rest="$(docker run --rm --entrypoint node twake-directory-manager-qa \
  -p "require('/app/node_modules/ldap-rest/package.json').version")"
if [ "$(printf '%s\n' 2.7.0 "$ldap_rest" | sort -V | head -n 1)" = 2.7.0 ]; then
  cat >"$GENERATED_DIR/instances.env" <<ENV
DM_INSTANCES=console,api
DM_INSTANCE_API_PORT=8082
DM_INSTANCE_API_AUTH_PLUGINS=core/auth/hmac,core/auth/authzLinid1
DM_INSTANCE_API_AUTH_HMAC=qa-sync:qa-hmac-secret-qa-hmac-secret-qa-hmac:admin
DM_INSTANCE_API_CONSOLE=false
ENV
else
  : >"$GENERATED_DIR/instances.env"
fi

# The plugins the image's ldap-rest has that the stack turns on, in DM_EXTRA_PLUGINS
extra_plugins=()

# The trash, where the image's ldap-rest says which deletes it keeps (linagora/ldap-rest#880):
# the accounts' and the groups' branches, as a deployment that turns it on should (#423). The
# file store keeps what a restore puts back, and who deleted what. The run on the floor of the
# range has no trash, and the trash's tests skip.
if docker run --rm --entrypoint grep twake-directory-manager-qa -q watchedBases \
  /app/node_modules/ldap-rest/dist/plugins/ldap/trashApi.js 2>/dev/null; then
  extra_plugins+=(core/storage core/ldap/trashApi)
  cat >>"$GENERATED_DIR/instances.env" <<ENV
DM_STORAGE_BACKEND=file
DM_STORAGE_FILE_DIRECTORY=/tmp/ldap-rest-storage
DM_TRASH_BASE=ou=trash,dc=example,dc=com
DM_TRASH_WATCHED_BASES=ou=users,dc=example,dc=com;ou=groups,dc=example,dc=com
ENV
  echo "==> QA trash: on (ldap-rest $ldap_rest says which deletes it keeps)"
else
  echo "==> QA trash: off (ldap-rest $ldap_rest has no trashApi with watchedBases: the trash's tests skip)"
fi

# The scheduled lifecycle actions (ldap-rest 2.10.0, #427): the task on, as the console shows
# its dates and Upcoming view only then, at its default interval of an hour. Its first run is
# one interval after start-up, never during the e2e suite, and no seeded account holds a date
# (seed.ldif): nothing is disabled or deleted under a test. No reminder delay nor reminder
# attribute, so the task needs no core/storage of its own. The users get the stack's own
# schema, ldap-rest's plus the disable date (schemas/users.json, twakeDisableDate in
# ldap/twake-schema.ldif). The task runs in the console's instance only, the machines' API
# instance serving the same directory. The run on the floor of the range has neither, and the
# lifecycle's tests skip.
static_schemas=/app/node_modules/ldap-rest/static/schemas
if docker run --rm --entrypoint test twake-directory-manager-qa \
  -f /app/node_modules/ldap-rest/dist/plugins/twake/lifecycleSchedule.js 2>/dev/null; then
  extra_plugins+=(core/twake/lifecycleSchedule)
  cat >>"$GENERATED_DIR/instances.env" <<ENV
DM_TWAKE_LIFECYCLE_SCHEDULE_ENABLED=true
DM_INSTANCE_API_TWAKE_LIFECYCLE_SCHEDULE_ENABLED=false
DM_LDAP_FLAT_SCHEMA=$static_schemas/qa/users.json,$static_schemas/twake/positions.json,$static_schemas/twake/nomenclature/twakeTitle.json,$static_schemas/twake/nomenclature/twakeAccountStatus.json,$static_schemas/twake/nomenclature/twakeListType.json,$static_schemas/twake/nomenclature/twakeMailboxType.json,$static_schemas/twake/nomenclature/twakeDomain.json
ENV
  echo "==> QA lifecycle: task on, hourly (ldap-rest $ldap_rest schedules lifecycle actions)"
else
  echo "==> QA lifecycle: off (ldap-rest $ldap_rest has no lifecycleSchedule: the lifecycle's tests skip)"
fi
if [ "${#extra_plugins[@]}" -gt 0 ]; then
  echo "DM_EXTRA_PLUGINS=$(IFS=,; echo "${extra_plugins[*]}")" >>"$GENERATED_DIR/instances.env"
fi

echo "==> Starting OpenLDAP as compose project '$QA_PROJECT'"
compose up -d ldap

# Both images listen on 389, keep their cn=config socket at the default path
# and hold the main database at {1}mdb. The image built here (openldap/)
# loads no module of its own; the 2.4 image (osixia) loads memberof already.
export QA_LDAP_PORT="${QA_LDAP_PORT:-389}"
ldapi='ldapi:///'
slapd_db='{1}mdb'

echo "==> Generating the configuration in $GENERATED_DIR"
mkdir -p "$GENERATED_DIR"
cat > "$GENERATED_DIR/dex.yaml" <<DEX
issuer: http://sso:$QA_SSO_PORT
storage:
  type: memory
web:
  http: 0.0.0.0:$QA_SSO_PORT
oauth2:
  skipApprovalScreen: true
  responseTypes: [code]
staticClients:
  - id: twake-directory-manager
    name: Twake Directory Manager
    secret: qa-client-secret-qa-client-secret
    redirectURIs:
      - $APP_URL/callback
enablePasswordDB: false
connectors:
  - type: ldap
    id: ldap
    name: LDAP
    config:
      host: ldap:$QA_LDAP_PORT
      insecureNoSSL: true
      bindDN: cn=admin,dc=example,dc=com
      bindPW: admin
      usernamePrompt: Username
      userSearch:
        baseDN: ou=users,dc=example,dc=com
        filter: (objectClass=twakeAccount)
        username: uid
        idAttr: uid
        emailAttr: mail
        nameAttr: displayName
        preferredUsernameAttr: uid
DEX

echo "==> Waiting for OpenLDAP"
for _ in $(seq 1 60); do
  if ldap_exec ldapwhoami -Q -Y EXTERNAL -H "$ldapi" >/dev/null 2>&1 &&
    ldap_exec ldapsearch -x -H "ldap://localhost:$QA_LDAP_PORT" -D cn=admin,dc=example,dc=com -w admin \
      -b "" -s base dn >/dev/null 2>&1; then
    ready=true
    break
  fi
  sleep 2
done
if [ "${ready:-false}" != "true" ]; then
  echo "OpenLDAP did not start within 2 minutes, see: docker compose -p $QA_PROJECT logs ldap" >&2
  exit 1
fi

# Asked once it answers: a container that died would not be asked anything
if compose exec -T ldap test -x /opt/openldap/libexec/slapd; then
  ldap_flavour=upstream
else
  ldap_flavour=osixia
fi
ldap_version="$(compose exec -T ldap sh -c \
  '{ /opt/openldap/libexec/slapd -VV || slapd -VV || /usr/sbin/slapd -VV; } 2>&1; true' |
  sed -n 's/.*slapd \([0-9][0-9.]*\).*/\1/p' | head -n 1)"

echo "==> Provisioning"
# Read whole before grepping: grep -q leaves early, and pipefail takes the writer's broken pipe
# for a failure
schemas="$(ldap_exec ldapsearch -Q -Y EXTERNAL -H "$ldapi" -b cn=schema,cn=config -LLL '(cn=*}twake)' dn)"
if grep -q twake <<<"$schemas"; then
  echo "    schemas already loaded"
else
  # The Twake schema names mailForwardingAddress, which postfix-book defines
  # and the osixia image loads at bootstrap; the image built here does not.
  # Read whole before grepping: grep -q leaves early, and pipefail takes the
  # writer's broken pipe for a failure
  types="$(ldap_exec ldapsearch -Q -Y EXTERNAL -H "$ldapi" -b cn=subschema -s base -LLL attributeTypes)"
  if ! grep -q mailForwardingAddress <<<"$types"; then
    ldap_exec ldapadd -Q -Y EXTERNAL -H "$ldapi" -f /qa-ldap/postfix-book-schema.ldif >/dev/null
  fi
  ldap_exec ldapadd -Q -Y EXTERNAL -H "$ldapi" -f /qa-ldap/mail-schema.ldif >/dev/null
  ldap_exec ldapadd -Q -Y EXTERNAL -H "$ldapi" -f /qa-ldap/twake-schema.ldif >/dev/null
  if [ "$ldap_flavour" = upstream ]; then
    # pwdReset, which the console sets to force a new password at next login,
    # is an operational attribute the ppolicy overlay registers; its default
    # policy is the seed's, which the console names too. memberOf, which an
    # account's card lists its mailing lists from, is kept by the memberof
    # overlay, for memberships written after it: hence before the seed data.
    ldap_exec ldapmodify -Q -Y EXTERNAL -H "$ldapi" >/dev/null <<LDIF
dn: cn=module{0},cn=config
changetype: modify
add: olcModuleLoad
olcModuleLoad: memberof
olcModuleLoad: ppolicy

dn: olcOverlay={0}memberof,olcDatabase=$slapd_db,cn=config
changetype: add
objectClass: olcOverlayConfig
objectClass: olcMemberOfConfig
olcOverlay: {0}memberof
olcMemberOfGroupOC: groupOfNames
olcMemberOfMemberAD: member
olcMemberOfMemberOfAD: memberOf

dn: olcOverlay={1}ppolicy,olcDatabase=$slapd_db,cn=config
changetype: add
objectClass: olcOverlayConfig
objectClass: olcPPolicyConfig
olcOverlay: {1}ppolicy
olcPPolicyDefault: cn=default,ou=policies,dc=example,dc=com
LDIF
  else
    # pwdReset, which the console sets to force a new password at next login, is an operational
    # attribute the ppolicy overlay registers. Its default policy is the seed's, which the console
    # names too (DM_PPOLICY_DEFAULT_DN of docker-compose.yaml)
    ldap_exec ldapmodify -Q -Y EXTERNAL -H "$ldapi" >/dev/null <<LDIF
dn: cn=module{0},cn=config
changetype: modify
add: olcModuleLoad
olcModuleLoad: ppolicy

dn: olcOverlay=ppolicy,olcDatabase=$slapd_db,cn=config
changetype: add
objectClass: olcOverlayConfig
objectClass: olcPPolicyConfig
olcOverlay: ppolicy
olcPPolicyDefault: cn=default,ou=policies,dc=example,dc=com
LDIF
    # memberOf, which an account's card lists its mailing lists from, is kept by the memberof
    # overlay. The image loads it (and refint) for groupOfUniqueNames, the Twake groups are
    # groupOfNames. It only computes memberOf for memberships written after it, hence before the
    # seed data.
    ldap_exec ldapmodify -Q -Y EXTERNAL -H "$ldapi" >/dev/null <<LDIF
dn: olcOverlay={0}memberof,olcDatabase=$slapd_db,cn=config
changetype: modify
replace: olcMemberOfGroupOC
olcMemberOfGroupOC: groupOfNames
-
replace: olcMemberOfMemberAD
olcMemberOfMemberAD: member
-
replace: olcMemberOfMemberOfAD
olcMemberOfMemberOfAD: memberOf
LDIF
  fi
fi
if ldap_exec ldapsearch -x -H "ldap://localhost:$QA_LDAP_PORT" -D cn=admin,dc=example,dc=com -w admin \
  -b uid=admin,ou=users,dc=example,dc=com -s base dn >/dev/null 2>&1; then
  echo "    already provisioned"
else
  # The image built here starts with an empty database, no naming context
  # yet; the seed only fills what hangs under it.
  if ! ldap_exec ldapsearch -x -H "ldap://localhost:$QA_LDAP_PORT" -D cn=admin,dc=example,dc=com -w admin \
    -b dc=example,dc=com -s base dn >/dev/null 2>&1; then
    ldap_exec ldapadd -x -H "ldap://localhost:$QA_LDAP_PORT" -D cn=admin,dc=example,dc=com -w admin \
      -f /qa-ldap/base.ldif >/dev/null
  fi
  ldap_exec ldapadd -x -H "ldap://localhost:$QA_LDAP_PORT" -D cn=admin,dc=example,dc=com -w admin \
    -f /qa-ldap/seed.ldif >/dev/null
fi

echo "==> Starting Dex and the console"
compose up -d

echo "==> Waiting for the console"
for _ in $(seq 1 60); do
  if [ "$(curl -s -o /dev/null -w '%{http_code}' "$APP_URL/api/v1/config")" != "000" ]; then
    up=true
    break
  fi
  sleep 2
done
if [ "${up:-false}" != "true" ]; then
  echo "The console did not answer within 2 minutes, see: docker compose -p $QA_PROJECT logs directory" >&2
  exit 1
fi

cat <<INFO

==> The QA environment is up

  OpenLDAP: ${ldap_version:-?} ($ldap_flavour), port $QA_LDAP_PORT
  Console: $APP_URL/static/console/  (sign in through Dex, password "secret")
           admin (whole directory), sophie.martin (Sales), eric.dubois (Engineering),
           henry (helpdesk of Human Resources), iris (reader of Human Resources)
  API:     $( grep -q DM_INSTANCES "$GENERATED_DIR/instances.env" && echo "http://localhost:$QA_API_PORT/api  (HMAC, service qa-sync, as admin)" || echo "none: ldap-rest $ldap_rest runs one server")
  Dex:     http://sso:$QA_SSO_PORT  (from a browser on the host: add "127.0.0.1 sso" to /etc/hosts)

From a container (e.g. Playwright), join the network '${QA_PROJECT}_default' and use:
  --host-resolver-rules="MAP localhost:$QA_APP_PORT directory:8081"

Stop it with: scripts/qa-environment/stop.sh
INFO
