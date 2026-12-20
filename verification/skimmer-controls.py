"""Replay historical must-succeed and must-reject GLBs against a trial preview."""
import argparse
from collections import Counter
import json
from pathlib import Path
import subprocess

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('host', type=Path)
parser.add_argument('producer', type=Path)
parser.add_argument('url')
parser.add_argument('output', type=Path)
args = parser.parse_args()
output = args.output.resolve()
host = args.host.resolve()
original = host / 'acceptance/joint-flight/topogenesis/integrated-946d2f7e'
runner = Path(__file__).resolve().with_name('skimmer-control.mjs')
generator = args.producer.resolve() / 'tools/topogenesis.js'
cases = []
for panel in ('development', 'holdout', 'second-holdout', 'third-holdout'):
    for path in sorted((original / panel).glob('*.json')):
        row = json.loads(path.read_bytes())['experiment']
        if row['disposition'] in ('must-succeed', 'must-reject'):
            cases.append((path, row))
counts = Counter(row['disposition'] for _, row in cases)
if counts != {'must-succeed': 10, 'must-reject': 5}:
    raise ValueError(f'Unexpected frozen panel {counts}')

output.mkdir(parents=True, exist_ok=False)
for path, row in cases:
    prefix = output / path.stem
    subprocess.run(['node', generator, 'fixture', row['module'], str(row['seed']),
                    row['profile'], str(row['ruleRevision']), prefix], check=True)
    subprocess.run(['node', runner, args.url, prefix.with_suffix('.glb'),
                    prefix, path], cwd=host, check=True)
