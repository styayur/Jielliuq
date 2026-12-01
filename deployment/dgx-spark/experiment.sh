#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
dir=".runtime/results/$(date -u +%Y%m%dT%H%M%SZ)-$$"
mkdir -p "$dir"
docker compose exec -T vllm python -c "import urllib.request as u;print(u.urlopen('http://127.0.0.1:8000/metrics').read().decode())" > "$dir/metrics-before.txt"
nvidia-smi -q > "$dir/device.txt"
port=$(docker compose port web 80)
curl --fail-with-body --max-time 600 -X POST -H 'Content-Type: application/json' -d '{}' "http://$port/api/experiments" > "$dir/experiment.json"
docker compose exec -T vllm python -c "import urllib.request as u;print(u.urlopen('http://127.0.0.1:8000/metrics').read().decode())" > "$dir/metrics-after.txt"
python3 - "$dir/experiment.json" <<'PY'
import json,sys
r=json.load(open(sys.argv[1]))
print(json.dumps(dict(model=r['model'], completed=r['completed'], replay=r['verification'],
                      latency_ms=[d['latencyMs'] for d in r['decisions']], usage=[d['usage'] for d in r['decisions']])))
assert r['completed'] and r['verification']['exact']
PY
echo "$dir"
