# Сайт, «Размеры на модели», доработки: стрелки ▲▼ в окошке видны всегда; размерную линию можно отодвинуть и придвинуть
# (тянуть подпись); у «Масштаба» нет значка %; боковая панель — небольшая карточка сверху, под ней карточка
# «Все размеры» с ползунками размеров с модели; в редакторе сайта: карточка развёрнута / свёрнута / выключена
import pathlib,re,json
exec(open(pathlib.Path(__file__).with_name('browser.py')).read().split('with sync_playwright() as p:')[0])
with sync_playwright() as p:
    b=p.chromium.launch();ctx=b.new_context(accept_downloads=True,viewport={'width':1400,'height':900});ctx.route('**/*',route);ctx.set_default_timeout(6000);errors=[]
    def page(path):
        g=ctx.new_page();g.on('pageerror',lambda e:errors.append(f'{path.name}: {e}'));g.on('dialog',lambda d:d.accept())
        g.goto(path.as_uri());g.wait_for_timeout(1200);return g
    def save(g,click,name):
        with g.expect_download(timeout=15000) as d:click()
        f=T/name;d.value.save_as(f);return f
    def site(card,name):
        s=page(OUT/'Редактор-сайта.html');s.set_input_files('#fSite',str(T/'host-real.html'));s.wait_for_timeout(1000)
        s.get_by_role('button',name='Поведение').click();s.wait_for_timeout(300)
        s.locator('input[name="dimui"][value="model"]').check(force=True);s.wait_for_timeout(200)
        if card:s.select_option('#dimCard',card);s.wait_for_timeout(200)
        return s,save(s,lambda:s.click('#btnSave'),name)
    def open_model(g):g.locator('#catalog-grid .model-card').first.click();g.wait_for_timeout(800)
    num=lambda g,k:g.evaluate('k=>document.getElementById("num-"+k).value',k)
    def drag(g,x,y,dx,dy):
        g.mouse.move(x,y);g.mouse.down();g.mouse.move(x+dx,y+dy,steps=10);g.mouse.up();g.wait_for_timeout(300)

    print('Редактор сайта: карточка «Все размеры»')
    s,f_open=site(None,'ui2-open.html')
    ok('рядом с «Размеры на модели» — выбор карточки со всеми размерами',s.locator('#dimCard option').count()==3 and 'Карточка со всеми размерами' in s.inner_text('body'))
    ok('по умолчанию развёрнута',s.locator('#dimCard').input_value()=='open')
    s.select_option('#dimCard','closed');s.wait_for_timeout(200)
    ok('выбор записан в настройки',s.evaluate('()=>readCfg(site).x.dimcard')=='closed')
    s.close()
    s,f_closed=site('closed','ui2-closed.html');s.close()
    s,f_off=site('off','ui2-off.html');s.close()

    print('Сайт: карточки')
    w=page(f_open);open_model(w)
    D=lambda:w.evaluate('()=>window.__objrt.dims()')
    keys=[x['key'] for x in D()]
    pane=w.locator('#controls-pane')
    ok('боковая панель — карточки',w.locator('#controls-pane > .objrt-card').count()==2)
    h1=w.evaluate('()=>document.querySelector("#controls-pane > .objrt-card").getBoundingClientRect().height');hp=pane.bounding_box()['height']
    ok('первая карточка небольшая — не во всю высоту',h1<hp*.7,(h1,hp))
    card=w.locator('.objrt-dimcard')
    ckeys=w.evaluate('()=>[...document.querySelectorAll(".objrt-dimcard .param-item input[type=range]")].map(r=>r.dataset.key)')
    ok('под ней карточка «Все размеры» с ползунками всех размеров на модели',card.is_visible() and sorted(ckeys)==sorted(keys),(ckeys,keys))
    ok('ползунки в карточке видны (развёрнута)',w.locator('.objrt-dimcard .param-item').first.is_visible())
    k=keys[0];r=w.locator(f'.objrt-dimcard input[type=range][data-key="{k}"]')
    mn,mx=float(r.get_attribute('min')),float(r.get_attribute('max'));tv=round(mn+(mx-mn)*.66,1)
    r.evaluate('(r,v)=>{r.value=v;r.dispatchEvent(new Event("input",{bubbles:true}))}',str(tv));w.wait_for_timeout(300)
    ok('ползунок в карточке меняет размер и подпись на модели',abs(float(num(w,k))-tv)<.11 and abs(float(re.sub(r'[^\d.]','',[x for x in D() if x['key']==k][0]['text']))-tv)<.11,(num(w,k),tv))
    sc=w.evaluate('()=>{const r=document.querySelector(\'#params-container input[type=range][data-key="sc"]\');const it=r&&r.closest(".param-item");return it?it.innerText:null}')
    ok('«Масштаб» в первой карточке — без значка %',sc is not None and '%' not in sc,sc)
    w.locator('.objrt-dimcard-h').click();w.wait_for_timeout(250)
    ok('заголовок карточки сворачивает её',not w.locator('.objrt-dimcard .param-item').first.is_visible())
    w.locator('.objrt-dimcard-h').click();w.wait_for_timeout(250)
    ok('и разворачивает',w.locator('.objrt-dimcard .param-item').first.is_visible())

    print('Окошко размера: стрелки ▲▼')
    w.locator(f'#objrt-dims .objrt-dl[data-key="{k}"]').click();w.wait_for_timeout(250)
    up,dn=w.locator('.objrt-pop .objrt-pop-up'),w.locator('.objrt-pop .objrt-pop-dn')
    ok('стрелки вверх и вниз видны сразу, без наведения',up.is_visible() and dn.is_visible())
    v0=float(num(w,k));st=float(w.locator(f'.objrt-dimcard input[type=range][data-key="{k}"]').get_attribute('step'))
    up.click();w.wait_for_timeout(250)
    ok('▲ увеличивает размер на шаг',abs(float(num(w,k))-(v0+st))<1e-6,(v0,st,num(w,k)))
    dn.click();dn.click();w.wait_for_timeout(250)
    ok('▼ уменьшает',abs(float(num(w,k))-(v0-st))<1e-6,(v0,num(w,k)))
    ok('поле окошка следит за значением',abs(float(w.locator('.objrt-pop input[type=number]').input_value())-(v0-st))<1e-6)
    w.locator('.objrt-pop .objrt-pop-x').click();w.wait_for_timeout(200)

    print('Отодвинуть и придвинуть размерную линию')
    d=[x for x in D() if x['key']==k][0];o0=d['off']
    vx,vy=d['bx']-d['ax'],d['by']-d['ay'];n=(vx*vx+vy*vy)**.5
    drag(w,d['x'],d['y'],-vy/n*50,vx/n*50);d2=[x for x in D() if x['key']==k][0]
    ok('тянем подпись поперёк линии — линия отходит от модели',abs(d2['off']-o0)>.5,(o0,d2['off']))
    ok('окошко при перетаскивании не открывается',not w.locator('.objrt-pop').is_visible())
    drag(w,d2['x'],d2['y'],vy/n*50,-vx/n*50);d3=[x for x in D() if x['key']==k][0]
    ok('обратно — придвигается',abs(d3['off']-o0)<abs(d2['off']-o0),(o0,d2['off'],d3['off']))
    drag(w,d3['x'],d3['y'],-vy/n*900,vx/n*900);d4=[x for x in D() if x['key']==k][0]
    ok('далеко не улетает — предел по размеру модели',abs(d4['off'])<=d4['lim']+1e-6 and d4['lim']>0,(d4['off'],d4['lim']))
    drag(w,d4['x'],d4['y'],vy/n*900,-vx/n*900)
    w.locator(f'#objrt-dims .objrt-dl[data-key="{k}"]').dispatch_event('click');w.wait_for_timeout(250)
    ok('обычный клик по подписи по-прежнему открывает окошко',w.locator('.objrt-pop').is_visible())
    w.close()

    c=page(f_closed);open_model(c)
    ok('«свёрнута»: карточка есть, ползунки скрыты',c.locator('.objrt-dimcard').is_visible() and not c.locator('.objrt-dimcard .param-item').first.is_visible())
    c.locator('.objrt-dimcard-h').click();c.wait_for_timeout(250)
    ok('посетитель может её развернуть',c.locator('.objrt-dimcard .param-item').first.is_visible())
    c.close()
    o=page(f_off);open_model(o)
    ok('«выключена»: карточки со всеми размерами нет',o.locator('.objrt-dimcard').count()==0 or not o.locator('.objrt-dimcard').is_visible())
    ok('размеры по-прежнему на модели',len(o.evaluate('()=>window.__objrt.dims()'))>=5)
    o.close()
    ok('ошибок на страницах нет',not errors,errors[:3])
    b.close()
print(f'\nИтого: пройдено {ok_n}, ошибок {bad_n}');sys.exit(1 if bad_n else 0)
