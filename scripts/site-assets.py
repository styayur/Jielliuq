"""Complete a Vite Lab build with the same archives that third parties install."""
import json
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile

root = Path(__file__).resolve().parents[1]
site = root / "modelscope-upload"
out = root / "release"
out.mkdir(exist_ok=True)
npm = shutil.which("npm.cmd") or shutil.which("npm")
version = json.loads((root / "package.json").read_text())["version"]
subprocess.run([npm, "pack", "--pack-destination", str(out), "--silent"], cwd=root, check=True)
tgz = out / f"jielliuq-{version}.tgz"

def copy(source, dest):
    dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(source, dest)

copy(tgz, site / "vendor" / tgz.name)
copy(root / "docs/START.md", site / "guide.md")
copy(root / "docs/GEOMETRY.md", site / "GEOMETRY.md")
copy(root / "docs/ADAPTIVE.md", site / "ADAPTIVE.md")
readme = (root / "examples/lab/public/README.txt").read_text(encoding="utf8")
(site / "README.txt").write_text(f"Jielliuq SDK {version}\n{readme}", encoding="utf8")
guide = (site / "guide.md").read_text(encoding="utf8")
intro = guide.split("\n## ", 1)[0].rstrip()
historical = (root / "llms.txt").read_text(encoding="utf8")
(site / "llms.txt").write_text(f"{intro}\n\n{historical}", encoding="utf8")
subprocess.run(["node", "scripts/replay-model-inputs.mjs"], cwd=root, check=True)
copy(out / "model.json", site / "evidence/model.json")
copy(root / "acceptance/v030/model.json", site / "evidence/model-v030.json")

for name in ("minimal", "three", "agent", "dynamic", "pilot", "adapter", "v2w"):
    archive = out / f"jielliuq-{name}-{version}.zip"
    if name == "three":
        subprocess.run(["node", "examples/lab/pack-three.mjs", str(tgz), str(archive)], cwd=root, check=True)
    else:
        with TemporaryDirectory(prefix="jielliuq-starter-") as directory:
            stage = Path(directory)
            copy(tgz, stage / "vendor" / tgz.name)
            for notice in ["LICENSE", "CREDITS.md"]:
                copy(root / notice, stage / notice)
            if name in {"dynamic", "pilot", "adapter", "v2w"}:
                copy(root / "examples/rigid" / (name+".mjs"), stage / "demo.mjs")
                copy(root / "docs/RIGID.md", stage / "RIGID.md")
                if name == "v2w":
                    copy(root / "examples/lab/public/migration.json", stage / "migration.json")
                pkg = {"private": True, "type": "module", "scripts": {"start":"node demo.mjs", "build":"node --check demo.mjs"}}
                instructions = "Run npm ci, npm run build and npm start using Node 24. See RIGID.md. 本地安装后运行，详见 RIGID.md。"
            elif name == "minimal":
                for f in (root / "examples/consumer").iterdir():
                    if f.is_file():
                        copy(f, stage / f.name)
                pkg = json.loads((stage / "package.json").read_text())
                instructions = "Run npm ci, npm run typecheck and npm start. The finite slope must reach GLIDING at tick 96. Edit consumer.mjs to change the geometry or inputs."
            else:
                for f in ["demo.mjs", "pilot.mjs", "model.mjs"]:
                    copy(root / "examples/agent-test" / f, stage / f)
                # The historical model experiment keeps its original engine identity in the Lab.
                subprocess.run(["node", "examples/agent-test/demo.mjs", "--record", str(stage / "recording.json")],
                               cwd=root, check=True)
                pkg = {"private": True, "type": "module", "scripts": {"start": "node demo.mjs", "model": "node model.mjs", "replay": "node model.mjs --replay recording.json"}}
                instructions = "Run npm ci and npm start for a scripted pilot. Run npm run replay to verify the included scripted wall flight offline. Set DEEPSEEK_API_KEY and run npm run model -- new-flight.json for a fresh DeepSeek flight. For vLLM set JIELLIUQ_MODEL and JIELLIUQ_MODEL_URL to the model name and full chat-completions endpoint. See API.md."
                copy(root / "docs/API.md", stage / "API.md")
            pkg.update(name=f"jielliuq-{name}-starter", version=version, license="AGPL-3.0-only",
                       dependencies={"jielliuq": f"file:vendor/{tgz.name}", "three": "0.187.0"})
            (stage / "package.json").write_text(json.dumps(pkg, indent=2) + "\n", encoding="utf8")
            (stage / "README.md").write_text(f"# Jielliuq {name} starter\n\n{instructions}\n", encoding="utf8")
            subprocess.run([npm, "install", "--package-lock-only", "--ignore-scripts", "--prefer-offline", "--no-audit", "--no-fund"], cwd=stage, check=True)
            with ZipFile(archive, "w", compression=ZIP_DEFLATED) as bundle:
                for f in sorted(stage.rglob("*")):
                    if f.is_file():
                        bundle.write(f, f.relative_to(stage))
    copy(archive, site / "starters" / (name + ".zip"))
