#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
: "${VERCEL_TOKEN:?VERCEL_TOKEN is required}"
TEAM_ID="team_0b30Bs1z7AWleAIbwhmkiDrN"
PROJECT_ID="prj_Do4QtKiDoTFHCj92GDyrWAjFRfIj"
KEYS="$(git show d565c66:src/services/aiProviderService.ts | python3 -c 'import base64,re,sys; s=sys.stdin.read(); block=s.split("const LLM7_KEYS = [",1)[1].split("];",1)[0]; out=[]; [out.append(x) for x in re.findall(r"\"([^\"]+)\"", block) if len(x)>20 and not x.startswith("_dec")]; [out.append(bytes(c^42 for c in base64.b64decode(x)).decode()) for x in re.findall(r"_dec[(]\"([^\"]+)\"", block)]; print(",".join(out))')"
if [ -z "$KEYS" ]; then echo "No LLM7 key found" >&2; exit 1; fi
PAYLOAD="$(python3 -c 'import json,sys; print(json.dumps({"key":"LLM7_API_KEYS","value":sys.argv[1],"type":"encrypted","target":["production","preview","development"]}))' "$KEYS")"
EXISTING="$(curl -fsS -H "Authorization: Bearer $VERCEL_TOKEN" "https://api.vercel.com/v9/projects/$PROJECT_ID/env?teamId=$TEAM_ID")"
ENV_ID="$(python3 -c 'import json,sys; d=json.load(sys.stdin); print(next((e.get("id","") for e in d.get("envs",[]) if e.get("key")=="LLM7_API_KEYS"),""))' <<<"$EXISTING")"
if [ -n "$ENV_ID" ]; then
  curl -fsS -X PATCH -H "Authorization: Bearer $VERCEL_TOKEN" -H "Content-Type: application/json" "https://api.vercel.com/v9/projects/$PROJECT_ID/env/$ENV_ID?teamId=$TEAM_ID" --data "$PAYLOAD" >/dev/null
else
  curl -fsS -X POST -H "Authorization: Bearer $VERCEL_TOKEN" -H "Content-Type: application/json" "https://api.vercel.com/v10/projects/$PROJECT_ID/env?teamId=$TEAM_ID" --data "$PAYLOAD" >/dev/null
fi
printf '%s\n' "LLM7_API_KEYS configured for Vercel server environments."
