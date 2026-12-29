#!/bin/bash
# Cloud sessions start fresh, so the browser must be installed each time. Skip on local machines.
[ "$CLAUDE_CODE_REMOTE" = "true" ] || exit 0
command -v playwright-cli >/dev/null || npm install -g @playwright/cli@latest || { echo "playwright-cli install failed"; exit 1; }
playwright-cli install-browser chromium --with-deps || { echo "Chromium install failed"; exit 1; }
# Game-Anything CLI used by the ga-* skills. Pinned so a new release cannot change sessions unnoticed.
command -v ga >/dev/null || npm install -g game-anything@0.1.4 || { echo "game-anything install failed"; exit 1; }
