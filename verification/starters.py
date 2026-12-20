"""Install released starters in new directories outside the source checkout."""
import json
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile

root = Path(__file__).resolve().parents[1]
version = json.loads((root / 'package.json').read_text())['version']
npm = shutil.which('npm.cmd') or shutil.which('npm')
for name in ['minimal', 'three', 'agent', 'dynamic','pilot','adapter','v2w']:
    with TemporaryDirectory(prefix='jielliuq-dx-') as work:
        with ZipFile(root / f'release/jielliuq-{name}-{version}.zip') as bundle:
            bundle.extractall(work)
        def run(*args):
            subprocess.run(list(args), cwd=work, check=True)
        run(npm, 'ci' if (Path(work)/'package-lock.json').exists() else 'install',
            '--prefer-offline', '--no-audit', '--no-fund')
        if name in {'dynamic','pilot','adapter','v2w'}:
            run(npm, 'run', 'build')
            run(npm, 'start')
        elif name == 'minimal':
            run(npm, 'run', 'typecheck')
            run(npm, 'start')
        elif name == 'three':
            run(npm, 'run', 'build')
        else:
            run(npm, 'start')
            run(npm, 'run', 'replay')
            run('node', str(root / 'verification/agent-service.mjs'), work)
        print(name, 'OK', flush=True)
