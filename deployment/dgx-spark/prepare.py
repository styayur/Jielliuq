"""Prepare verified web and Agent files from a Release or a local artifact directory."""
import argparse
import hashlib
import io
from pathlib import Path
import urllib.request
import zipfile

VERSION = '0.3.0'
ROOT = Path(__file__).resolve().parent / '.runtime'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--release-dir', type=Path)
args = parser.parse_args()

def read(name):
    if args.release_dir:
        return (args.release_dir / name).read_bytes()
    url = f'https://github.com/styayur/Jielliuq/releases/download/v{VERSION}/{name}'
    with urllib.request.urlopen(url, timeout=180) as response:
        return response.read()

manifest = {name: digest for digest, name in (line.split() for line in read('SHA256SUMS.txt').decode().splitlines())}
for name, directory in [(f'jielliuq-agent-{VERSION}.zip', 'agent'), (f'jielliuq-lab-{VERSION}.zip', 'web'),
                        (f'skimmer-jielliuq-{VERSION}.zip', 'web/skimmer')]:
    data = read(name)
    if hashlib.sha256(data).hexdigest() != manifest[name]:
        raise ValueError(f'Checksum mismatch for {name}')
    dest = ROOT / directory
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        for member in archive.namelist():
            if not (dest / member).resolve().is_relative_to(dest.resolve()):
                raise ValueError(f'Invalid archive path {member}')
        archive.extractall(dest)
    print(f'Prepared {name} in {directory}')
