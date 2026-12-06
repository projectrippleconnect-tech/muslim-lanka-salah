"""Regression test: concise ACJU zone picker on the v32 web page (all three languages)."""
from pathlib import Path
import json
import os
import shutil
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
page_url = 'https://zone-picker.test/'
html = (root / 'live-v32.html').read_text(encoding='utf-8')
storage_key = 'salah_minimal_preview_v25'

with sync_playwright() as p:
    executable = os.environ.get('CHROMIUM_PATH') or os.environ.get('CHROME_PATH') or shutil.which('chromium') or shutil.which('google-chrome')
    browser = p.chromium.launch(executable_path=executable, headless=True, args=['--no-sandbox'])
    for lang in ('en', 'ta', 'si'):
        context = browser.new_context(viewport={'width': 390, 'height': 707}, service_workers='block')
        context.route('**/*', lambda route: route.fulfill(status=200, content_type='text/html; charset=utf-8', body=html) if route.request.url == page_url else route.fulfill(status=404, body='{}'))
        page = context.new_page()
        page.add_init_script('localStorage.setItem(' + json.dumps(storage_key) + ', ' +
                             json.dumps(json.dumps({'lang': lang, 'zone': 7, 'zoneConfirmed': True})) + ');')
        page.goto(page_url)
        page.locator('#locationButton').click()
        assert page.locator('#sheetTitle').inner_text() == page.evaluate("u('selectZone')")
        body = page.locator('#sheetBody')
        assert body.locator('select#zoneSelect').count() == 1
        assert body.locator('button').count() == 1
        assert body.locator('p, #zoneHint, label, .secondary-button').count() == 0
        select = body.locator('#zoneSelect')
        assert select.get_attribute('aria-label') == page.evaluate("u('selectZone')")
        assert select.locator('option').count() == 13
        assert select.input_value() == '7'
        assert body.locator('button').inner_text() == page.evaluate("u('useZone')")
        select.select_option('2')
        assert page.evaluate('state.zone') == 7, 'selection requires explicit confirmation'
        body.locator('button').click()
        assert page.locator('#overlay').is_hidden()
        saved = page.evaluate("JSON.parse(localStorage.getItem(" + json.dumps(storage_key) + "))")
        assert saved['zone'] == 2 and saved['zoneConfirmed'] is True
        page.evaluate('openZonesNew()')
        assert select.input_value() == '2'
        assert body.locator('p, #zoneHint, label, .secondary-button').count() == 0
        page.locator('#closeSheet').click()
        print('PASS', lang, 'compact picker, 13 zones, correct confirmation and persistence')
        context.close()
    browser.close()
