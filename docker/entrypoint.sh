#!/bin/sh
# Compose DM_PLUGINS from its three parts, then run the command.
#
# The console is an administration interface: it creates accounts, resets
# passwords and deletes organizations. ldap-rest refuses to start with an
# authorization plugin but no authentication plugin; started with neither, it
# lets every request through, so an image run with its
# defaults overridden carelessly would publish all of that to whoever reaches
# the port. It refuses to start that way unless told to.
#
# With DM_INSTANCES (ldap-rest 2.7.0), the image runs one server per name it
# lists, each on a port of its own, and each gets a list composed the same
# way: DM_INSTANCE_<NAME>_AUTH_PLUGINS, _CONSOLE_PLUGINS, _EXTRA_PLUGINS,
# _PLUGINS_OVERRIDE and _ALLOW_ANONYMOUS take the place of the common
# setting when they are set, even empty, and DM_INSTANCE_<NAME>_CONSOLE=false
# leaves the console's page out: the server answers the API alone. The
# refusal holds for each server.
set -e

# The parts, read here and by no server: left in its environment, each would
# be reported at its start as an option nothing reads.
PARTS='AUTH_PLUGINS CONSOLE_PLUGINS EXTRA_PLUGINS PLUGINS_OVERRIDE
ALLOW_ANONYMOUS CONSOLE'

# The list for one server: $1 who, for the refusal; $2 the variable its
# authentication part comes from; $3 the override; $4 to $6 the authentication,
# console and extra parts; $7 whether it may run unauthenticated, and $8 the
# variable that says so; $9 whether it serves the console's page.
compose() {
  if [ -n "$3" ]; then
    printf '%s' "$3"
    return
  fi
  if [ -z "$4" ] && [ "$7" != "true" ]; then
    echo "twake-directory-manager: ${1}$2 is empty, so every request" >&2
    echo "would be served unauthenticated. Set an authentication plugin, or" >&2
    echo "$8=true for a test instance." >&2
    return 1
  fi
  printf '%s,%s,%s' "$4" "$5" "$6" | tr ',' '\n' | sed '/^$/d' |
    if [ "$9" = "false" ]; then
      # The page: ldap-rest's static plugin and the image's own two
      grep -v -e '^core/static$' -e '^/app/plugins/console[A-Za-z]*\.mjs$'
    else
      cat
    fi | paste -sd, -
}

if [ -z "$(printf '%s' "$DM_INSTANCES" | tr -d ', ')" ]; then
  DM_PLUGINS=$(compose '' DM_AUTH_PLUGINS "$DM_PLUGINS_OVERRIDE" \
    "$DM_AUTH_PLUGINS" "$DM_CONSOLE_PLUGINS" "$DM_EXTRA_PLUGINS" \
    "$DM_ALLOW_ANONYMOUS" DM_ALLOW_ANONYMOUS true) || exit 1
  export DM_PLUGINS
  for part in $PARTS; do unset "DM_$part"; done
  exec "$@"
fi

# A name ldap-rest would refuse is left to it, which says why: only letters
# and digits reach the eval below.
for name in $(printf '%s' "$DM_INSTANCES" | tr ',' ' '); do
  key=$(printf '%s' "$name" | tr '[:lower:]' '[:upper:]')
  case "$key" in
    '' | *[!A-Z0-9]*) continue ;;
  esac
  prefix="DM_INSTANCE_${key}_"
  if eval "[ -n \"\${${prefix}PLUGINS+set}\" ]"; then
    echo "twake-directory-manager: ${prefix}PLUGINS is composed here, as" >&2
    echo "DM_PLUGINS is: set ${prefix}AUTH_PLUGINS, _CONSOLE_PLUGINS," >&2
    echo "_EXTRA_PLUGINS, or ${prefix}PLUGINS_OVERRIDE for the whole list." >&2
    exit 1
  fi
  # Its own value when set, even empty; the common one otherwise
  for part in $PARTS; do
    eval "own_$part=\${${prefix}$part+set}"
    eval "value_$part=\${${prefix}$part-\${DM_$part-}}"
  done
  # shellcheck disable=SC2154 # set by the eval above
  if [ -n "$own_AUTH_PLUGINS" ]; then
    source="${prefix}AUTH_PLUGINS"
  else
    source=DM_AUTH_PLUGINS
  fi
  # shellcheck disable=SC2154
  plugins=$(compose "instance $name: " "$source" "$value_PLUGINS_OVERRIDE" \
    "$value_AUTH_PLUGINS" "$value_CONSOLE_PLUGINS" "$value_EXTRA_PLUGINS" \
    "$value_ALLOW_ANONYMOUS" "${prefix}ALLOW_ANONYMOUS" "$value_CONSOLE") ||
    exit 1
  export "${prefix}PLUGINS=$plugins"
  for part in $PARTS; do unset "${prefix}$part"; done
done

# Each server has its own list; a common one would only serve the servers
# DM_INSTANCES does not name, which ldap-rest refuses.
unset DM_PLUGINS
for part in $PARTS; do unset "DM_$part"; done
exec "$@"
