"""Package already-built release artifacts. Run from the repository root."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import zipfile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--skimmer', type=Path, required=True, help='Patched Skimmer checkout with a completed dist build')
host = parser.parse_args().skimmer.resolve()
version = json.loads(Path('package.json').read_text())['version']
out = Path('release')
out.mkdir(exist_ok=True)
subprocess.run([shutil.which('npm.cmd') or shutil.which('npm'), 'pack', '--pack-destination', str(out), '--silent'], check=True)
tarball = out / f'jielliuq-{version}.tgz'
archive = out / f'jielliuq-lab-{version}.zip'
site = Path('modelscope-upload')
for required in ['index.html', 'README.txt', 'LICENSE.txt', 'worlds/glide-gallery.glb']:
    if not (site / required).is_file():
        raise ValueError(f'Missing {required}')

def archive_tree(root, destination, paths):
    with zipfile.ZipFile(destination, 'w') as bundle:
        for path in sorted(paths):
            if path.is_file():
                entry = zipfile.ZipInfo(path.relative_to(root).as_posix(), (2026, 12, 1, 0, 0, 0))
                entry.create_system = 3
                entry.external_attr = 0o100644 << 16
                bundle.writestr(entry, path.read_bytes(), compress_type=zipfile.ZIP_DEFLATED)

vendor = host / 'vendor' / tarball.name
if vendor.read_bytes() != tarball.read_bytes():
    raise ValueError('Skimmer vendor tarball differs from release')
build = json.loads((host / 'dist/build-info.json').read_text())
revision = subprocess.check_output(['git','rev-parse','HEAD'],cwd=host,text=True).strip()
if build['sourceCommit'] != revision or build['dirty']:
    raise ValueError('Rebuild the committed Skimmer worktree')
archive_tree(site, archive, (p for p in site.rglob('*') if p.relative_to(site).parts[0] != 'skimmer'))
game = out / f'skimmer-jielliuq-{version}.zip'
archive_tree(host / 'dist', game, (host / 'dist').rglob('*'))
# Vite empties modelscope-upload on a full production build.
shutil.copytree(host / 'dist', site / 'skimmer', dirs_exist_ok=True)
patch = out / 'skimmer-v0.11.0.patch'
shutil.copyfile('integration/skimmer-v0.11.0.patch', patch)
deploy = Path('deployment/dgx-spark')
kit = out / f'jielliuq-spark-{version}.zip'
archive_tree(deploy, kit, [deploy / n for n in ['compose.yaml', 'Dockerfile', 'service.mjs', 'nginx.conf', '.env.example', '.dockerignore', 'README.md', 'preflight.sh', 'prepare.py', 'start.sh', 'health.sh', 'experiment.sh']])
starters = [out / f'jielliuq-{name}-{version}.zip' for name in ['minimal', 'three', 'agent']]
for starter in starters:
    with zipfile.ZipFile(starter) as packed:
        if packed.read('vendor/' + tarball.name) != tarball.read_bytes():
            raise ValueError(f'Stale vendor in {starter.name}')
if (site / 'vendor' / tarball.name).read_bytes() != tarball.read_bytes():
    raise ValueError('Rebuild Lab with release tgz')
manifest = ''.join(f'{hashlib.sha256(p.read_bytes()).hexdigest()}  {p.name}\n' for p in [tarball, archive, game, patch, *starters, kit])
(out / 'SHA256SUMS.txt').write_bytes(manifest.encode('ascii'))
print(manifest)
