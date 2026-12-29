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
        for name in ('locale.js', 'diagram.js', 'colors.js', 'sketch.js', 'library.js', 'tutorial.js', 'app.js', 'figure.js'):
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
        colors:()=>window.colorsSaved||'{}', setColors:value=>window.colorsSaved=value,
        theme:()=>window.preference||'system',
        setTheme:mode=>window.preference=mode,
        isDark:()=>Mason.theme()==='system'?!!window.night:Mason.theme()==='dark',
        restore:()=>'', save:data=>window.saved=data, expandDiagram:on=>window.full=on,
        chooseTheme:()=>window.themeRequested=true,
        chooseCsv:()=>window.csvRequested=true, solve:data=>window.solved=data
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

    def theme(mode):
        page.tap('#theme')
        page.tap(f'#themePanel input[value="{mode}"]')
        assert not page.is_visible('#themePanel')
        assert page.evaluate('Mason.theme()') == mode

    def palette():
        return page.evaluate("""()=>['body', '#rows input', '#catalog', '.formula', 'footer'].map(
            selector=>getComputedStyle(document.querySelector(selector)).backgroundColor)""")

    light = palette()
    assert page.evaluate('Mason.theme()') == 'system'
    theme('dark')
    dark = palette()
    assert all(a != b for a, b in zip(light, dark))
    theme('light')
    page.evaluate('()=>{window.night=true; window.syncTheme()}')
    assert palette() == light
    theme('system')
    assert palette() == dark
    page.evaluate('()=>{window.night=false; window.syncTheme()}')
    assert palette() == light

    page.tap('#theme')
    page.tap('#importTheme')
    assert page.evaluate('window.themeRequested')
    page.evaluate("themeResult('cancel','','')")
    assert page.evaluate('Mason.colors()') == '{}'
    page.tap('#importTheme')
    page.evaluate("""themeResult('parsed',JSON.stringify({error:'格式错误'}),'bad.yaml')""")
    assert page.is_visible('#themeError')
    page.tap('#importTheme')
    custom = dict(accent='#3562d5', plot='#101d39', forward='#70d9ff', reverse='#ff9e86', highlight='#ffe16f')
    page.evaluate("colors=>themeResult('parsed',JSON.stringify({colors}),'Ocean.yml')", custom)
    assert page.locator('#importName').inner_text() == 'Ocean.yml'
    assert page.evaluate('Mason.colors()') == '{}'
    page.tap('#saveColors')
    assert json.loads(page.evaluate('Mason.colors()')) == custom
    page.evaluate('window.syncTheme()')
    assert page.locator('#plot').evaluate('e=>getComputedStyle(e).backgroundColor') == 'rgb(16, 29, 57)'
    assert page.locator('#tip0 path').evaluate('e=>getComputedStyle(e).fill') == 'rgb(112, 217, 255)'
    assert page.locator('.branch[data-tip="1"]').first.evaluate('e=>getComputedStyle(e).stroke') == 'rgb(255, 158, 134)'
    page.tap('#theme')
    page.tap('#customize')
    page.tap('[data-key="forward"]')
    page.fill('#hexColor', 'xyz')
    assert page.is_disabled('#saveColors')
    page.fill('#hexColor', '#123456')
    page.tap('#cancelColors')
    assert json.loads(page.evaluate('Mason.colors()')) == custom
    page.tap('#theme')
    page.tap('#customize')
    page.tap('#resetColors')
    page.tap('#saveColors')
    assert page.evaluate('Mason.colors()') == '{}'

    def labels(mode):
        page.tap('#theme')
        page.tap('#customize')
        page.select_option('#nodeLabels', mode)
        page.tap('#saveColors')
        assert page.evaluate("document.documentElement.dataset.nodeLabels") == mode

    original = page.evaluate('window.saved')
    page.locator('.gainBox[data-edge="1"]').tap()
    labels('ports')
    assert page.locator('#graph text').all_text_contents() == ['R', 'C']
    assert page.locator('[data-node="x"].endNode').get_attribute('r') == '5'
    assert page.locator('.branch.lit').get_attribute('data-edge') == '1'
    labels('none')
    assert not page.locator('#graph text').count()
    assert page.locator('circle[r="5"]').count() == 3
    assert page.evaluate('window.saved') == original
    page.locator('.gainBox[data-edge="2"]').tap()
    assert 'C → x' in page.locator('#picked').inner_text()
    page.evaluate("""()=>load({src:'R1,R2',dst:'C',verify:true,edges:[
        ['R1','x','A'],['R2','x','B'],['x','C','G1'],['x','C','G2'],['x','x','-H']
    ]})""")
    assert page.locator('circle[r="5"]').count() == 4
    assert page.evaluate("""()=>[...document.querySelectorAll('.branch')].every(
        p=>!p.getAttribute('d').includes('NaN') && p.getTotalLength()>10)""")
    page.locator('.gainBox[data-edge="3"]').tap()
    assert page.locator('.branch.lit').get_attribute('data-edge') == '3'
    labels('ports')
    assert page.locator('#graph text').count() == 3
    assert page.locator('.branch.lit').get_attribute('data-edge') == '3'
    labels('all')
    assert page.locator('#graph text').count() == 4
    page.evaluate("data=>load(JSON.parse(data))", original)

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

    def tap_path(i, fraction=0.96):
        point = page.evaluate("""([i, t])=>{
            const path=document.querySelectorAll('.branch')[i];
            const p=path.getPointAtLength(t*path.getTotalLength()).matrixTransform(path.getScreenCTM());
            return [p.x,p.y];
        }""", [i, fraction])
        page.touchscreen.tap(*point)

    def selected(i):
        assert page.evaluate('selectedEdge') == i
        assert page.locator('.branch.lit').count() == (i >= 0)
        assert page.locator('.gainBox.lit').count() == (i >= 0)
        assert page.locator('#rows .grid.lit').count() == (i >= 0)
        if i >= 0:
            path = page.locator(f'.branch[data-edge="{i}"]')
            assert page.locator('#rows .grid').nth(i).evaluate("row=>row.classList.contains('lit')")
            ends = {path.get_attribute('data-from'), path.get_attribute('data-to')}
            assert path.get_attribute('marker-end') == 'url(#tip2)'
            assert page.locator('.endNode').count() == len(ends)
            assert page.locator('#picked .katex').count() == 1

    rotate(851, 393)
    # Every valid branch gets math, including fractions, subscripts and feedback.
    for key, case in catalog.items():
        if 'error' in case:
            continue
        page.evaluate("""c=>load({...c,verify:true})""", case)
        assert page.locator('.branch').count() == len(case['edges']), key
        assert page.locator('.gainBox .katex').count() == len(case['edges']), key
        assert page.evaluate("""()=>[...document.querySelectorAll('.gainBox')].every(b=>{
            const v=document.querySelector('#graph').viewBox.baseVal, r=b.getBBox();
            return r.x>=v.x-1 && r.y>=v.y-1 && r.x+r.width<=v.x+v.width+1 &&
                   r.y+r.height<=v.y+v.height+1;
        })"""), key

        # Check narrow arrows separately from labels, including converging paths.
        page.evaluate("document.querySelector('#expand').click()")
        assert page.evaluate('''()=>[...document.querySelectorAll('.branch')].every((path,i)=>{
            const p=path.getPointAtLength(.99*path.getTotalLength()).matrixTransform(path.getScreenCTM());
            const r=document.querySelectorAll('.gainBox')[i].getBoundingClientRect();
            return edgeAt(p.x,p.y)===i && edgeAt(r.x+r.width/2,r.y+r.height/2)===i;
        })'''), key
        page.evaluate("window.closeDiagram()")
    rotate(393, 851)
    pick('sys')
    assert page.locator('.gainBox .mfrac').count() == 1
    tap_path(1)
    selected(1)
    page.locator('.gainBox').nth(1).tap()
    selected(-1)
    tap_path(2, 0.5)
    selected(2)
    page.click('#expand')
    rotate(851, 393)
    selected(2)
    page.touchscreen.tap(20, 90)
    selected(-1)
    page.click('#collapse')
    pick('matrix')
    assert page.locator('#graph tspan').all_text_contents() == ['1', '2', '1', '2']
    page.click('#expand')
    assert page.locator('.gainBox .msupsub').count() == 4
    for i in range(4):
        tap_path(i)
        selected(i)
        assert page.locator('#picked sub').count() == 2
    page.click('#collapse')
    pick('sep')
    page.click('#expand')
    loops = page.evaluate("""()=>[...document.querySelectorAll('.branch')].flatMap(
        (p,i)=>p.dataset.from===p.dataset.to?[i]:[])""")
    assert len(loops) == 2
    for i in loops:
        tap_path(i, 0.5)
        selected(i)
    page.click('#collapse')

    # The editable row, formula and arrow all refer to the same physical branch.
    pick('parallel')
    page.locator('.gainBox[data-edge="1"]').tap()
    selected(1)
    before = page.evaluate('window.saved')
    theme('dark')
    selected(1)
    assert page.evaluate('window.saved') == before
    page.click('#expand')
    selected(1)
    page.locator('.gainBox[data-edge="1"]').tap()
    selected(-1)
    for i in (0, 1, 2):
        tap_path(i)
        selected(i)
        page.locator(f'.gainBox[data-edge="{i}"]').tap()
        selected(-1)
    page.click('#collapse')
    rows = page.locator('#rows .grid')
    rows.nth(1).locator('input').nth(2).fill('G_{25}/(s+1)')
    assert page.locator('.gainBox[data-edge="1"] .mfrac').count() == 1
    assert page.evaluate('JSON.parse(window.saved).edges') == [
        ['R', 'C', 'G1'], ['R', 'C', 'G_{25}/(s+1)'], ['C', 'R', '-H']
    ]
    rows.nth(0).locator('button').click()
    assert page.locator('.branch').count() == 2
    assert page.locator('.branch[data-edge="0"]').get_attribute('data-gain') == 'G_{25}/(s+1)'
    # An incomplete draft row must not shift the identity of a visible arrow.
    rows.nth(0).locator('input').first.fill('')
    page.click('#expand')
    page.locator('.gainBox[data-edge="1"]').tap()
    selected(1)
    page.click('#collapse')

    for inputs, extra in [('R', []), ('R,R2', [['R2', 'C', 'J']])]:
        page.evaluate("""([src,extra])=>load({src,dst:'C',verify:true,edges:[
            ['R','C','G_1'],['R','C','G_1'],['C','C','-H_1'],['C','C','-H_2'],...extra
        ]})""", [inputs, extra])
        assert page.locator('.gainBox .msupsub').count() == 4
        page.click('#expand')
        for i in range(4):
            tap_path(i)
            selected(i)
            page.locator(f'.gainBox[data-edge="{i}"]').tap()
            selected(-1)
        page.click('#collapse')

    pick('load')
    page.click('#expand')
    session = page.context.new_cdp_session(page)

    def touch(kind, *xs):
        session.send('Input.dispatchTouchEvent', dict(type=kind, touchPoints=[
            dict(x=x, y=170, id=i) for i, x in enumerate(xs)]))

    def width():
        return page.locator('#graph').bounding_box()['width']

    tap_path(1)
    selected(1)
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
    selected(1)
    page.keyboard.press('Escape')
    page.wait_for_function('!window.full')
    assert page.is_visible('#editor')
    page.evaluate("""()=>load({src:'R₁',dst:'C_{12}',verify:true,
        edges:[['R_1','x_{in}','G_{12}'],['x_in','C12','H_{1b}']]})""")
    assert page.locator('#graph tspan').all_text_contents() == ['1', 'in', '12']
    assert page.locator('.gainBox .msupsub').count() == 2
    field = page.locator('#rows input').nth(2)
    field.fill('K')
    page.tap('#indexKey')
    page.keyboard.type('in')
    assert field.input_value() == 'K_in'
    # System picker itself is native; exercise the real JS callback with a
    # parsed feedback graph and confirm invalid/cancel leave the draft intact.
    before=page.evaluate('window.saved')
    page.click('#importCsv')
    assert page.evaluate('window.csvRequested')
    page.evaluate("window.csvResult('cancel','','')")
    assert page.evaluate('window.saved') == before
    page.click('#importCsv')
    page.evaluate("window.csvResult('parsed',JSON.stringify({error:'CSV 无效'}),'bad.csv')")
    assert page.locator('#error').inner_text() == 'CSV 无效'
    assert page.evaluate('window.saved') == before
    page.click('#importCsv')
    sample=dict(src='R',dst='',nodes=['R','x','C'],edges=[['R','x','1'],['x','C','G'],['C','x','-H']])
    page.evaluate("s=>window.csvResult('parsed',JSON.stringify(s),'feedback.csv')", sample)
    page.click('#applyCsv')
    assert page.is_visible('#csvError')
    assert page.evaluate('window.saved') == before
    page.fill('#csvDst','C')
    page.click('#applyCsv')
    assert page.locator('#rows > .grid').count() == 3
    assert json.loads(page.evaluate('window.saved'))['edges'] == sample['edges']
    assert page.locator('#caseName').inner_text() == 'feedback.csv'
    page.click('#solve')
    assert json.loads(page.evaluate('window.solved'))['dst'] == 'C'
    page.evaluate("window.receive({error:'test'})")
    page.click('#undoCase')
    assert page.evaluate('window.saved') == before
    assert not errors, errors
    print(f'{count} multi-port models, branch math, selection, rotation, pinch, drag and exit passed')


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
        try:
            check(browser.new_page(is_mobile=True, has_touch=True, offline=True,
                                   viewport={'width': 393, 'height': 851}), Path(sys.argv[1]))
        finally:
            browser.close()
