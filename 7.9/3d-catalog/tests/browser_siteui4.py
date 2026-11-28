# Сайт, «Размеры на модели»: размеры видны сразу при открытии модели; клик по размеру на модели — карточка «Все размеры»
# (если развёрнута) переключается на его ползунок: прокрутка, подсветка, замок ползунка открывается; выбор ползунка
# в карточке подсвечивает размер на модели
import pathlib,re,json,math
exec(open(pathlib.Path(__file__).with_name('browser.py')).read().split('with sync_playwright() as p:')[0])
with sync_playwright() as p:
    b=p.chromium.launch();ctx=b.new_context(accept_downloads=True,viewport={'width':1400,'height':800});ctx.route('**/*',route);ctx.set_default_timeout(6000);errors=[]
    def page(path):
        g=ctx.new_page();g.on('pageerror',lambda e:errors.append(f'{path.name}: {e}'));g.on('dialog',lambda d:d.accept())
        g.goto(path.as_uri());g.wait_for_timeout(1200);return g
    def save(g,click,name):
        with g.expect_download(timeout=15000) as d:click()
        f=T/name;d.value.save_as(f);return f
    s=page(OUT/'Редактор-сайта.html');s.set_input_files('#fSite',str(T/'host-real.html'));s.wait_for_timeout(1000)
    s.get_by_role('button',name='Поведение').click();s.wait_for_timeout(300)
    s.locator('input[name="dimui"][value="model"]').evaluate('e=>e.click()');s.wait_for_timeout(200)
    f=save(s,lambda:s.click('#btnSave'),'ui4-model.html');s.close()

    print('Размеры видны сразу при открытии модели')
    w=page(f);w.locator('#catalog-grid .model-card').first.click();w.wait_for_timeout(600)
    D=lambda:w.evaluate('()=>window.__objrt.dims()')
    d=D();vp=w.evaluate('()=>document.querySelector(".viewport-pane").getBoundingClientRect().toJSON()')
    fin=lambda v:isinstance(v,(int,float)) and math.isfinite(v)
    ok('сразу после открытия — подписи размеров на своих местах (числа, а не NaN)',len(d)>=5 and all(fin(x['x']) and fin(x['y']) and fin(x['off']) for x in d),[(x['x'],x['y'],x['off']) for x in d[:3]])
    ok('и внутри окна модели',all(vp['left']-5<=x['x']<=vp['right']+5 and vp['top']-5<=x['y']<=vp['bottom']+5 for x in d),[(round(x['x']),round(x['y'])) for x in d[:4]])
    ok('стили подписей без NaN',w.evaluate('()=>[...document.querySelectorAll("#objrt-dims .objrt-dl")].every(e=>e.style.left&&!e.style.left.includes("NaN")&&e.style.display!=="none")'))
    ok('размерные линии построены (координаты конечные)',w.evaluate('()=>window.__objrt.dimLinesOk()'))

    print('Клик по размеру на модели → ползунок в карточке')
    keys=[x['key'] for x in d];k=keys[-1]
    item=lambda k:f'.objrt-dimcard .param-item:has(input[type=range][data-key="{k}"])'
    w.locator(f'#objrt-dims .objrt-dl[data-key="{k}"]').dispatch_event('click');w.wait_for_timeout(900)
    inview=w.evaluate('''k=>{const it=document.querySelector('.objrt-dimcard input[type=range][data-key="'+k+'"]').closest(".param-item"),p=document.getElementById("controls-pane").getBoundingClientRect(),r=it.getBoundingClientRect();return r.top>=p.top-1&&r.bottom<=p.bottom+1}''',k)
    ok('карточка прокручена к его ползунку',inview)
    ok('ползунок подсвечен',w.locator(item(k)).get_attribute('class').find('objrt-hl')>=0)
    lk=w.locator(item(k)+' .sx-lock input')
    ok('замок ползунка открыт — им можно двигать',(lk.count()==0 or lk.is_checked()) and not w.locator(f'.objrt-dimcard input[type=range][data-key="{k}"]').is_disabled())
    ok('другие ползунки не подсвечены',w.locator('.objrt-dimcard .param-item.objrt-hl').count()==1)
    ok('размер на модели тоже подсвечен',[x['key'] for x in D() if x['hl']]==[k])
    w.locator('.objrt-pop .objrt-pop-x').click();w.wait_for_timeout(200)

    print('Выбор ползунка в карточке → подсветка размера на модели')
    k2=keys[1]
    w.locator(f'.objrt-dimcard input[type=range][data-key="{k2}"]').dispatch_event('pointerdown');w.wait_for_timeout(200)
    hl=[x['key'] for x in D() if x['hl']]
    ok('касание ползунка подсвечивает его размер на модели',hl==[k2],hl)
    ok('подпись выделена',w.locator(f'#objrt-dims .objrt-dl[data-key="{k2}"]').get_attribute('class').find('objrt-on')>=0)
    ok('остальные подписи приглушены',w.evaluate('k=>[...document.querySelectorAll("#objrt-dims .objrt-dl")].filter(e=>e.dataset.key!==k).every(e=>+getComputedStyle(e).opacity<1)',k2))
    k3=keys[2];cb=w.locator(item(k3)+' .sx-lock input')
    if cb.count():
        cb.evaluate('c=>{c.checked=true;c.dispatchEvent(new Event("change",{bubbles:true}))}');w.wait_for_timeout(200)
        ok('галочка ползунка тоже выбирает его размер',[x['key'] for x in D() if x['hl']]==[k3])
    r=w.locator(f'.objrt-dimcard input[type=range][data-key="{k3}"]')
    r.evaluate('r=>{r.value=String((+r.min+ +r.max)/2);r.dispatchEvent(new Event("input",{bubbles:true}))}');w.wait_for_timeout(300)
    ok('после перестройки модели подсветка остаётся',[x['key'] for x in D() if x['hl']]==[k3])
    w.locator('.objrt-dimcard-h').click();w.wait_for_timeout(200)
    w.locator(f'#objrt-dims .objrt-dl[data-key="{k}"]').dispatch_event('click');w.wait_for_timeout(300)
    ok('карточка свёрнута — клик по размеру её не разворачивает, открывается окошко',not w.locator('.objrt-dimcard .param-item').first.is_visible() and w.locator('.objrt-pop').is_visible())
    ok('ошибок на страницах нет',not errors,errors[:3])
    b.close()
print(f'\nИтого: пройдено {ok_n}, ошибок {bad_n}');sys.exit(1 if bad_n else 0)
