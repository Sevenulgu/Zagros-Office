"""Bundle app/index.html, styles, scripts, icons and templates into build/Papyra.html."""
from pathlib import Path
import base64
import hashlib
import re
from PIL import Image
from localize import Languages


def build_html(base=None, force_icons=False):
    base = Path(base) if base else Path(__file__).resolve().parents[1]
    app = base / 'app'
    # Use the packaged artwork consistently in the HTML, launcher and installer.
    if force_icons:
        with Image.open(app / 'papyra.ico') as icon:
            if not {(16, 16), (32, 32), (48, 48), (256, 256)} <= icon.ico.sizes():
                raise ValueError('Windows icon sizes missing')

    source = (app / 'index.html').read_text(encoding='utf-8')
    scripts = []
    languages = Languages(app)
    for path in re.findall(r'<script defer src="([^"]+)"></script>', source):
        script = (app / path).read_text(encoding='utf-8').replace('</script', '<\\/script')
        if path == 'suite-xml.js':
            for ext in ('pptx', 'xlsx'):
                data = (app / 'templates' / ('blank.' + ext)).read_bytes()
                script = script.replace('__PAPYRA_' + ext.upper() + '__', base64.b64encode(data).decode('ascii'))
        scripts.append(languages.translate(path, script))

    hashes = ' '.join(
        "'sha256-" + base64.b64encode(hashlib.sha256(script.encode('utf-8')).digest()).decode('ascii') + "'"
        for script in scripts
    )
    source = source.replace(
        'src="papyra-mark.png"',
        'src="data:image/png;base64,' + base64.b64encode((app / 'papyra-mark.png').read_bytes()).decode('ascii') + '"',
    )
    source = re.sub(r'<script defer src="[^"]+"></script>', '', source)
    source = source.replace("script-src 'self'", 'script-src ' + hashes).replace(
        "img-src 'self' data: blob:", 'img-src data: blob:'
    )
    source = source.replace(
        'href="papyra.ico"',
        'href="data:image/x-icon;base64,' + base64.b64encode((app / 'papyra.ico').read_bytes()).decode('ascii') + '"',
    )
    for stylesheet in ('style.css', 'studio-shell.css'):
        source = source.replace(
            f'<link rel="stylesheet" href="{stylesheet}">',
            '<style>' + (app / stylesheet).read_text(encoding='utf-8') + '</style>',
        )
    source = source.replace('</body>', ''.join('<script>' + script + '</script>' for script in scripts) + '</body>')
    out_file = base / 'build' / 'Papyra.html'
    out_file.write_text(source, encoding='utf-8')
    return out_file


if __name__ == '__main__':
    target = build_html()
    print(target, target.stat().st_size)
