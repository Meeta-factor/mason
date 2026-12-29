"""Exercise model discovery, offline snapshots and favorites from the built APK."""
import json
import os
import sys

from playwright.sync_api import sync_playwright
from viewer_check import assets


def check(browser, apk):
    html, cases = assets(apk)
    errors = []

    def launch(saved='', draft=''):
        p = browser.new_page(is_mobile=True, has_touch=True, offline=True,
                             viewport={'width': 393, 'height': 851})
        p.set_default_timeout(6500)
        p.on('pageerror', lambda err: errors.append(str(err)))
        p.evaluate("""([cases,store,draft])=>window.Mason={
            examples:()=>JSON.stringify(cases), restore:()=>draft, save:d=>draft=d,
            version:()=>'test', colors:()=>'{}', theme:()=>'system', isDark:()=>false,
            autoUpdate:()=>false, language:()=>'zh', modelLibrary:()=>store,
            libraryOpen:v=>window.isOpen=v,
            saveModelLibrary:d=>{if(window.failWrite)return false;store=d;return true}
        }""", [cases, saved, draft])
        p.set_content(html)
        return p

    p = launch()
    p.tap('#example')
    assert len(cases) == p.locator('.miniGraph').count() == 40
    assert p.evaluate("""()=>[...document.querySelectorAll('.modelCard')].every(
        el=>el.clientHeight>=75 && el.scrollWidth<=el.clientWidth+1)""")
    assert not any(t in p.inner_text('#caseList') for t in ('GitHub', '测试', '.csv', '预期报错'))
    for group, n in [('basic', 9), ('classic', 12), ('multi', 9), ('engineering', 3), ('exam', 7)]:
        p.tap(f'[data-group={group}]')
        assert p.locator('.modelCard').count() == n
    p.fill('#searchCases', '南京理工大学 2023 扰动')
    assert p.locator('[data-example]').get_attribute('data-example') == 'NJUST-2023-873-Q2'
    p.tap('.modelStar')
    p.fill('#searchCases', '')
    p.tap('[data-group=stars]')
    p.tap('[data-example=NJUST-2023-873-Q2]')
    assert p.evaluate('read().edges') == cases['NJUST-2023-873-Q2']['edges']
    p.tap('#undoCase')
    assert p.evaluate('read().caseId') == 'base'
    p.tap('#example')
    p.fill('#searchCases', 'load.csv')
    assert p.locator('[data-example]').get_attribute('data-example') == 'load'
    p.tap('#closeCases')
    data = dict(src='R', dst='C', edges=cases['parallel']['edges'], verify=False,
                layout=dict(nodes=[dict(name='R', x=60, y=140), dict(name='C', x=300, y=140)],
                            next=1, auto=False))
    p.evaluate('c=>load(c)', data)
    p.tap('#example')
    p.tap('#saveCurrent')
    p.fill('#modelName', '并联 <b>α</b>')
    p.fill('#modelNote', '两路输入增益')
    p.tap('#confirmModel')
    assert p.locator('.modelCard strong').inner_text() == '并联 <b>α</b>'
    p.tap('.modelStar')
    store = p.evaluate('Mason.modelLibrary()')
    assert len(json.loads(store)['stars']) == 2
    p.close()

    p = launch(store)
    p.tap('#example')
    p.tap('[data-group=stars]')
    assert p.locator('.modelCard').count() == 2
    p.tap('[data-example^="user-"]')
    for key, val in data.items():
        assert p.evaluate('k=>read()[k]', key) == val
    p.locator('#rows input').nth(2).fill('K')
    p.tap('#example')
    p.tap('#saveCurrent')
    p.tap('#saveCopy')
    assert p.is_visible('#modelError')
    p.fill('#modelName', '副本')
    p.tap('#saveCopy')
    rows = p.evaluate('JSON.parse(Mason.modelLibrary()).models')
    assert [r['edges'][0][2] for r in rows] == ['K', 'G1']
    p.locator('.modelCard>div button').first.tap()
    p.fill('#modelName', '副本 β')
    p.tap('#confirmModel')
    assert p.locator('.modelCard strong').first.inner_text() == '副本 β'
    p.tap('#saveCurrent')
    p.fill('#modelNote', '更新')
    p.tap('#confirmModel')
    assert p.evaluate('JSON.parse(Mason.modelLibrary()).models[0].description') == '更新'
    p.locator('.modelCard>div button').nth(1).tap()
    p.evaluate('window.closeLibrary()')
    assert p.locator('.modelCard').count() == 2
    p.locator('.modelCard>div button').nth(1).tap()
    p.tap('#confirmModel')
    assert p.locator('.modelCard').count() == 1
    assert p.evaluate("read().edges[0][2]") == 'K'
    assert not p.evaluate("read().caseId")
    p.locator('.modelStar').tap()
    assert p.evaluate('JSON.parse(Mason.modelLibrary()).stars') == ['NJUST-2023-873-Q2']
    p.evaluate('window.failWrite=true')
    p.tap('.modelStar')
    assert p.is_visible('#shelfError')
    assert p.locator('.modelStar').get_attribute('aria-pressed') == 'false'
    p.evaluate('window.closeLibrary()')
    assert not p.is_visible('#catalog')
    assert not errors, errors
    print('PASS 40 model cards, filters, search, favorites, undo, persistence, layout, copy, '
          'rename, update, delete, failed write, back')
    p.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
        try:
            check(browser, sys.argv[1])
        finally:
            browser.close()
