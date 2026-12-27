#!/bin/zsh
cd "$(dirname "$0")" || exit 1
export PATH="/Library/TeX/texbin:/usr/bin:/bin:/usr/local/bin:/opt/homebrew/bin:$PATH"
echo "TopSight LaTeX · v0.5.1 · Local preview"
echo "请保持这个窗口打开。按 Control + C 停止本机服务。"
exec python3 -I -B server.py --open
