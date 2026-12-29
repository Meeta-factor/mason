"""Exercise drag editing against packaged assets and round-trip the bridge payload."""
import base64
import json
import os
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright
from viewer_check import assets
from test_bridge import run
from bridge import export_csv, import_csv


def check(page, apk):
    html, cases = assets(apk)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_default_timeout(4000)
    page.evaluate("""cases=>window.Mason={
        examples:()=>JSON.stringify(cases), version:()=>'test', autoUpdate:()=>false,
        colors:()=>'{}', theme:()=>'system', isDark:()=>false,
        restore:()=>'', save:data=>window.saved=data, expandDiagram:on=>window.full=on,
        exportCsv:data=>window.exported=data, solve:data=>window.solved=data
    }""", cases)
    page.set_content(html)
    page.evaluate("()=>document.fonts.ready")
    session = page.context.new_cdp_session(page)

    def drag(a, b):
        def touch(kind, *points):
            session.send('Input.dispatchTouchEvent', dict(type=kind, touchPoints=[
                dict(x=x, y=y, id=0) for x, y in points]))
        touch('touchStart', a)
        for i in range(1, 6):
            touch('touchMove', tuple(x+(y-x)*i/5 for x, y in zip(a, b)))
        touch('touchEnd')

    def shot(name):
        if os.getenv('SKETCH_SHOTS'):
            page.screenshot(path=name+'.png')

    def gain(value):
        page.fill('#gainInput', value)
        page.tap('#saveItem')
        page.wait_for_selector('#inspector',state='hidden')

    def saved():
        return json.loads(page.evaluate('window.saved'))

    def export():
        page.tap('#exportCsv')
        result = json.loads(export_csv(page.evaluate('window.exported')))
        assert 'csv' in result, result
        page.evaluate('window.exportFinished()')
        return json.loads(import_csv(base64.b64encode(result['csv'].encode())))

    tap = page.tap
    original = saved()
    tap('#editGraph')
    tap('#clearSketch')
    tap('#discardSketch')
    assert saved() == original
    tap('#editGraph')
    tap('#clearSketch')
    pts = [(62, 385), (325, 385), (190, 564)]
    for p in pts[:2]:
        page.touchscreen.tap(*p)
    assert page.locator('#canvas circle').count() == 2
    for i, value in enumerate(['G1', 'G2', '-H']):
        drag(pts[int(i==2)], pts[int(i!=2)])
        if i == 1:
            shot('newGain')
        gain(value)
    shot('drawn')
    assert page.locator('#canvas .branch').count() == 3
    tap('#canvas .gainBox[data-edge="1"]')
    gain('K')
    assert page.locator('#canvas .branch[data-edge="1"]').get_attribute('data-gain') == 'K'
    tap('#undoSketch')
    tap('#applySketch')
    shot('committed')
    data = saved()
    assert data['edges'] == [['x1', 'x2', 'G1'], ['x1', 'x2', 'G2'], ['x2', 'x1', '-H']], data
    assert (data['src'], data['dst']) == ('x1', 'x2')
    assert page.locator('#rows > div').count() == 3
    tap('#graph .gainBox[data-edge="1"]')
    assert page.locator('#graph .branch.lit').get_attribute('data-edge') == '1'
    parsed = export()
    for field in ('edges', 'src', 'dst'):
        assert data[field] == parsed[field]
    tap('#solve')
    request = json.loads(page.evaluate('window.solved'))
    result = run(request['edges'], request['src'], request['dst'])
    assert result['text'] == run(parsed['edges'], parsed['src'], parsed['dst'])['text']
    print(result['text'], flush=True)
    page.evaluate('result=>receive(result)', result)
    assert page.locator('#eq .katex').count()
    tap('#back')
    tap('#editGraph')
    tap('#moveMode')
    drag(pts[1], (312, 453))
    tap('#wireMode')
    page.touchscreen.tap(*pts[2])
    page.touchscreen.tap(*pts[2])
    page.select_option('#portRole', 'src')
    tap('#saveItem')
    page.touchscreen.tap(312, 453)
    page.select_option('#portRole', 'dst')
    tap('#saveItem')
    drag(pts[2], (312, 453))
    gain('K')
    page.touchscreen.tap(*pts[2])
    tap('#addLoop')
    gain('-A')
    shot('mimo')
    tap('#canvas .gainBox[data-edge="4"]')
    tap('#removeItem')
    tap('#undoSketch')
    tap('#applySketch')
    mimo = saved()
    assert mimo['layout']['nodes'][1]['x'] == 312
    assert mimo['src'] == 'x1,x3' and mimo['dst'] == 'x2'
    assert mimo['edges'][-1] == ['x3', 'x3', '-A']
    parsed = export()
    assert all(parsed[k] == mimo[k] for k in ('edges','src','dst'))
    page.evaluate("()=>load(JSON.parse(window.saved))")
    assert saved() == mimo
    tap('#editGraph')
    page.touchscreen.tap(*pts[2])
    tap('#removeItem')
    assert page.locator('#canvas .branch').count() == 3
    page.keyboard.press('Escape')
    assert saved() == mimo
    assert not errors, errors
    print('Touch wiring, parallel edits, movement, ports, undo, delete, CSV round-trip and solve passed')


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
        try:
            check(browser.new_page(is_mobile=True, has_touch=True, offline=True,
                                   viewport={'width': 393, 'height': 851}), Path(sys.argv[1]))
        finally:
            browser.close()
