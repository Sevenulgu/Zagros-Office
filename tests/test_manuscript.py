"""Run with Papyra.html built by build/package.py and Playwright Chromium installed."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
page_path = Path(os.environ.get('PAPYRA_HTML', 'build/Papyra.html')).resolve()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('PAPYRA_CHROMIUM'))
    page = browser.new_page()
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.on('dialog', lambda dlg: dlg.accept())
    page.goto(page_path.as_uri())
    result = page.evaluate((root / 'manuscript.js').read_text(encoding='utf8'))
    print(result, errors, flush=True)
    assert result['passed'] == 100 and not errors
    browser.close()
