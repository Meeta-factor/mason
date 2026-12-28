"""Exercise the APK's offline UI in mobile Chromium with a stub Android bridge."""
import json
import os
from pathlib import Path
import sys
from zipfile import ZipFile

from playwright.sync_api import sync_playwright


def assets(apk):
    with ZipFile(apk) as archive:
        def read(name):
            return archive.read('assets/' + name).decode('utf-8')

        html = read('index.html')
        for name in ('diagram.js', 'app.js'):
            html = html.replace(f'<script src="{name}"></script>', '<script>' + read(name) + '</script>')
        html = html.replace('<link rel="stylesheet" href="style.css">', '<style>' + read('style.css') + '</style>')
        html = html.replace('<!-- katex-css -->', '<style>' + read('katex.css') + '</style>')
        html = html.replace('<!-- katex-js -->', '<script>' + read('katex.js') + '</script>')
        return html, json.loads(read('examples.json'))


def check(page, apk):
    html, catalog = assets(apk)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.evaluate("""cases=>window.Mason={
        examples:()=>JSON.stringify(cases), version:()=>'test', autoUpdate:()=>false,
        restore:()=>'', save:data=>window.saved=data, expandDiagram:on=>window.full=on
    }""", catalog)
    page.set_content(html)
    page.set_default_timeout(5000)

    def rotate(width, height):
        page.set_viewport_size({'width': width, 'height': height})
        page.evaluate('()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))')

    def fitted():
        assert page.evaluate("""()=>{
            const t=document.querySelector('#track'), g=document.querySelector('#graph');
            return t.clientWidth>0 && t.clientHeight>0 && t.scrollWidth<=t.clientWidth+1 &&
                   t.scrollHeight<=t.clientHeight+1 && g.clientWidth>0 && g.clientHeight>0;
        }""")

    def pick(key):
        page.click('#example')
        page.click(f'[data-example="{key}"]')

    count = 0
    for key, case in catalog.items():
        if ',' not in case['src'] + case['dst']:
            continue
        pick(key)
        count += 1
        saved = page.evaluate('window.saved')
        page.click('#expand')
        for w, h in [(393, 851), (851, 393)]:
            rotate(w, h)
            fitted()
            assert page.evaluate('full && window.saved') == saved
            assert page.locator('#graph path[data-from]').count() == len(case['edges'])
            points = page.evaluate("""()=>Object.fromEntries(
                [...document.querySelectorAll('circle[data-node]')].map(n=>
                    [n.dataset.node, [n.cx.baseVal.value, n.cy.baseVal.value]]))""")
            for port in ('src', 'dst'):
                names = case[port].split(',')
                x, y = zip(*(points[n] for n in names))
                assert len(set(x)) == 1 and list(y) == sorted(set(y)), (key, port)
                assert page.locator('#'+port).input_value().splitlines() == names
            assert points[case['src'].split(',')[0]][0] < points[case['dst'].split(',')[0]][0]
        page.click('#plus')
        page.click('#fit')
        fitted()
        page.click('#collapse')
        assert not page.evaluate('full')
    assert count > 0

    pick('load')
    page.click('#expand')
    session = page.context.new_cdp_session(page)

    def touch(kind, *xs):
        session.send('Input.dispatchTouchEvent', dict(type=kind, touchPoints=[
            dict(x=x, y=170, id=i) for i, x in enumerate(xs)]))

    def width():
        return page.locator('#graph').bounding_box()['width']

    initial = width()
    touch('touchStart', 395, 455)
    for dx in (20, 40, 70, 90, 120):
        touch('touchMove', 395-dx, 455+dx)
    touch('touchEnd')
    page.wait_for_function("w=>document.querySelector('#graph').clientWidth>w*2", arg=initial)
    left = page.evaluate("document.querySelector('#track').scrollLeft")
    touch('touchStart', 475)
    for x in (435, 395, 355):
        touch('touchMove', x)
    touch('touchEnd')
    page.wait_for_function("x=>document.querySelector('#track').scrollLeft>x+40", arg=left)
    rotate(393, 851)
    fitted()
    page.keyboard.press('Escape')
    page.wait_for_function('!window.full')
    assert page.is_visible('#editor')
    assert not errors, errors
    print(f'{count} multi-port models, rotation, pinch, drag, reset and exit passed')


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
        try:
            check(browser.new_page(is_mobile=True, has_touch=True, offline=True,
                                   viewport={'width': 393, 'height': 851}), Path(sys.argv[1]))
        finally:
            browser.close()
