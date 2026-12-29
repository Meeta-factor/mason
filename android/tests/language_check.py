"""Exercise the APK's localized UI with real bridge results in mobile Chromium."""
import os
import re
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright
from viewer_check import assets
from test_bridge import run


def check(browser, apk):
    html, cases = assets(apk)
    page = browser.new_page(is_mobile=True, has_touch=True, offline=True,
                            viewport={'width': 393, 'height': 851})
    page.set_default_timeout(4000)
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))

    def start(mode, system, draft=''):
        page.goto('about:blank')
        page.evaluate("""([cases,mode,system,draft])=>window.Mason={
            examples:()=>JSON.stringify(cases), version:()=>'test', autoUpdate:()=>false,
            colors:()=>'{}', theme:()=>'system', isDark:()=>false, restore:()=>draft,
            language:()=>mode, systemLanguage:()=>system, setLanguage:v=>mode=v,
            save:data=>window.saved=data, expandDiagram:()=>{}, solve:data=>window.payload=data
        }""", [cases, mode, system, draft])
        page.set_content(html)
        page.evaluate('()=>document.fonts.ready')
        assert not errors, errors

    def change(mode):
        page.tap('#language')
        page.tap(f'#languagePanel input[value="{mode}"]')
        assert page.evaluate('Mason.language()') == mode
        assert not errors, errors

    def solve(key):
        page.tap('#example')
        page.tap(f'[data-example="{key}"]')
        page.tap('#solve')
        case = cases[key]
        result = run(case['edges'], case['src'], case['dst'])
        page.evaluate('r=>window.receive(r)', result)
        assert not errors, errors
        return result

    start('system', 'en')
    assert page.locator('html').get_attribute('lang') == 'en'
    # Exclude the three language names in the picker and the embedded scripts.
    untranslated = page.evaluate("""()=> {
        const copy=document.body.cloneNode(true);
        copy.querySelectorAll('script, #languagePanel label[lang]').forEach(n=>n.remove());
        return [copy.textContent,...Array.from(copy.querySelectorAll('*'),n=>
            (n.getAttribute('aria-label')||'')+(n.getAttribute('placeholder')||''))].join(' ');
    }""")
    assert not re.search('[一-鿿]', untranslated), re.findall('[一-鿿]+', untranslated)
    page.tap('#example')
    assert page.locator('[data-example]').count() == len(cases)
    assert not re.search('[一-鿿]', page.inner_text('#caseList'))
    page.fill('#searchCases', 'parallel')
    assert page.is_visible('[data-example=parallel]')
    page.tap('#closeCases')
    for lang in ['ja', 'zh', 'en']:
        change(lang)
        for width in (320, 360, 393, 851):
            page.set_viewport_size({'width':width, 'height':393 if width==851 else 851})
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (lang,width)
        page.set_viewport_size({'width':393, 'height':851})
        if os.getenv('LANG_SHOTS'):
            page.wait_for_timeout(125)
            page.screenshot(path=f'{lang}-model.png')
    solve('parallel')
    assert 'Both methods agree' in page.inner_text('#order')
    assert 'parallel branch' in page.inner_text('#detail')
    page.evaluate('highlightEdge(1)')
    draft = page.evaluate('window.saved')
    change('ja')
    assert page.evaluate('selectedEdge') == 1
    assert '2 行目' in page.inner_text('#picked')
    assert '両手法の結果が一致' in page.inner_text('#order')
    assert page.evaluate('window.saved') == draft
    page.tap('#back')
    page.tap('#editGraph')
    assert 'ドラッグ' in page.inner_text('#sketchHelp')
    page.tap('#discardSketch')
    result = solve('matrix')
    page.select_option('#entry', '2')
    page.click('#texSource summary')
    change('en')
    assert page.input_value('#entry') == '2' and page.is_visible('#sourceText')
    assert page.inner_text('#sourceText') == result['latex']
    assert 'Transfer matrix' == page.inner_text('#title')
    page.tap('#back')
    # Invalid input still gets a localized diagnostic, without an invalid catalog item.
    page.locator('#rows input').nth(2).fill('1/0')
    page.tap('#solve')
    page.evaluate('r=>window.receive(r)', run([['R','C','1/0']]))
    assert 'denominator' in page.inner_text('#error')
    change('ja')
    assert '分母' in page.inner_text('#error')
    assert '行目' in page.evaluate("bridgeMessage('CSV 第 3 行增益有误：分母不能为零')")
    assert '不明' in page.evaluate("bridgeMessage('第 4 行包含未知字段')")
    change('system')
    assert page.inner_text('#title') == 'Transfer matrix'
    assert page.locator('html').get_attribute('lang') == 'en'
    start('ja', 'en', draft)
    assert '並列枝' in page.inner_text('#caseName')
    assert page.evaluate('normalizeIndices("ゲイン_{1}")') == 'ゲイン1'
    change('zh')
    assert '平行支路' in page.inner_text('#caseName')
    start('system', 'ja')
    assert page.locator('html').get_attribute('lang') == 'ja'
    start('system', 'fr')
    assert page.locator('html').get_attribute('lang') == 'en'
    assert not errors, errors
    print('Passed: localized models, draft, selection, MIMO, LaTeX, diagnostics and locale fallback')


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
        try:
            check(browser, Path(sys.argv[1]))
        finally:
            browser.close()
