#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
docker compose ps
docker compose exec -T vllm python -c "import json,urllib.request as u; m=json.load(u.urlopen('http://127.0.0.1:8000/v1/models')); assert any(x['id']=='jielliuq-pilot' for x in m['data']);print('vLLM ready')"
docker compose exec -T web wget -qO- http://127.0.0.1/healthz
