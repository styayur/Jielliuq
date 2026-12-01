#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
bash preflight.sh
python3 prepare.py "$@"
docker compose up -d --build --wait --wait-timeout 3600
bash health.sh
