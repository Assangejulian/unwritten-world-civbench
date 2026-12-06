#!/usr/bin/env bash
# Generates one image with the Codex CLI built-in image tool. Usage: gen-one.sh prompts/<name>.txt
# Same approach as art-source/epoch-redesign-20261205/gen-one.sh: the Windows "elevated" sandbox
# (codex-windows-sandbox-setup.exe) raised a UAC / sandbox prompt on every run, so each run bypasses
# it explicitly and also disables the turn-end notify hook for this process only. The user's global
# ~/.codex/config.toml is never edited. stdin is /dev/null so nothing waits for input.
cd "$(dirname "$0")"
f="$1"; name=$(basename "$f" .txt)
[ -s "raw/$name.png" ] && { echo "skip $name"; exit 0; }
C="${CODEX_BIN:-$(command -v codex || ls "${LOCALAPPDATA:-}"/OpenAI/Codex/bin/*/codex.exe 2>/dev/null | head -1)}"
spec=$(cat "$f")
"$C" exec --skip-git-repo-check --dangerously-bypass-approvals-and-sandbox -c model_reasoning_effort="low" -c 'notify=[]' -C "$(pwd)" "Use your built-in image generation tool exactly once to create the image described below, then copy the resulting PNG file into the current working directory as raw/$name.png. Do not create or edit any other file and do not run anything else. Reply with one short line. Image spec: $spec" < /dev/null > "logs/$name.log" 2>&1
[ -s "raw/$name.png" ] && echo "ok $name" || echo "FAIL $name"
