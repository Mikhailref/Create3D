# Сайт: точность по умолчанию из редактора — 3 варианта (0 / 0.0 / 0.00) и работает, даже если посетитель раньше
# выбирал другое (до смены значения в редакторе); выбор точности и вверху панели ползунков (в стиле окошка) —
# в обоих интерфейсах; окошко размера закрывается кликом по окну 3D (и на компьютере); ползунки мягче
import pathlib,re,json
exec(open(pathlib.Path(__file__).with_name('browser.py')).read().split('with sync_playwright() as p:')[0])
with sync_playwright() as p:
    b=p.chromium.launch();ctx=b.new_context(accept_downloads=True,viewport={'width':1400,'height':850});ctx.route('**/*',route);ctx.set_default_timeout(8000);errors=[]
    def page(path):
        g=ctx.new_page();g.on('pageerror',lambda e:errors.append(f'{path.name}: {e}'));g.on('dialog',lambda d:d.accept())
        g.goto(path.as_uri());g.wait_for_timeout(1200);return g
    def site(mode,prec,name,check=False):
        s=page(OUT/'Редактор-сайта.html');s.set_input_files('#fSite',str(T/'host-real.html'));s.wait_for_timeout(1000)
        s.get_by_role('button',name='Поведение').click();s.wait_for_timeout(300);s.locator(f'input[name="dimui"][value="{mode}"]').evaluate('e=>e.click()')
        s.get_by_role('button',name='Карточка модели').click();s.wait_for_timeout(300)
        if check:
            o=s.evaluate('()=>[...document.querySelectorAll("#precDef option")].map(o=>[o.value,o.textContent])')
            ok('в редакторе — ровно три варианта: 0 / 0.0 / 0.00',[x[0] for x in o]==['0','1','2'] and all(t in ' '.join(x[1] for x in o) for t in ('0.0','0.00')),o)
            ok('по умолчанию выбрано 0.00',s.locator('#precDef').input_value()=='2')
        if prec is not None:s.select_option('#precDef',str(prec));s.wait_for_timeout(200)
        if check:ok('выбор записан',s.evaluate('()=>readCfg(site).x.prec')==prec)
        with s.expect_download() as d:s.click('#btnSave')
        f=T/name;d.value.save_as(f);s.close();return f
    def open_model(g):g.locator('#catalog-grid .model-card').first.click();g.wait_for_timeout(800)
    dec=lambda t:len(t.split('.')[1]) if '.' in t else 0
    labdec=lambda g:sorted(set(dec(re.sub(r'[^\d.]','',x['text'])) for x in g.evaluate('()=>window.__objrt.dims()')))
    print('Точность по умолчанию')
    f0=site('model',0,'ui7-p0.html',True);f1=site('model',1,'ui7-p1.html');fc=site('classic',1,'ui7-c1.html')
    w=page(f0);w.evaluate('()=>localStorage.removeItem("objrt-prec")');w.reload();w.wait_for_timeout(1200);open_model(w)
    ok('сайт с «0» — целые',labdec(w)==[0],labdec(w))
    w.locator('#controls-pane .objrt-prec [data-prec="2"]').click();w.wait_for_timeout(300)
    ok('посетитель выбрал 0.00 на панели',labdec(w)==[2],labdec(w))
    w.reload();w.wait_for_timeout(1200);open_model(w)
    ok('выбор посетителя запоминается, пока значение в редакторе то же',labdec(w)==[2],labdec(w))
    w.close()
    w=page(f1);open_model(w)
    ok('в редакторе поменяли на 0.0 — сайт открывается с 0.0, хотя раньше выбирали 0.00',labdec(w)==[1],labdec(w))
    print('Выбор точности вверху панели ползунков')
    for g,nm in ((w,'Размеры на модели'),):
        pr=g.locator('#controls-pane .objrt-prec [data-prec]')
        ok(f'{nm}: на панели три мелкие кнопки',pr.count()==3 and all(pr.nth(i).bounding_box()['height']<=20 for i in range(3)))
        first=g.locator('#controls-pane .param-item').first.bounding_box()
        ok(f'{nm}: под «Масштабом» (первая строка панели)',pr.first.bounding_box()['y']>=first['y']+first['height']-2,(pr.first.bounding_box()['y'],first['y']))
        k=g.evaluate('()=>window.__objrt.dims()[0].key')
        g.locator(f'#objrt-dims .objrt-dl[data-key="{k}"]').dispatch_event('click');g.wait_for_timeout(300)
        g.locator('#controls-pane .objrt-prec [data-prec="0"]').click();g.wait_for_timeout(300)
        ok(f'{nm}: кнопка на панели и окошко согласованы',g.locator('.objrt-pop .objrt-prec [data-prec="0"].active').count()==1 and labdec(g)==[0])
    c=page(fc);c.evaluate('()=>localStorage.removeItem("objrt-prec")');c.reload();c.wait_for_timeout(1200);open_model(c)
    pr=c.locator('#controls-pane .objrt-prec [data-prec]')
    ok('Классический: те же мелкие кнопки вверху панели, выбрано 0.0',pr.count()==3 and pr.first.bounding_box()['height']<=20 and c.locator('#controls-pane .objrt-prec [data-prec="1"].active').count()==1)
    fb=c.locator('#controls-pane .param-item').first.bounding_box()
    ok('Классический: под «Масштабом»',pr.first.bounding_box()['y']>=fb['y']+fb['height']-2)
    c.close()

    print('Окошко закрывается кликом по 3D (мышь)')
    k=w.evaluate('()=>window.__objrt.dims()[0].key')
    def free_pt():
        return w.evaluate('''()=>{const v=document.querySelector(".viewport-pane").getBoundingClientRect(),q=document.querySelector(".objrt-pop").getBoundingClientRect(),labs=[...document.querySelectorAll("#objrt-dims .objrt-dl")].map(e=>e.getBoundingClientRect());
          const out=(r,x,y,m)=>x<r.left-m||x>r.right+m||y<r.top-m||y>r.bottom+m;
          for(let y=v.bottom-40;y>v.top+40;y-=20)for(let x=v.left+40;x<v.right-40;x+=20){const e=document.elementFromPoint(x,y);if(e&&e.tagName==="CANVAS"&&out(q,x,y,20)&&labs.every(r=>out(r,x,y,15)))return [x,y]}return null}''')
    w.locator(f'#objrt-dims .objrt-dl[data-key="{k}"]').dispatch_event('click');w.wait_for_timeout(300);pt=free_pt()
    w.mouse.move(pt[0],pt[1]);w.mouse.down();w.mouse.move(pt[0]+60,pt[1]+30,steps=6);w.mouse.up();w.wait_for_timeout(250)
    ok('вращение модели мышью окошко не закрывает',w.locator('.objrt-pop').is_visible())
    w.mouse.click(pt[0],pt[1]);w.wait_for_timeout(250)
    ok('клик по окну 3D закрывает окошко',not w.locator('.objrt-pop').is_visible(),pt)

    print('Окошко можно отодвинуть за заголовок')
    w.locator(f'#objrt-dims .objrt-dl[data-key="{k}"]').dispatch_event('click');w.wait_for_timeout(300)
    hd=w.locator('.objrt-pop .objrt-pop-h');p0=w.locator('.objrt-pop').bounding_box();hb=hd.bounding_box()
    hx,hy=hb['x']+hb['width']*.3,hb['y']+hb['height']/2
    w.mouse.move(hx,hy);w.mouse.down();w.mouse.move(hx-120,hy+70,steps=8);w.mouse.up();w.wait_for_timeout(300)
    p1=w.locator('.objrt-pop').bounding_box()
    ok('окошко перетащили за заголовок',abs((p1['x']-p0['x'])+120)<=6 and abs((p1['y']-p0['y'])-70)<=6,(p0['x'],p0['y'],p1['x'],p1['y']))
    ok('после перетаскивания окошко открыто',w.locator('.objrt-pop').is_visible())
    lb0=w.locator(f'#objrt-dims .objrt-dl[data-key="{k}"]').bounding_box()
    w.wait_for_timeout(400);p2=w.locator('.objrt-pop').bounding_box()
    ok('остаётся на новом месте (рядом со своим размером)',abs(p2['x']-p1['x'])<=2 and abs(p2['y']-p1['y'])<=2)
    w.locator('.objrt-pop .objrt-pop-x').click();w.wait_for_timeout(200)
    print('Ползунки мягче')
    w.locator(f'#objrt-dims .objrt-dl[data-key="{k}"]').dispatch_event('click');w.wait_for_timeout(300)
    num=lambda k:float(w.evaluate('k=>document.getElementById("num-"+k).value',k))
    r=w.locator('.objrt-pop input[type=range]');v0=num(k);mn,mx=float(r.get_attribute('min')),float(r.get_attribute('max'))
    ok('окошко: окно ползунка ±15%',(mx-mn)<=max(abs(v0)*.32,1),(mn,mx,v0))
    bb=r.bounding_box();x0=bb['x']+bb['width']/2;y0=bb['y']+bb['height']/2
    w.mouse.move(x0,y0);w.mouse.down();w.mouse.move(x0+40,y0,steps=8);w.mouse.up();w.wait_for_timeout(300);v1=num(k)
    ok('окошко: 40 px мышью — мягкое изменение (≤ 8% размера), без прыжка к курсору',0<abs(v1-v0)<=max(abs(v0)*.08,.3),(v0,v1))
    w.locator('.objrt-pop .objrt-pop-x').click()
    rk=w.evaluate('()=>[...document.querySelectorAll(".objrt-dimcard input[type=range][data-key]")].map(r=>r.dataset.key)')[1]
    w.evaluate('k=>{const it=document.querySelector(\'.objrt-dimcard input[type=range][data-key="\'+k+\'"]\').closest(".param-item"),cb=it.querySelector(".sx-lock input");if(cb&&!cb.checked){cb.checked=true;cb.dispatchEvent(new Event("change",{bubbles:true}))};it.scrollIntoView({block:"center"})}',rk);w.wait_for_timeout(300)
    cr=w.locator(f'.objrt-dimcard input[type=range][data-key="{rk}"]');bb=cr.bounding_box();span=float(cr.get_attribute('max'))-float(cr.get_attribute('min'))
    a0=num(rk);x0=bb['x']+bb['width']*.5;y0=bb['y']+bb['height']/2
    w.mouse.move(x0,y0);w.mouse.down();w.wait_for_timeout(100);a_down=num(rk)
    w.mouse.move(x0+100,y0,steps=10);w.mouse.up();w.wait_for_timeout(300);a1=num(rk)
    native=100/bb['width']*span
    ok('карточка: нажатие на ползунок не прыгает к курсору',abs(a_down-a0)<1e-6,(a0,a_down))
    ok('карточка: 100 px мышью — меньше половины обычного хода',0<abs(a1-a0)<=native*.5,(a0,a1,native))
    ok('ошибок на страницах нет',not errors,errors[:3])
    b.close()
print(f'\nИтого: пройдено {ok_n}, ошибок {bad_n}');sys.exit(1 if bad_n else 0)
