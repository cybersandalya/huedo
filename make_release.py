"""Build the VPS source archive without local settings, accounts or credentials."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parent
FILES = """
.dockerignore .env.example .gitignore Dockerfile compose.yaml init.sql nginx.conf.template
requirements.txt requirements-release.txt manage.py package.json pnpm-lock.yaml pnpm-workspace.yaml
static/logo.svg DEPLOY.md backup.sh
""".split()
for folder, suffixes in [("desk", {".py", ".html"}), ("office", {".py"}), ("src", {".jsx", ".css"})]:
    FILES.extend(sorted(p.relative_to(ROOT).as_posix() for p in (ROOT / folder).rglob("*")
                        if p.suffix in suffixes and not p.is_symlink() and p.is_file()))

if __name__ == "__main__":
    path = ROOT / "lotos-11.0.1-rc1.zip"
    with ZipFile(path, "w", ZIP_DEFLATED) as archive:
        for name in FILES:
            source = ROOT / name
            if source.is_symlink() or not source.resolve().is_relative_to(ROOT):
                raise ValueError(name)
            archive.writestr(name, source.read_text(encoding="utf-8-sig").encode("utf-8"))
    with ZipFile(path) as archive:
        assert archive.testzip() is None
        assert set(archive.namelist()) == set(FILES)
        print(path.name, len(FILES), "files")
