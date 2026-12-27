#!/bin/zsh
cd "$(dirname "$0")" || exit 1
export PATH="/Library/TeX/texbin:/usr/bin:/bin:/usr/local/bin:/opt/homebrew/bin:$PATH"
echo "TopSight LaTeX · v0.5.0 · Local preview"
echo "Keep this window open. Press Control+C to stop the local server."
exec python3 -I -B server.py --open --demo
