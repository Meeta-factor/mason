"""Test the offline figure exporter in the APK using a mocked document picker."""
import base64
import json
import os
from pathlib import Path
import struct
import sys
from xml.etree import ElementTree as ET
from zipfile import ZipFile
import zlib

from playwright.sync_api import sync_playwright
from viewer_check import assets


def check(page, apk):
    html, cases = assets(apk)
    with ZipFile(apk) as z:
        fonts = z.read('assets/outlines.json').decode()
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.set_default_timeout(7000)
    page.evaluate("""([cases,fonts])=>window.Mason={
        examples:()=>JSON.stringify(cases), version:()=>'test', autoUpdate:()=>false,
        colors:()=>'{}', theme:()=>'system', isDark:()=>false,
        restore:()=>'', save:data=>window.saved=data, expandDiagram:()=>{},
        language:()=>'en', setLanguage:()=>{}, figureFonts:()=>fonts,
        saveFigure:(fmt,data)=>{window.file=[fmt,data];document.body.dataset.saved=fmt}
    }""", [cases,fonts])
    page.set_content(html)
    page.evaluate('()=>document.fonts.ready')

    def ready():
        page.wait_for_selector('#paperSave:enabled')

    def open_model(case):
        page.evaluate('c=>load(c)', case)
        page.click('#openPaper')
        ready()

    def export(fmt, state='saved'):
        page.select_option('#paperFormat', fmt)
        ready()
        page.evaluate('window.file=null;delete document.body.dataset.saved')
        page.click('#paperSave')
        page.wait_for_selector('body[data-saved]')
        saved, data = page.evaluate('window.file')
        assert saved == fmt
        page.evaluate('s=>figureFinished(s)', state)
        ready()
        return base64.b64decode(data, validate=True)

    examples = [v for v in cases.values() if 'error' not in v]
    for case in examples:
        open_model(case)
        count = len(case['edges'])
        assert page.locator('#paperArt path[id$="-gain"]').count() == count
        assert page.locator('#paperArt path[id$="-arrow"]').count() == count
        assert page.evaluate("""()=>[...document.querySelectorAll('#paperArt path')].every(p=>{
            const b=p.getBBox(),v=p.ownerSVGElement.viewBox.baseVal;
            return b.x>=-.01 && b.y>=-.01 && b.x+b.width<=v.width+.01 &&
                   b.y+b.height<=v.height+.01 && !/NaN|undefined/.test(p.getAttribute('d'));
        })""")
        page.click('#paperClose')
    page.evaluate('c=>{load(c);highlightEdge(1)}', cases['parallel'])
    model=page.evaluate('window.saved')
    page.click('#openPaper')
    ready()
    assert page.is_visible('#paperMarkRow')
    page.check('#paperMark')
    ready()
    xml = export('svg','cancel')
    root = ET.fromstring(xml)
    assert root.get('width') == '85mm'
    assert not any(s in xml for s in (b'foreignObject',b'<image', b'<text',b'<script',b'var(',b'<rect'))
    paths = {p.get('id'):p for p in root if p.get('id')}
    assert paths['branch-1'].get('d') != paths['branch-2'].get('d')
    assert paths['branch-1'].get('stroke') != paths['branch-2'].get('stroke')
    label = page.locator('#paperArt [data-handle="branch-2-gain"]')
    before = paths['branch-2-gain'].get('d')
    box=label.bounding_box()
    x,y=box['x']+box['width']/2,box['y']+box['height']/2
    page.mouse.move(x,y)
    page.mouse.down()
    page.mouse.move(x+20,y+4,steps=5)
    page.mouse.up()
    assert page.is_enabled('#paperReset')
    moved=ET.fromstring(export('svg'))
    assert moved.find("*[@id='branch-2-gain']").get('d') != before
    page.click('#paperReset')
    ready()
    assert page.locator('#branch-2-gain').get_attribute('d') == before
    page.click('[data-ink=mono]')
    page.select_option('#paperNodes', 'none')
    page.check('#paperAlpha')
    page.select_option('#paperWidth', '180')
    ready()
    plain=export('svg')
    assert b'id="paper"' not in plain and b'label-' not in plain and b'#000000' in plain
    pdf=export('pdf','error')
    assert page.is_visible('#paperNote.problem')
    assert pdf.startswith(b'%PDF-1.4') and b'/Image' not in pdf and b'/Font' not in pdf
    assert b'/MediaBox [0 0 510.2362 ' in pdf and pdf[int(pdf.split(b'startxref\n')[1].split()[0]):].startswith(b'xref')
    for dpi in [300,600]:
        page.select_option('#paperFormat', 'png')
        page.select_option('#paperDpi', str(dpi))
        png=export('png')
        assert png[:8]==b'\x89PNG\r\n\x1a\n'
        assert struct.unpack('>I',png[16:20])[0]==round(180*dpi/25.4)
        assert png[25]==6 and png.count(b'pHYs')==1
        at=png.index(b'pHYs')
        unit=round(dpi/.0254)
        assert struct.unpack('>IIB',png[at+4:at+13])==(unit,unit,1)
        assert zlib.crc32(png[at:at+13])==struct.unpack('>I',png[at+13:at+17])[0]
    page.click('#paperClose')
    assert page.evaluate('window.saved')==model and page.evaluate('selectedEdge')==1

    assert page.evaluate("gainTex('zeta').trim()") == r"\zeta"
    custom=dict(src='R',dst='C',edges=[['R','C','K_1/(s^2+2*zeta*omega*s+1)'],['C','C','-H']],
                layout=dict(nodes=[dict(name='R',x=60,y=120),dict(name='C',x=370,y=120)],
                            next=1,auto=False))
    open_model(custom)
    assert page.locator('#branch-1-gain').get_attribute('d').count('M')>12
    assert page.locator('#branch-2').get_attribute('d').count('C')==1
    page.click('#paperClose')
    page.evaluate("load({src:'R',dst:'C',edges:[['R','C','']]})")
    page.click('#openPaper')
    assert not page.is_visible('#paper') and 'Complete' in page.inner_text('#error')
    assert not errors,errors
    print(len(examples),'examples, parallel branches, manual layout, label drag, SVG/PDF, 300/600 dpi and save callbacks passed')


if __name__=='__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
        try:
            check(browser.new_page(is_mobile=True, has_touch=True, offline=True,
                                   viewport={'width':393, 'height':851}), Path(sys.argv[1]))
        finally:
            browser.close()
