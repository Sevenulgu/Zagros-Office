"""Bundle app/index.html, styles, scripts, icons and templates into build/Papyra.html."""
from pathlib import Path
from xml.etree import ElementTree as ET
import base64
import hashlib
import re
from PIL import Image, ImageDraw


def build_html(base=None, force_icons=False):
    base = Path(base) if base else Path(__file__).resolve().parents[1]
    app = base / 'app'
    svg_path, png_path, ico_path = app / 'papyra-mark.svg', app / 'papyra-mark.png', app / 'papyra.ico'
    need_icons = force_icons or not png_path.exists() or not ico_path.exists() or svg_path.stat().st_mtime > ico_path.stat().st_mtime
    if need_icons:
        # Render Windows icon sizes from the same vector shapes used by the editor.
        logo = ET.parse(svg_path).getroot()
        scale = 4
        im = Image.new('RGBA', (256 * scale, 256 * scale))
        pen = ImageDraw.Draw(im)
        for shape in logo:
            attr = shape.attrib
            if shape.tag.endswith('rect'):
                x, y, w, h, r = [int(attr[k]) for k in ('x', 'y', 'width', 'height', 'rx')]
                pen.rounded_rectangle(
                    (x * scale, y * scale, (x + w) * scale - 1, (y + h) * scale - 1),
                    radius=r * scale,
                    fill=attr['fill'],
                )
            else:
                points = [tuple(int(n) * scale for n in pair.split(',')) for pair in attr['points'].split()]
                pen.polygon(points, fill=attr['fill'])
        im.resize((384, 384), Image.Resampling.LANCZOS).save(png_path)
        sizes = [(s, s) for s in (16, 20, 24, 28, 32, 36, 40, 48, 56, 64, 72, 80, 96, 128, 256)]
        im.resize((256, 256), Image.Resampling.LANCZOS).save(ico_path, sizes=sizes)

    source = (app / 'index.html').read_text(encoding='utf-8')
    scripts = []
    for path in re.findall(r'<script defer src="([^"]+)"></script>', source):
        script = (app / path).read_text(encoding='utf-8').replace('</script', '<\\/script')
        if path == 'suite-xml.js':
            for ext in ('pptx', 'xlsx'):
                data = (app / 'templates' / ('blank.' + ext)).read_bytes()
                script = script.replace('__PAPYRA_' + ext.upper() + '__', base64.b64encode(data).decode('ascii'))
        scripts.append(script)

    hashes = ' '.join(
        "'sha256-" + base64.b64encode(hashlib.sha256(script.encode('utf-8')).digest()).decode('ascii') + "'"
        for script in scripts
    )
    source = source.replace(
        'src="papyra-mark.svg"',
        'src="data:image/svg+xml;base64,' + base64.b64encode((app / 'papyra-mark.svg').read_bytes()).decode('ascii') + '"',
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
