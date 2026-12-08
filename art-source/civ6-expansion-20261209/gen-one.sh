#!/usr/bin/env bash
# Generates one image via Codex CLI built-in image tool without sandbox/notification popups.
set -e
cd "$(dirname "$0")"
mkdir -p raw logs
f="$1"; name=$(basename "$f" .txt)
[ -s "raw/$name.png" ] && { echo "skip $name"; exit 0; }
C="${CODEX_BIN:-$(command -v codex || ls "${LOCALAPPDATA:-}"/OpenAI/Codex/bin/*/codex.exe 2>/dev/null | head -1)}"
spec=$(cat "$f")
"$C" exec --skip-git-repo-check --dangerously-bypass-approvals-and-sandbox -c 'notify=[]' -c model_reasoning_effort="low" -C "$(pwd)" "Use your built-in image generation tool exactly once to create the image described below, then copy the resulting PNG file into the current working directory as raw/$name.png. Do not create or edit any other file and do not run anything else. Reply with one short line. Image spec: $spec" < /dev/null > "logs/$name.log" 2>&1
[ -s "raw/$name.png" ] && echo "ok $name" || echo "FAIL $name"
