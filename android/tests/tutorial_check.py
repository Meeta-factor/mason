"""Exercise the packaged lesson with touch input, a mock Android host and real Python solver."""
import json
import os
import sys

from playwright.sync_api import sync_playwright
from test_bridge import run
from viewer_check import assets


def check(browser, apk):
    html, cases = assets(apk)
    errors = []

    def start(lang='zh', draft='', status=''):
        page = browser.new_page(is_mobile=True, has_touch=True, offline=True,
                                viewport={'width': 393, 'height': 851})
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.set_default_timeout(5000)
        page.evaluate("""([models,draft,status,lang])=>window.Mason={
          examples:()=>JSON.stringify(models),restore:()=>draft,save:v=>draft=v,
          version:()=>'test',autoUpdate:()=>false,language:()=>lang,
          colors:()=>'{}',theme:()=>'system',isDark:()=>lang==='ja',
          showWelcome:()=>true,skipWelcome:()=>false,animateLaunch:()=>false,
          tutorialStatus:()=>status,setTutorialStatus:v=>status=v,
          solveLesson:(s,id)=>window.submitted=[JSON.parse(s),id]
        }""", [cases, draft, status, lang])
        page.set_content(html)
        page.evaluate('()=>document.fonts.ready')
        page.wait_for_selector('#homeResume')
        assert not errors, errors
        return page

    def point(i):
        box = p.locator('#lessonGraph').bounding_box()
        return (box['x'] + box['width']/2 + (i-1)*min(155, box['width']/2-43),
                box['y'] + box['height']/2)

    def tap(i):
        p.touchscreen.tap(*point(i))

    def drag(i, j):
        a, b = point(i), point(j)

        def touch(kind, *points):
            session.send('Input.dispatchTouchEvent', dict(type=kind, touchPoints=[
                dict(x=x, y=y, id=0) for x, y in points]))

        touch('touchStart', a)
        for k in range(1, 6):
            touch('touchMove', tuple(x+(y-x)*k/5 for x, y in zip(a, b)))
        touch('touchEnd')

    def practice():
        p.wait_for_selector('#lessonGraph .tapCue', state='attached')
        p.locator('#lessonGraph').wait_for()
        tap(2)
        assert p.is_visible('#lessonAlert')
        for i in range(3):
            tap(i)
        assert p.inner_text('#lessonProgress') == '2 / 7'
        drag(0, 1)
        drag(1, 2)
        p.tap('#fillValue')
        submit = '#lessonGain button[type=submit]'
        p.tap(submit)
        drag(2, 1)
        p.fill('#lessonValue', 'H')
        p.tap(submit)
        assert p.is_visible('#lessonAlert') and '-H' in p.inner_text('#lessonAlert')
        p.fill('#lessonValue', '−H')
        p.tap(submit)
        tap(0)
        p.tap('[data-port=dst]')
        assert p.is_visible('#lessonAlert')
        p.tap('[data-port=src]')
        tap(2)
        p.tap('[data-port=dst]')
        p.tap('#lessonSolve')
        payload, request = p.evaluate('submitted')
        assert payload == dict(edges=cases['base']['edges'], src='R', dst='C', verify=True)
        assert p.is_disabled('#lessonSolve')
        return payload, request

    def deliver(request, result):
        p.evaluate('([id,result])=>receiveLesson(id,result)', [request, result])

    p = start()
    session = p.context.new_cdp_session(p)
    p.tap('#homeResume')
    p.tap('#lessonRestart')
    data, request = practice()
    result = run(**data)
    assert result['text'] == 'G/(G*H + 1)' and result['entries'][0]['check'] == '两种算法一致'
    deliver(request, {'error': 'retry'})
    assert p.is_visible('#lessonAlert') and p.is_enabled('#lessonSolve')
    p.tap('#lessonSolve')
    deliver(request, result)
    assert p.inner_text('#lessonProgress') == '6 / 7'
    deliver(p.evaluate('submitted[1]'), result)
    assert p.is_visible('#lessonMath .katex')
    assert '两种算法一致' in p.inner_text('#lessonMath')
    tap(0)
    assert p.is_visible('#lessonAlert')
    p.locator('#lessonGraph .gainBox[data-edge="2"]').tap(force=True)
    assert p.is_visible('#lessonGraph .branch.lit[data-edge="2"]')
    assert p.evaluate('Mason.tutorialStatus()') == 'completed'
    p.tap('#lessonFinish')
    assert not p.is_visible('#welcome')
    p.tap('#goHome')
    assert p.is_visible('#lessonTick')
    p.close()

    p = start()
    p.tap('#homeResume')
    p.tap('#lessonExit')
    assert not p.is_visible('#welcome') and p.evaluate('Mason.tutorialStatus()') == 'skipped'
    p.close()
    for lang, title in [('zh', '使用手册'), ('ja', '使い方'), ('en', 'User guide')]:
        p = start(lang, status='skipped')
        p.tap('#homeResume')
        assert not p.is_visible('#lesson')
        p.tap('#goHome')
        p.tap('#homeGuide')
        assert p.inner_text('#guideTitle') == title
        summaries = p.locator('#guideSections summary')
        assert summaries.count() == 8
        summaries.last.tap()
        assert 'PDF' in p.inner_text('#guideSections details:last-child p')
        p.tap('#guideStart')
        for w, h in [(320, 640), (851, 393)]:
            p.set_viewport_size(dict(width=w, height=h))
            p.wait_for_function('()=>lessonGraph.clientWidth>220 && lesson.clientWidth<=innerWidth')
            assert p.evaluate('lesson.scrollWidth<=lesson.clientWidth+1')
        p.evaluate('backFromWelcome()')
        assert p.is_visible('#welcome') and not p.is_visible('#lesson')
        p.close()

    draft = json.dumps(dict(cases['parallel'], caseId='parallel', verify=True))
    p = start(draft=draft)
    session = p.context.new_cdp_session(p)
    p.tap('#homeResume')
    assert not p.is_visible('#lesson')
    p.locator('#rows input').nth(5).fill('G_5')
    p.evaluate('highlightEdge(1)')
    before = p.evaluate('[read(),Mason.restore(),selectedEdge]')
    p.tap('#goHome')
    p.tap('#homeTutorial')
    _, request = practice()
    p.evaluate('backFromWelcome()')
    p.tap('#homeResume')
    deliver(request, result)
    assert p.evaluate('[read(),Mason.restore(),selectedEdge]') == before
    assert not p.is_visible('#results')
    p.close()
    assert not errors, errors
    print('Seven steps, validation, real solver, stale replies, guide in zh/en/ja and draft isolation passed')


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
        try:
            check(browser, sys.argv[1])
        finally:
            browser.close()
