# Скачивание из конвертера и Ассистента («⬇ Скачать» / «Скачать готовый HTML»): окно перевода — понятнее,
# прогресс перевода посередине окна (полупрозрачный); после «ОК» — выбор: оба файла (размеры + ползунки) папкой
# в архиве или только ползунки. Из исходного FreeCAD без файла размеров — сразу ползунки.
import pathlib,re,json,zipfile,io
exec(open(pathlib.Path(__file__).with_name('browser.py')).read().split('with sync_playwright() as p:')[0])
with sync_playwright() as p:
    b=p.chromium.launch();ctx=b.new_context(accept_downloads=True,viewport={'width':1500,'height':950});ctx.route('**/*',route);ctx.set_default_timeout(8000);errors=[]
    def page(path):
        g=ctx.new_page();g.on('pageerror',lambda e:errors.append(f'{path.name}: {e}'));g.on('dialog',lambda d:d.accept())
        g.goto(path.as_uri());return g
    def wait(g,cond,ms=20000,step=200):
        t=0
        while t<ms:
            try:
                if cond():return True
            except Exception:pass
            g.wait_for_timeout(step);t+=step
        return False
    def zipinfo(path):
        z=zipfile.ZipFile(path);names=z.namelist()
        return names,{n:z.read(n).decode('utf8','replace') for n in names if not n.endswith('/')}

    print('Ассистент: скачать оба файла')
    A=page(OUT/'Ассистент.html')
    mes=lambda:A.query_selector('#fMes').content_frame()
    conv=lambda:A.query_selector('#fConv').content_frame()
    busy_done=lambda:A.wait_for_function('()=>!document.body.classList.contains("busy")',timeout=60000)
    wait(A,lambda:mes().evaluate('()=>!!ASSIST.status()') and conv().evaluate('()=>!!ASSIST.status()'))
    A.set_input_files('#aFile',str(T/'box-freecad.html'));busy_done();A.click('#aAuto');busy_done()
    A.click('#aStep2');busy_done();A.wait_for_timeout(500);c=conv()
    ok('отдельной зелёной кнопки вверху панели нет (скачивание — обычной кнопкой)',c.locator('#bdTop').count()==0)
    c.evaluate('()=>{window.__trSlow=250}')   # перевод медленнее — чтобы увидеть прогресс
    A.click('#aSave')
    ok('«⬇ Скачать» открывает окно проверки перевода',wait(A,lambda:c.locator('.trx').is_visible(),8000))
    pr=c.locator('.trx-prog')
    ok('посередине окна — прогресс перевода в процентах',wait(A,lambda:pr.is_visible() and re.search(r'\d+\s*%',pr.inner_text()),4000),pr.inner_text() if pr.count() else '')
    bx,px=c.locator('.trx-box').bounding_box(),pr.bounding_box()
    cx,cy=bx['x']+bx['width']/2,bx['y']+bx['height']/2;qx,qy=px['x']+px['width']/2,px['y']+px['height']/2
    ok('прогресс по центру окна',abs(qx-cx)<bx['width']*.12 and abs(qy-cy)<bx['height']*.2,(qx,qy,cx,cy))
    op=pr.evaluate('e=>+getComputedStyle(e).opacity')
    ok('полупрозрачный (≈50%), под ним видна таблица',.4<=op<=.6 and pr.evaluate('e=>getComputedStyle(e).pointerEvents')=='none',op)
    ok('у столбцов — языки',all(x in c.inner_text('.trx-box') for x in ('RU','EN','HE')))
    ok('перевод заканчивается, прогресс исчезает',wait(A,lambda:not pr.is_visible(),20000))
    c.locator('#trOk').click();A.wait_for_timeout(300)
    ch=c.locator('.dlx')
    ok('после «ОК» — выбор: оба файла или только ползунки',ch.is_visible() and c.locator('#dlBoth').is_visible() and c.locator('#dlOne').is_visible())
    with A.expect_download(timeout=20000) as d:c.locator('#dlBoth').click()
    f=T/'dl-both.zip';d.value.save_as(f);fn=d.value.suggested_filename
    names,files=zipinfo(f)
    folder=fn[:-4]
    ok('оба файла — архив',fn.endswith('.zip'),fn)
    ok('внутри — папка с двумя файлами',len(files)==2 and all(n.startswith(folder+'/') for n in files),names)
    isready=lambda t:bool(re.search(r'<script id="embed" type="application/json">\s*\{',t))
    sf=[n for n,t in files.items() if isready(t)]
    mf=[n for n,t in files.items() if n not in sf and '__CAD_ANNOTATIONS_DATA__' in t]
    ok('файл размеров (для редактора размеров) — с размерами из шага 1',len(mf)==1 and len(re.findall(r'"type":\s*"linear"',files[mf[0]] if mf else ''))>=10,[len(re.findall(r'"type":\s*"linear"',files[x])) for x in mf])
    ok('файл с ползунками — готовая модель',len(sf)==1 and sf[0].endswith('.html'),sf)
    ok('окно выбора закрылось',not ch.is_visible())
    A.click('#aSave');A.wait_for_timeout(400)
    ok('повторное «Скачать»: перевод уже проверен — сразу выбор',ch.is_visible() and not c.locator('.trx').is_visible())
    with A.expect_download(timeout=20000) as d:c.locator('#dlOne').click()
    ok('«Только ползунки» — один html-файл',d.value.suggested_filename.endswith('.html'),d.value.suggested_filename)
    c.locator('#bd').evaluate('b=>b.click()');A.wait_for_timeout(300)
    ok('кнопка «Скачать готовый HTML» в конвертере — то же окно выбора',ch.is_visible())
    c.locator('#dlCancel').click();A.wait_for_timeout(300)
    ok('«Отмена» закрывает без скачивания',not ch.is_visible())
    A.close()

    print('Конвертер отдельно')
    c=page(OUT/'Конвертер-OBJ-HTML.html');c.wait_for_timeout(800);c.set_input_files('#f',str(T/'project.html'));c.wait_for_timeout(2500)
    c.locator('#bd').click();wait(c,lambda:c.locator('#trOk').is_visible());wait(c,lambda:not c.locator('.trx-prog').is_visible())
    c.locator('#trOk').click();c.wait_for_timeout(300)
    ok('открыт файл размеров — тоже выбор из двух вариантов',c.locator('.dlx').is_visible())
    with c.expect_download(timeout=20000) as d:c.locator('#dlBoth').click()
    f=T/'dl-both2.zip';d.value.save_as(f);names,files=zipinfo(f)
    ok('в архиве исходный файл размеров как есть и ползунки',any(n.endswith('/project.html') and t==(T/'project.html').read_text(encoding='utf8') for n,t in files.items()) and len(files)==2,names)
    c.close()
    c=page(OUT/'Конвертер-OBJ-HTML.html');c.wait_for_timeout(800);c.set_input_files('#f',str(T/'box-freecad.html'));c.wait_for_timeout(2500)
    c.locator('#bd').click();wait(c,lambda:c.locator('#trOk').is_visible());wait(c,lambda:not c.locator('.trx-prog').is_visible())
    with c.expect_download(timeout=20000) as d:c.locator('#trOk').click()
    ok('исходный FreeCAD (файла размеров нет) — после «ОК» сразу файл с ползунками',d.value.suggested_filename.endswith('.html') and not c.locator('.dlx').is_visible(),d.value.suggested_filename)
    c.close()
    ok('ошибок на страницах нет',not errors,errors[:3])
    b.close()
print(f'\nИтого: пройдено {ok_n}, ошибок {bad_n}');sys.exit(1 if bad_n else 0)
