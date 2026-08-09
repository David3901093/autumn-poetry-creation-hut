#!/usr/bin/env bash
# install-zcode-assets.sh
# Mac/Linux 包装器：调用 Node.js 跑真正的安装逻辑。
# 用法：
#   ./scripts/install-zcode-assets.sh          # 安装/更新
#   ./scripts/install-zcode-assets.sh --check  # 只检查不写入
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

if ! command -v node >/dev/null 2>&1; then
  echo "✗ 未找到 node。请先安装 Node.js（建议 18+）。"
  exit 1
fi

exec node "$REPO_ROOT/scripts/install-zcode-assets.mjs" "$@"
