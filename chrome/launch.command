#!/bin/zsh
cd "$(dirname "$0")" || exit 1
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
if ! command -v node >/dev/null; then
  echo '找不到 Node.js。请先安装 Node.js，再运行此启动脚本。'
  read -k 1 '?按任意键退出…'
  exit 1
fi
if ! curl --silent --fail http://localhost:4173/ >/dev/null; then
  nohup node serve.cjs > /private/tmp/squoosh-batch-chrome.log 2>&1 < /dev/null &
  sleep 1
fi
open -a 'Google Chrome' 'http://localhost:4173/'
