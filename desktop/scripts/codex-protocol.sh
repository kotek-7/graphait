#!/bin/sh
# Run from desktop/ with the same Codex CLI version as the integration.
set -eu
temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT
schema="$temp/graphait-codex"
codex app-server generate-ts --out "$schema"
set -- "$schema/InitializeParams.ts" "$schema/InitializeResponse.ts"
for method in ThreadStart ThreadFork ThreadResume ThreadTurnsList ThreadItemsList ThreadInjectItems TurnStart TurnInterrupt; do
  set -- "$@" "$schema/v2/${method}Params.ts" "$schema/v2/${method}Response.ts"
done
for event in ItemStarted AgentMessageDelta ItemCompleted TurnCompleted; do
  set -- "$@" "$schema/v2/${event}Notification.ts"
done
pnpm exec tsc --rootDir "$temp" --module amd --target es2022 --skipLibCheck \
  --declaration --emitDeclarationOnly --removeComments --outFile "$temp/types.d.ts" "$@"
{
  echo "// Generated from $(codex --version) by scripts/codex-protocol.sh."
  cat "$temp/types.d.ts"
} > src/main/codex-protocol.d.ts
