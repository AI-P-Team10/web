#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "[오류] Node.js와 npm이 설치되어 있어야 합니다. (https://nodejs.org)" >&2
  exit 1
fi

if [ ! -f .env ] && [ -f .env.example ]; then
  cp .env.example .env
  echo "[안내] .env 파일이 없어 .env.example을 복사했습니다."
fi

if [ $# -ge 1 ] && [ -n "$1" ]; then
  export VITE_API_PROXY_TARGET="$1"
  echo "[안내] API 프록시 대상: $VITE_API_PROXY_TARGET"
fi

if [ ! -d node_modules ]; then
  echo "[안내] 의존성을 설치합니다 (npm install)..."
  npm install
fi

echo "[안내] SafeLog 관리자 웹 개발 서버를 시작합니다 (http://localhost:3000)..."
exec npm run dev -- --host
