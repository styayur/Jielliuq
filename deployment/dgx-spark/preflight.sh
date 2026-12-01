#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
[[ "$(uname -s)/$(uname -m)" == Linux/aarch64 ]] || { echo "Run on a Linux ARM64 DGX Spark"; exit 1; }
command -v python3
docker info >/dev/null
docker compose config --quiet
nvidia-smi --query-gpu=name,driver_version --format=csv
nvidia-smi --query-gpu=name --format=csv,noheader | grep -qi GB10 || { echo "GB10 GPU required"; exit 1; }
command -v curl
df -h .
grep MemTotal /proc/meminfo
docker compose pull vllm web
docker compose run --rm --no-deps --entrypoint nvidia-smi vllm -L
