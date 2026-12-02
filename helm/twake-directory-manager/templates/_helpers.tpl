{{- define "tdm.fullname" -}}
{{- .Values.fullnameOverride | default .Release.Name | trunc 63 | trimSuffix "-" -}}
{{- end -}}

{{- define "tdm.image" -}}
{{- $tag := .Values.image.tag | default .Chart.AppVersion -}}
{{- with .Values.image.registry -}}
{{ . }}/{{ $.Values.image.repository }}:{{ $tag }}
{{- else -}}
{{ .Values.image.repository }}:{{ $tag }}
{{- end -}}
{{- end -}}

{{/* The URL the OIDC provider redirects back to. */}}
{{- define "tdm.baseUrl" -}}
{{- if .Values.oidc.baseUrl -}}
{{ .Values.oidc.baseUrl }}
{{- else if and .Values.ingress.enabled .Values.ingress.hostname -}}
https://{{ .Values.ingress.hostname }}
{{- else -}}
{{ required "oidc.baseUrl is required when no ingress hostname gives it" .Values.oidc.baseUrl }}
{{- end -}}
{{- end -}}

{{- define "tdm.secretName" -}}
{{- .Values.secrets.existingSecret | default (printf "%s-env" (include "tdm.fullname" .)) -}}
{{- end -}}

{{/* Whether Back-Channel Logout keeps its records on a volume. */}}
{{- define "tdm.bclVolume" -}}
{{- if and .Values.bcl.enabled (eq .Values.bcl.backend "file") -}}true{{- end -}}
{{- end -}}

{{/* The console, then each of `instances`: DM_INSTANCES. */}}
{{- define "tdm.instanceNames" -}}
{{- $names := list "console" -}}
{{- range .Values.instances -}}
{{- $names = append $names (toString .name) -}}
{{- end -}}
{{- join "," $names -}}
{{- end -}}

{{/* The variable an instance sets, under DM_INSTANCE_<NAME>_: $ is (list
     instance-name variable). */}}
{{- define "tdm.instanceVariable" -}}
{{- printf "DM_INSTANCE_%s_%s" (upper (index . 0)) (trimPrefix "DM_" (index . 1)) -}}
{{- end -}}

{{/* What the image or ldap-rest would refuse at start, refused at render. */}}
{{- define "tdm.validateInstances" -}}
{{- $seen := dict "console" "the console" "http" "the console's port" -}}
{{- $ports := dict (toString .Values.service.port) "service.port" -}}
{{- range .Values.instances -}}
{{- $name := toString .name -}}
{{- if not (regexMatch "^[a-z][a-z0-9]{0,14}$" $name) -}}
{{- fail (printf "instances: %q is not an instance name: a lowercase letter, then lowercase letters and digits, 15 at most" $name) -}}
{{- end -}}
{{- with get $seen $name -}}
{{- fail (printf "instances: %q is %s" $name (ternary "listed twice" (printf "already %s" .) (eq . "listed"))) -}}
{{- end -}}
{{- $_ := set $seen $name "listed" -}}
{{- if not .port -}}
{{- fail (printf "instances: %s needs a port" $name) -}}
{{- end -}}
{{- $port := toString (int .port) -}}
{{- with get $ports $port -}}
{{- fail (printf "instances: %s.port %s is already %s" $name $port .) -}}
{{- end -}}
{{- $_ := set $ports $port (printf "%s.port" $name) -}}
{{- $plain := .extraEnv | default dict -}}
{{- $secret := .secretEnv | default dict -}}
{{- if and $secret $.Values.secrets.existingSecret -}}
{{- fail (printf "instances: %s.secretEnv is not rendered with secrets.existingSecret: put DM_INSTANCE_%s_<VARIABLE> in that Secret" $name (upper $name)) -}}
{{- end -}}
{{- range $key := concat (keys $plain) (keys $secret) -}}
{{- if and (hasKey $plain $key) (hasKey $secret $key) -}}
{{- fail (printf "instances: %s sets %s in both extraEnv and secretEnv" $name $key) -}}
{{- end -}}
{{- if not (regexMatch "^DM_[A-Z0-9_]+$" $key) -}}
{{- fail (printf "instances: %s sets %q, which is not a DM_* variable" $name $key) -}}
{{- end -}}
{{- if eq $key "DM_PORT" -}}
{{- fail (printf "instances: %s sets DM_PORT: use its port" $name) -}}
{{- end -}}
{{- if or (eq $key "DM_INSTANCES") (hasPrefix "DM_INSTANCE_" $key) -}}
{{- fail (printf "instances: %s sets %s: an instance cannot launch instances of its own" $name $key) -}}
{{- end -}}
{{- if eq $key "DM_PLUGINS" -}}
{{- fail (printf "instances: %s sets DM_PLUGINS, which the image composes: set DM_AUTH_PLUGINS, DM_CONSOLE_PLUGINS, DM_EXTRA_PLUGINS, or DM_PLUGINS_OVERRIDE for the whole list" $name) -}}
{{- end -}}
{{- end -}}
{{- end -}}
{{- end -}}

{{/* How the kubelet asks whether the pod serves. With instances, ldap-rest's
     health check asks every server's /healthz, which answers without
     credentials: the pod is alive as long as each one serves. */}}
{{- define "tdm.probe" -}}
{{- if .Values.instances -}}
exec:
  command: ["node", "/app/node_modules/ldap-rest/bin/healthcheck.mjs"]
# It gives each server four seconds
timeoutSeconds: 5
{{- else -}}
httpGet:
  path: /
  port: http
{{- end -}}
{{- end -}}
