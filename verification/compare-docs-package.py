"""Verify the documentation repack preserves the complete RC.1 runtime."""
import json
import tarfile


def contents(version):
    with tarfile.open(f"release/jielliuq-{version}.tgz") as package:
        entries = {}
        for item in package:
            if not item.isfile() or item.name in entries:
                raise ValueError(item.name)
            entries[item.name] = (item.mode, package.extractfile(item).read())
    meta = json.loads(entries["package/package.json"][1])
    if meta.pop("version") != version:
        raise ValueError("Wrong package version")
    for name in ("README.md", "README.zh-CN.md", "AGENTS.md", "package.json"):
        entries.pop("package/" + name, None)
    return meta, entries


if contents("0.6.0-rc.1") != contents("0.6.0-rc.2"):
    raise SystemExit("Unexpected package change outside the guides and version field")
print("RC.1 and RC.2 have identical runtime, sources, declarations and dependencies")
