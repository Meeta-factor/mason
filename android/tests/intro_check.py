"""Check the offline first-run tour in the packaged WebView assets."""
import json
import os
import sys

from playwright.sync_api import sync_playwright
from viewer_check import assets


def check(browser, apk):
    html, cases = assets(apk)
    errors = []

    def start(lang='zh', seen=False, draft='', skip=False, animate=False):
        p = browser.new_page(is_mobile=True, has_touch=True, offline=True,
                             reduced_motion='no-preference' if animate else 'reduce',
                             viewport={'width': 393, 'height': 851})
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.set_default_timeout(6000)
        p.evaluate("""([models,lang,seen,draft,skip,anim])=>{
          window.Mason={
            examples:()=>JSON.stringify(models),restore:()=>draft,save:v=>draft=v,
            introSeen:()=>seen,finishIntro:()=>seen=true,showWelcome:()=>!skip,
            skipWelcome:()=>skip,animateLaunch:()=>anim,finishLaunch:()=>window.done=true,
            version:()=>'test',autoUpdate:()=>false,language:()=>lang,setLanguage:v=>lang=v,
            colors:()=>'{}',theme:()=>'system',isDark:()=>lang==='ja',
            tutorialStatus:()=>'',homeBackEnabled:v=>window.enabled=v
          };
        }""", [cases, lang, seen, draft, skip, animate])
        p.set_content(html)
        p.evaluate('()=>document.fonts.ready')
        p.locator('#launch').wait_for(state='hidden')
        assert not errors, errors
        return p

    def slide(num):
        assert p.is_visible('#productIntro') and not p.is_visible('#homeDemo')
        assert p.locator('#productIntro').get_attribute('data-slide') == str(num)
        assert p.locator('.tourDots button').nth(num).get_attribute('aria-current') == 'true'
        assert p.locator('.tourCopy h1:visible').count() == 1

    def swipe(a, b):
        session = p.context.new_cdp_session(p)
        for i in range(6):
            session.send('Input.dispatchTouchEvent', dict(
                type='touchStart' if not i else 'touchMove',
                touchPoints=[dict(x=a+(b-a)*i/5, y=180, id=0)]))
        session.send('Input.dispatchTouchEvent', dict(type='touchEnd', touchPoints=[]))
        session.detach()
        # Let Chromium finish the touch sequence before the next synthetic tap.
        p.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))')

    p = start(animate=True)
    slide(0)
    assert p.evaluate('window.done && window.enabled && !Mason.introSeen()')
    swipe(300, 65)
    slide(1)
    assert p.is_visible('#tourMath .katex')
    swipe(65, 300)
    slide(0)
    p.tap('#introNext')
    slide(1)
    p.tap('#homeLang')
    p.tap('#languagePanel input[value=en]')
    slide(1)
    assert 'transfer function' in p.inner_text('.tourCopy')
    p.tap('#introNext')
    slide(2)
    assert p.is_visible('.tourFormats')
    p.evaluate('backFromWelcome()')
    slide(1)
    p.locator('.tourDots button').last.tap()
    p.tap('#introPractice')
    assert p.is_visible('#lesson') and p.evaluate('Mason.introSeen()')
    p.tap('#lessonExit')
    assert p.is_visible('#editor')
    seen, draft = p.evaluate('[Mason.introSeen(),Mason.restore()]')
    p.close()

    # A returning installation with or without a draft must not show the tour.
    for saved in ('', draft):
        p = start(seen=seen, draft=saved)
        assert p.is_visible('#homeDemo') and not p.is_visible('#productIntro')
        p.close()

    p = start()
    p.tap('#introSkip')
    assert p.is_visible('#homeDemo') and p.evaluate('Mason.introSeen()')
    p.tap('#homeResume')
    assert p.is_visible('#lesson')
    p.close()

    p = start()
    p.evaluate('backFromWelcome()')
    assert p.is_visible('#homeDemo') and p.evaluate('Mason.introSeen()')
    p.close()
    for lang, key in [('zh', '信号流图'), ('en', 'signal flow graph'), ('ja', '信号流れ図')]:
        p = start(lang)
        assert key in p.inner_text('.tourCopy')
        assert p.evaluate("getComputedStyle(document.querySelector('.tourTouch')).display==='none'")
        for w,h in [(320, 640), (393, 851), (851, 393)]:
            p.set_viewport_size(dict(width=w, height=h))
            for i in range(3):
                p.locator('.tourDots button').nth(i).tap()
                slide(i)
                assert p.evaluate("""()=>welcome.scrollWidth<=innerWidth+1 &&
                    [...productIntro.querySelectorAll('button')].every(b=>b.scrollWidth<=b.clientWidth+1)
                    && introOpen.getBoundingClientRect().bottom<=innerHeight+1"""), (lang, w, i)
        p.tap('#introOpen')
        assert p.is_visible('#editor') and p.evaluate('Mason.introSeen()')
        p.close()

    # Simulate an upgrade and replay from an edited, highlighted parallel model.
    old = json.dumps(dict(cases['parallel'], caseId='parallel', verify=True))
    for skip in [True, False]:
        p = start(draft=old, skip=skip)
        assert not p.is_visible('#productIntro') and p.is_visible('#welcome') != skip
        if not skip:
            p.tap('#homeResume')
        p.locator('#rows input').nth(5).fill('G_5')
        p.evaluate('highlightEdge(1)')
        before = p.evaluate('[read(),Mason.restore(),selectedEdge]')
        p.tap('#goHome')
        p.tap('#homeOverview')
        slide(0)
        p.tap('#introOpen')
        assert p.is_visible('#homeDemo')
        p.tap('#homeResume')
        assert p.evaluate('[read(),Mason.restore(),selectedEdge]') == before
        p.close()
    assert not errors, errors
    print('PASS splash, tour, gestures, language switch, rotation, skip, replay, tutorial, upgrade and drafts')


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
        try:
            check(browser, sys.argv[1])
        finally:
            browser.close()
