@echo off
setlocal
cd /d "%~dp0..\..\..\..\.."
if exist "tools\node.exe" (
  "tools\node.exe" "AI_BOT_CPP\ByBot\SDK\Overmind\tools\build.mjs"
) else (
  node "AI_BOT_CPP\ByBot\SDK\Overmind\tools\build.mjs"
)
if errorlevel 1 exit /b 1
echo KIMI_OVERMIND build complete. Author: Kimi K3.1 Pro Max
