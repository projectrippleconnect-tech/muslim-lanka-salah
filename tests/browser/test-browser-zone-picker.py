"""Regression test: concise ACJU zone picker on the v32 web page (all three languages)."""
from pathlib import Path
import json
import os
import shutil
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[2]
page_url = 'https://zone-picker.test/'
html = (root / os.getenv('APP_HTML', 'app/snapshots/live-v32.html')).read_text(encoding='utf-8')
storage_key = 'salah_minimal_preview_v25'
labels = {
    'en': ('Choose ACJU zone', 'Use this zone'),
    'ta': ('ACJU பகுதியைத் தேர்வு செய்க', 'இந்தப் பகுதியைப் பயன்படுத்துக'),
    'si': ('ACJU ප්‍රදේශය තෝරන්න', 'මෙම ප්‍රදේශය භාවිත කරන්න'),
}


def saved(page):
    return page.evaluate('key => JSON.parse(localStorage.getItem(key))', storage_key)


with sync_playwright() as p:
    executable = os.environ.get('CHROMIUM_PATH') or os.environ.get('CHROME_PATH') or shutil.which('chromium') or shutil.which('google-chrome')
    browser = p.chromium.launch(executable_path=executable, headless=True, args=['--no-sandbox'])
    for lang, (title, action) in labels.items():
        context = browser.new_context(viewport={'width': 390, 'height': 707}, is_mobile=True, has_touch=True, service_workers='block')
        context.route('**/*', lambda route: route.fulfill(status=200, content_type='text/html; charset=utf-8', body=html) if route.request.url == page_url else route.fulfill(status=404, body='{}'))
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        # Seed once; reloading must retain the user's confirmed selection.
        page.add_init_script('if (!localStorage.getItem(' + json.dumps(storage_key) + ')) localStorage.setItem(' +
                             json.dumps(storage_key) + ', ' +
                             json.dumps(json.dumps({'lang': lang, 'zone': 7, 'zoneConfirmed': True})) + ');')
        page.goto(page_url)
        page.locator('#locationButton').click()
        assert page.locator('#sheetTitle').inner_text() == title
        body = page.locator('#sheetBody')
        assert body.locator('select#zoneSelect').count() == 1
        assert body.locator('button').count() == 1
        assert body.locator('p, #zoneHint, label, .secondary-button').count() == 0
        select = body.locator('#zoneSelect')
        assert select.get_attribute('aria-label') == title
        assert select.locator('option').count() == 13
        assert select.locator('option').evaluate_all('opts => opts.map(o => o.value)') == [str(n) for n in range(1, 14)]
        assert select.input_value() == '7'
        assert body.locator('button').inner_text() == action
        select.select_option('2')
        assert saved(page)['zone'] == 7, 'selection requires explicit confirmation'
        assert 'Zone 07' in page.locator('#locationLabel').inner_text()
        page.locator('#closeSheet').click()
        page.locator('#locationButton').click()
        assert select.input_value() == '7', 'closing without confirmation must discard the selection'
        select.select_option('2')
        body.locator('button').click()
        assert page.locator('#overlay').is_hidden()
        assert saved(page)['zone'] == 2 and saved(page)['zoneConfirmed'] is True
        assert 'Zone 02' in page.locator('#locationLabel').inner_text()
        page.reload()
        page.locator('#locationButton').click()
        assert select.input_value() == '2'
        assert body.locator('p, #zoneHint, label, .secondary-button').count() == 0
        page.locator('#closeSheet').click()
        assert not errors, errors
        print('PASS', lang, 'compact picker, 13 zones, correct confirmation, cancellation and reload persistence')
        context.close()
    browser.close()
