"""Localize static program literals when bundling, never text supplied by a user."""
import json
import re

QUOTED = re.compile(r"""(?:'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*")""")

class Languages:
    def __init__(self, app):
        data = json.loads((app / 'da-DK.json').read_text(encoding='utf-8'))
        self.labels = data['html']
        self.messages = data['messages']

    def translate(self, path, source):
        if path == 'language259.js':
            return source.replace('/*INITIAL_LABELS*/{}', json.dumps(self.labels, ensure_ascii=False))
        if path.startswith('vendor/') or path in ('office2512.js','office2510.js','themes2510.js','office259.js','themes259.js','icons.js','release.js','suite-xml.js','formulas-13.js','formulas-14.js','sheet-calc.js'):
            return source
        def local(match):
            raw = match.group()
            if raw[1:-1] == 'sv-SE' and re.search(r'(?:toLocale\w*|Intl\.\w+)\($',source[max(0,match.start()-35):match.start()]):
                return "(window.ZagrosDanish?'da-DK':'sv-SE')"
            if '<' in raw or '>' in raw:
                if not re.match(r'^</?(?:h[1-6]|p|strong|li|nav|table|div|td|tr)\b',raw[1:]):
                    return raw
            translation = self.messages.get(raw[1:-1])
            if not translation:
                return raw
            # A property name is program data, not a caption.
            if re.match(r'\s*:', source[match.end():match.end()+12]) and re.search(r'[{,]\s*$', source[max(0,match.start()-10):match.start()]):
                return raw
            return '(window.ZagrosDanish?' + json.dumps(translation,ensure_ascii=False) + ':' + raw + ')'
        return QUOTED.sub(local,source)
