"""Browser regression: no imagery until consent; opt-out removes imagery; policy visible."""
import json, os
from pathlib import Path
from playwright.sync_api import sync_playwright
html=Path('live-v33.html').read_text()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    ctx=browser.new_context(service_workers='block',viewport={'width':390,'height':844})
    page=ctx.new_page()
    errors=[]; imagery=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    def route(r):
        url=r.request.url
        if 'test.invalid/?api=settings' in url:
            r.fulfill(json={'settings':{'maps':{'enabled':True,'tiles':'https://api.maptiler.com/maps/test/{z}/{x}/{y}.png?key=mock'},'photos':{'enabled':True}}})
        elif url.startswith('https://api.maptiler.com/') or '?api=mosque-photo' in url:
            imagery.append(url); r.fulfill(status=404,body='')
        elif url=='https://test.invalid/':
            r.fulfill(content_type='text/html',body=html)
        elif '?api=mosques' in url:
            r.fulfill(json={'items':[]})
        else:
            r.fulfill(status=404,body='')
    ctx.route('**/*',route)
    page.goto('https://test.invalid/')
    page.locator('button[data-tab="nearby"]').click()
    page.wait_for_timeout(400)
    assert not imagery, imagery
    assert page.locator('#onlineImageryToggle').get_attribute('aria-pressed')=='false'
    page.locator('#onlineImageryToggle').click()
    assert page.locator('#onlineImageryToggle').get_attribute('aria-pressed')=='true'
    page.wait_for_timeout(400)
    assert imagery, 'consent should permit imagery'
    page.locator('#onlineImageryToggle').click()
    page.wait_for_timeout(400)
    assert page.locator('#onlineImageryToggle').get_attribute('aria-pressed')=='false'
    assert page.locator('#mosqueMapToggle').is_hidden()
    assert not page.locator('#mosqueResults img').count()
    assert page.evaluate("localStorage.getItem('ml.onlineImageryConsent.v1')") is None
    page.reload()
    page.locator('button[data-tab="nearby"]').click()
    assert page.locator('#onlineImageryToggle').get_attribute('aria-pressed')=='false'
    assert page.locator('#privacyPolicy').count()==1
    assert not errors, errors
    browser.close()
print('PASS browser imagery opt-in, revocation, reload and privacy policy')
