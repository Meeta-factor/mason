"""Run the packaged launch screen and workspace offline with a stub native bridge."""
import os
import sys

from playwright.sync_api import sync_playwright
from viewer_check import assets


def check(browser, html, cases, mode, lang):
    page = browser.new_page(is_mobile=True, has_touch=True, offline=True,
                            reduced_motion='reduce' if mode == 'reduce' else 'no-preference',
                            viewport={'width': 393, 'height': 851})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_default_timeout(4000)
    page.evaluate("""([cases, mode, lang])=>{
        window.finished=0;
        window.Mason={
            examples:()=>JSON.stringify(cases), version:()=>'test', autoUpdate:()=>false,
            colors:()=>'{}', theme:()=>'system', isDark:()=>false, language:()=>lang,
            restore:()=>'', save:()=>{}, animateLaunch:()=>mode!=='warm',
            finishLaunch:()=>window.finished++, check:()=>window.checked=true
        };
    }""", [cases, mode, lang])
    page.set_content(html)
    screen = page.locator('#launch')
    if mode in ('auto', 'skip'):
        assert screen.is_visible()
        assert page.locator('#launch .points circle').count() == 5
        if mode == 'skip':
            page.touchscreen.tap(195, 420)
            assert screen.is_hidden()
        else:
            screen.wait_for(state='hidden')
    else:
        assert screen.is_hidden()
    assert page.evaluate('finished') == int(mode != 'warm')
    page.tap('#modelDetails')
    assert page.locator('#caseOrigin').is_visible()
    page.tap('#modelDetails')
    assert page.locator('#caseOrigin').is_hidden()
    page.tap('#example')
    page.tap('[data-example=parallel]')
    assert page.inner_text('#modelKind') == 'SISO'
    for w, h in [(320, 660), (360, 760), (393, 851), (851, 393)]:
        page.set_viewport_size(dict(width=w, height=h))
        page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))')
        issues = page.evaluate("""()=>{
            const rect = selector=>document.querySelector(selector).getBoundingClientRect();
            const issues=[];
            if (document.documentElement.scrollWidth>innerWidth+1) issues.push('page overflow');
            if (rect('#modelDetails').right>rect('#undoCase').left) issues.push('title');
            if (rect('#example').top>=rect('header .brand').bottom) issues.push('header');
            for(const el of document.querySelectorAll('header button, .fileTools button,#undoCase'))
                if(el.scrollWidth>el.clientWidth+1) issues.push(el.id);
            return issues;
        }""")
        assert not issues, (mode, lang, w, issues)
    page.tap('#updates')
    assert page.locator('#updatePanel').is_visible()
    assert not page.evaluate('window.checked')
    page.tap('#retry')
    assert page.evaluate('window.checked')
    assert not errors, errors
    page.close()


if __name__ == '__main__':
    html, cases = assets(sys.argv[1])
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
        try:
            for mode, lang in [('auto', 'zh'), ('skip', 'en'), ('reduce', 'ja'), ('warm', 'zh')]:
                check(browser, html, cases, mode, lang)
                print('PASS', mode, lang)
        finally:
            browser.close()
