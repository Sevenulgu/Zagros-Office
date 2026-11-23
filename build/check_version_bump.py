"""Verify in CI pull requests that app/release.js version increased when app/, windows/, or build/ changed."""
import re
import subprocess
import sys

VERSION_RE = re.compile(r"version:\s*'(\d+\.\d+(?:\.\d+)?)'")


def to_tuple(ver):
    parts = [int(x) for x in ver.split('.')]
    while len(parts) < 3:
        parts.append(0)
    return tuple(parts[:3])


def main():
    base_ref = sys.argv[1] if len(sys.argv) > 1 else 'origin/main'
    changed = subprocess.check_output(['git', 'diff', '--name-only', f'{base_ref}...HEAD'], text=True).splitlines()
    needs_bump = any(p.startswith(('app/', 'windows/', 'build/')) for p in changed)
    if not needs_bump:
        print('Inga ändringar i app/, windows/ eller build/ — versionshöjning krävs ej.')
        return
    base_txt = subprocess.check_output(['git', 'show', f'{base_ref}:app/release.js'], text=True)
    with open('app/release.js', encoding='utf-8') as f:
        head_txt = f.read()
    bm, hm = VERSION_RE.search(base_txt), VERSION_RE.search(head_txt)
    if not bm or not hm:
        sys.exit('Kunde inte läsa versionsnummer ur app/release.js.')
    bv, hv = bm.group(1), hm.group(1)
    print(f'Versionskontroll: {bv} -> {hv}')
    if to_tuple(hv) <= to_tuple(bv):
        sys.exit(
            f'Versionsnumret i app/release.js måste höjas vid varje ändring/förbättring ({bv} -> {hv}). '
            'Kör: python3 build/bump_version.py patch|minor|major'
        )
    print('Versionshöjning godkänd.')


if __name__ == '__main__':
    main()
