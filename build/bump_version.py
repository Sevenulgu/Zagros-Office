"""Bump the Zagros Office version in app/release.js and README.md.

Usage:
    python3 build/bump_version.py patch   # 20.0.0 -> 20.0.1
    python3 build/bump_version.py minor   # 20.0.0 -> 20.1.0
    python3 build/bump_version.py major   # 20.0.0 -> 21.0.0
    python3 build/bump_version.py 20.0.0  # set explicit version
"""
from pathlib import Path
import re
import sys

BASE = Path(__file__).resolve().parents[1]
RELEASE_JS = BASE / 'app' / 'release.js'
README = BASE / 'README.md'
VERSION_RE = re.compile(r"(version:\s*')(\d+\.\d+(?:\.\d+)?)(')")


def parse_version(text):
    m = VERSION_RE.search(text)
    if not m:
        raise ValueError('Kunde inte läsa versionsnummer i app/release.js')
    return m.group(2)


def compute_next(current, arg):
    parts = [int(x) for x in current.split('.')]
    while len(parts) < 3:
        parts.append(0)
    if arg == 'patch':
        parts[2] += 1
    elif arg == 'minor':
        parts[1] += 1
        parts[2] = 0
    elif arg == 'major':
        parts[0] += 1
        parts[1] = 0
        parts[2] = 0
    elif re.fullmatch(r'\d+\.\d+\.\d+', arg):
        parts = [int(x) for x in arg.split('.')]
    else:
        raise SystemExit('Ange patch, minor, major eller ett versionsnummer (t.ex. 20.0.0).')
    return '.'.join(str(p) for p in parts)


def main():
    arg = sys.argv[1] if len(sys.argv) > 1 else 'patch'
    rel_text = RELEASE_JS.read_text(encoding='utf-8')
    old_ver = parse_version(rel_text)
    new_ver = compute_next(old_ver, arg)
    if new_ver == old_ver:
        print(f'Versionen är redan {new_ver}')
        return

    updated_rel = VERSION_RE.sub(rf'\g<1>{new_ver}\g<3>', rel_text, count=1)
    RELEASE_JS.write_text(updated_rel, encoding='utf-8')

    if README.exists():
        readme_text = README.read_text(encoding='utf-8')
        readme_text = re.sub(
            r'Senaste version:\s*`\d+\.\d+(?:\.\d+)?`',
            f'Senaste version: `{new_ver}`',
            readme_text,
        )
        readme_text = re.sub(
            r'Zagros%20Office%20\d+\.\d+(?:\.\d+)?',
            f'Zagros%20Office%20{new_ver}',
            readme_text,
        )
        readme_text = re.sub(
            r'Zagros Office \d+\.\d+(?:\.\d+)? för Windows',
            f'Zagros Office {new_ver} för Windows',
            readme_text,
        )
        readme_text = re.sub(
            r'/releases/download/v\d+\.\d+(?:\.\d+)?/Zagros-Office-\d+\.\d+(?:\.\d+)?-Installera\.exe',
            f'/releases/download/v{new_ver}/Zagros-Office-{new_ver}-Installera.exe',
            readme_text,
        )
        readme_text = re.sub(
            r'/releases/download/v\d+\.\d+(?:\.\d+)?/Zagros-Office-\d+\.\d+(?:\.\d+)?-Windows\.zip',
            f'/releases/download/v{new_ver}/Zagros-Office-{new_ver}-Windows.zip',
            readme_text,
        )
        readme_text = re.sub(
            r'Zagros-Office-\d+\.\d+(?:\.\d+)?-Windows\.zip',
            f'Zagros-Office-{new_ver}-Windows.zip',
            readme_text,
        )
        readme_text = re.sub(
            r'Zagros-Office-\d+\.\d+(?:\.\d+)?-Installera\.exe',
            f'Zagros-Office-{new_ver}-Installera.exe',
            readme_text,
        )
        README.write_text(readme_text, encoding='utf-8')

    print(f'Versionsnummer uppdaterat: {old_ver} -> {new_ver}')


if __name__ == '__main__':
    main()
