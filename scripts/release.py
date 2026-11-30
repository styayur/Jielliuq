"""Package already-built release artifacts. Run from the repository root."""
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import zipfile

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
with zipfile.ZipFile(archive, 'w', compression=zipfile.ZIP_DEFLATED) as bundle:
    for path in sorted(site.rglob('*')):
        if path.is_file():
            entry = zipfile.ZipInfo(path.relative_to(site).as_posix(), (2026, 11, 30, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            bundle.writestr(entry, path.read_bytes(), compress_type=zipfile.ZIP_DEFLATED)
patch = out / 'skimmer-v0.11.0.patch'
shutil.copyfile('integration/skimmer-v0.11.0.patch', patch)
manifest = ''.join(f'{hashlib.sha256(p.read_bytes()).hexdigest()}  {p.name}\n' for p in [tarball, archive, patch])
(out / 'SHA256SUMS.txt').write_bytes(manifest.encode('ascii'))
print(manifest)
