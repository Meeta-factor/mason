"""Check the packaged home screen with a persistent Android bridge stub."""
import json
import os
import sys

from playwright.sync_api import sync_playwright
from viewer_check import assets


def check(browser, apk):
    html, models = assets(apk)
    errors = []

    def start(draft='', skip=False, lang='zh', animated=False):
        p = browser.new_page(is_mobile=True, has_touch=True, offline=True,
                             viewport={'width': 393, 'height': 851})
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.set_default_timeout(6000)
        p.evaluate("""([models,draft,skip,lang,animated])=>{
            let mode='light';
            window.Mason={
              examples:()=>JSON.stringify(models), restore:()=>draft, save:v=>draft=v,
              theme:()=>mode, setTheme:v=>mode=v, isDark:()=>mode==='dark', colors:()=>'{}',
              edition:()=>'PREVIEW', check:manual=>window.checked=manual,
              version:()=>'0.17.0', autoUpdate:()=>false, language:()=>lang, setLanguage:v=>lang=v,
              animateLaunch:()=>animated, showWelcome:()=>!skip, skipWelcome:()=>skip,
              setSkipWelcome:v=>skip=v, homeBackEnabled:v=>window.backEnabled=v,
              chooseCsv:()=>window.picking=true, solve:d=>window.request=d
            };
        }""", [models, draft, skip, lang, animated])
        p.set_content(html)
        p.evaluate('()=>document.fonts.ready')
        p.locator('#launch').wait_for(state='hidden')
        assert not errors, errors
        return p

    p = start(animated=True)
    assert p.is_visible('#welcome') and p.is_visible('#homeFormula .katex')
    assert p.inner_text('#resumeTitle') == '开始使用'
    p.tap('#homeDemo')
    assert p.evaluate('read().edges') == models['parallel']['edges']
    p.tap('#undoCase')
    assert p.evaluate('read().caseId') == 'base'
    p.locator('#rows input').nth(5).fill('G_5')
    p.evaluate('highlightEdge(1)')
    draft = p.evaluate('Mason.restore()')
    p.tap('#goHome')
    assert p.evaluate('backEnabled')
    p.tap('#homeModels')
    assert p.locator('.modelCard').count() == 40
    p.tap('#closeCases')
    assert p.is_visible('#welcome')
    p.evaluate('backFromWelcome()')
    assert p.evaluate('Mason.restore()') == draft and p.evaluate('selectedEdge') == 1
    p.tap('#goHome')
    p.tap('#homeNew')
    assert not p.is_visible('#welcome')
    assert p.evaluate('read().edges') == [['', '', '']]
    p.tap('#undoCase')
    assert p.evaluate('Mason.restore()') == draft
    p.tap('#goHome')
    p.tap('#skipWelcome')
    assert p.evaluate('Mason.skipWelcome()')
    p.close()

    p = start(draft, skip=True)
    assert not p.is_visible('#welcome')
    assert p.evaluate('Mason.restore()') == draft
    p.tap('#goHome')
    assert p.is_checked('#skipWelcome')
    p.tap('#skipWelcome')
    assert not p.evaluate('Mason.skipWelcome()')
    p.close()

    p = start(draft)
    assert p.inner_text('#resumeTitle') == '继续编辑'
    assert not p.evaluate('backEnabled')
    p.tap('#homeTheme')
    assert p.evaluate('backEnabled')
    p.tap('#themePanel input[value=dark]')
    assert p.locator('html').get_attribute('data-theme') == 'dark'
    for lang in ['en', 'ja', 'zh']:
        p.tap('#homeLang')
        p.tap(f'#languagePanel input[value={lang}]')
        assert p.locator('html').get_attribute('lang').startswith(lang)
        p.tap('#homePrivacy')
        assert p.is_visible('#privacy p:first-of-type')
        assert p.inner_text('#privacy summary') == dict(en='Privacy', ja='プライバシー', zh='隐私说明')[lang]
        assert '0.17.0' in p.inner_text('#installed')
        assert not p.evaluate('window.checked')
        p.evaluate('window.backFromWelcome()')
        assert not p.is_visible('#updatePanel') and p.is_visible('#welcome')
        for w, h in [(320, 660), (393, 851), (851, 393)]:
            p.set_viewport_size(dict(width=w, height=h))
            assert p.evaluate("""()=>{
                const box=document.querySelector('#welcome');
                return box.scrollWidth<=box.clientWidth+1 &&
                   [...box.querySelectorAll('button')].every(b=>b.scrollWidth<=b.clientWidth+1);
            }"""), (lang, w)
    p.set_viewport_size(dict(width=393, height=851))
    p.tap('#homeImport')
    assert p.evaluate('window.picking')
    p.evaluate("csvResult('cancel','','')")
    assert p.is_visible('#welcome') and p.evaluate('Mason.restore()') == draft
    p.tap('#homeImport')
    p.evaluate("csvResult('error','CSV 错误','')")
    assert p.is_visible('#homeError')
    p.tap('#homeImport')
    p.evaluate("m=>csvResult('ok', JSON.stringify({...m,nodes:['R','C']}), 'demo.csv')", models['parallel'])
    p.tap('#applyCsv')
    assert not p.is_visible('#welcome') and p.evaluate('read().importedFile') == 'demo.csv'
    p.tap('#undoCase')
    assert json.loads(p.evaluate('Mason.restore()')) == json.loads(draft)
    p.tap('#goHome')
    p.tap('#homeModels')
    p.tap('[data-example=parallel]')
    assert not p.is_visible('#welcome') and p.evaluate('read().caseId') == 'parallel'
    p.tap('#goHome')
    p.tap('#homeResume')
    assert p.is_visible('#solve')
    assert not errors, errors
    p.close()
    print('PASS home, splash, demo, draft, selection, back, library, CSV, skip, themes, languages and rotation')


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
        try:
            check(browser, sys.argv[1])
        finally:
            browser.close()
