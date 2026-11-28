# Сайт, доработки: единица у размеров на модели — на языке сайта (после смены языка тоже); точность (0 / 0.0 / 0.00)
# в окошке размера на модели; точность по умолчанию — в редакторе сайта («Карточка модели»), для обоих интерфейсов;
# телефон: окошко закрывается касанием модели, ползунки менее чувствительные (тянуть, а не прыгать к пальцу)
import pathlib,re,json
exec(open(pathlib.Path(__file__).with_name('browser.py')).read().split('with sync_playwright() as p:')[0])
with sync_playwright() as p:
    b=p.chromium.launch();ctx=b.new_context(accept_downloads=True,viewport={'width':1400,'height':900});ctx.route('**/*',route);ctx.set_default_timeout(6000);errors=[]
    def page(path,c=None):
        g=(c or ctx).new_page();g.on('pageerror',lambda e:errors.append(f'{path.name}: {e}'));g.on('dialog',lambda d:d.accept())
        g.goto(path.as_uri());g.wait_for_timeout(1200);return g
    def save(g,click,name):
        with g.expect_download(timeout=15000) as d:click()
        f=T/name;d.value.save_as(f);return f
    def site(mode,prec,name,check=False):
        s=page(OUT/'Редактор-сайта.html');s.set_input_files('#fSite',str(T/'host-real.html'));s.wait_for_timeout(1000)
        s.get_by_role('button',name='Поведение').click();s.wait_for_timeout(300)
        s.locator(f'input[name="dimui"][value="{mode}"]').check(force=True);s.wait_for_timeout(200)
        s.get_by_role('button',name='Карточка модели').click();s.wait_for_timeout(400)
        if check:
            ok('в «Карточке модели» — выбор точности по умолчанию',s.locator('#precDef option').count()==3 and 'Знаков после запятой по умолчанию' in s.inner_text('body'))
            ok('по умолчанию — 0.00',s.locator('#precDef').input_value()=='2')
        if prec is not None:s.select_option('#precDef',str(prec));s.wait_for_timeout(200)
        if check:ok('выбор записан в настройки',s.evaluate('()=>readCfg(site).x.prec')==prec)
        f=save(s,lambda:s.click('#btnSave'),name);s.close();return f
    def fresh(g):g.evaluate('()=>localStorage.removeItem("objrt-prec")');g.reload();g.wait_for_timeout(1200)
    def open_model(g):g.locator('#catalog-grid .model-card').first.click();g.wait_for_timeout(800)
    num=lambda g,k:g.evaluate('k=>document.getElementById("num-"+k).value',k)

    print('Редактор сайта: точность по умолчанию')
    fm=site('model',1,'ui3-model.html',True)
    fc=site('classic',0,'ui3-classic.html')

    print('Размеры на модели: язык и точность')
    w=page(fm);fresh(w);open_model(w)
    D=lambda:w.evaluate('()=>window.__objrt.dims()')
    w.locator('.lang-btn[data-lang="ru"]').dispatch_event('click');w.wait_for_timeout(400)
    t=[x['text'] for x in D()]
    ok('после смены языка на RU единица у размеров на модели — «мм»',all(x.endswith('мм') and 'מ' not in x for x in t),t[:3])
    ok('точность по умолчанию из редактора: 1 знак',all(re.fullmatch(r'Ø?\d+\.\d мм',x) for x in t),t[:4])
    ok('вверху панели — тот же выбор точности (мелкие кнопки)',w.locator('#controls-pane .objrt-prec-panel [data-prec]').count()==3)
    k=D()[0]['key'];w.locator(f'#objrt-dims .objrt-dl[data-key="{k}"]').dispatch_event('click');w.wait_for_timeout(250)
    pr=w.locator('.objrt-pop .objrt-prec [data-prec]')
    ok('выбор точности — в окошке размера на модели',pr.count()==3 and w.locator('.objrt-pop .objrt-prec [data-prec="1"].active').count()==1)
    ok('единица в окошке — тоже на языке сайта',w.inner_text('.objrt-pop .objrt-pop-u').strip()=='мм',w.inner_text('.objrt-pop .objrt-pop-u'))
    w.locator('.objrt-pop .objrt-prec [data-prec="0"]').click();w.wait_for_timeout(300)
    t=[x['text'] for x in D()]
    ok('«0» в окошке — целые на всех размерах',all(re.fullmatch(r'Ø?\d+ мм',x) for x in t),t[:4])
    ok('окошко остаётся открытым',w.locator('.objrt-pop').is_visible())
    w.locator('.lang-btn[data-lang="en"]').dispatch_event('click');w.wait_for_timeout(400)
    ok('EN — единица по-английски',all('мм' not in x['text'] and 'מ' not in x['text'] for x in D()),[x['text'] for x in D()][:2])
    w.close()

    print('Классический: точность по умолчанию из редактора')
    c=page(fc);fresh(c);open_model(c)
    ok('выбор точности в панели, выбрано «0»',c.locator('#controls-pane .objrt-prec [data-prec="0"].active').count()==1)
    ks=c.evaluate('()=>[...document.querySelectorAll("#params-container input[type=range][data-key]")].map(r=>r.dataset.key).filter(k=>k!=="sc")')
    ok('числа в полях — целые',all(re.fullmatch(r'-?\d+',num(c,k)) for k in ks[:5]),[num(c,k) for k in ks[:5]])
    c.locator('#controls-pane .objrt-prec [data-prec="2"]').click();c.wait_for_timeout(300);c.reload();c.wait_for_timeout(1200);open_model(c)
    ok('выбор посетителя важнее значения по умолчанию',c.locator('#controls-pane .objrt-prec [data-prec="2"].active').count()==1)
    c.close()

    print('Телефон')
    m=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True);m.route('**/*',route);m.set_default_timeout(6000)
    g=page(fm,m);fresh(g);open_model(g)
    k=g.evaluate('()=>window.__objrt.dims()[0].key')
    g.locator(f'#objrt-dims .objrt-dl[data-key="{k}"]').dispatch_event('click');g.wait_for_timeout(250)
    ok('окошко размера открыто',g.locator('.objrt-pop').is_visible())
    vp=g.evaluate('''()=>{const v=document.querySelector(".viewport-pane").getBoundingClientRect(),p=document.querySelector(".objrt-pop").getBoundingClientRect();
      const pts=[];for(let y=v.top+v.height*.55;y>v.top+20;y-=25)for(let x=v.right-60;x>v.left+80;x-=25){const e=document.elementFromPoint(x,y);if(e&&e.tagName==="CANVAS")pts.push([x,y])}return pts[0]}''')
    g.wait_for_timeout(800);g.touchscreen.tap(vp[0],vp[1]);g.wait_for_timeout(300)
    ok('касание модели закрывает окошко (не только ✕)',not g.locator('.objrt-pop').is_visible(),vp)
    # то же, если сайт сам перехватывает касания у окна 3D (как бывает у управления камерой)
    g.evaluate('()=>{const v=document.querySelector(".viewport-pane");["pointerdown","pointerup","touchstart","touchend"].forEach(n=>v.addEventListener(n,e=>e.stopPropagation(),true))}')
    for pt,name in (('corner','пустое место окна 3D (угол)'),('center','модель (середина)')):
        g.locator(f'#objrt-dims .objrt-dl[data-key="{k}"]').dispatch_event('click');g.wait_for_timeout(600)
        xy=g.evaluate('''w=>{const v=document.querySelector(".viewport-pane").getBoundingClientRect(),q=document.querySelector(".objrt-pop").getBoundingClientRect();
          const out=(r,x,y,m)=>x<r.left-m||x>r.right+m||y<r.top-m||y>r.bottom+m,labs=[...document.querySelectorAll("#objrt-dims .objrt-dl")].map(e=>e.getBoundingClientRect());
          const far=(x,y)=>out(q,x,y,30)&&labs.every(r=>out(r,x,y,20));
          if(w==="corner")return far(v.right-12,v.top+v.height*.6)?[v.right-12,v.top+v.height*.6]:[v.left+12,v.top+v.height*.6];
          for(let r=0;r<v.height/2;r+=12)for(let a=0;a<6.28;a+=.5){const x=v.left+v.width/2+r*Math.cos(a),y=v.top+v.height/2+r*Math.sin(a),e=document.elementFromPoint(x,y);if(e&&e.tagName==="CANVAS"&&far(x,y))return [x,y]}return null}''',pt)
        opened=g.locator('.objrt-pop').is_visible()
        g.touchscreen.tap(xy[0],xy[1]);g.wait_for_timeout(300)
        ok(f'касание: {name} — окошко закрывается, даже если сайт перехватывает касания',opened and not g.locator('.objrt-pop').is_visible(),(opened,xy))
    # ползунок: тянем пальцем на 100 px — размер меняется меньше, чем у обычного ползунка; касание без движения ничего не меняет
    touch='''([k,dx,mv])=>{const r=document.querySelector('input[type=range][data-key="'+k+'"]');r.scrollIntoView({block:"center"});const b=r.getBoundingClientRect(),y=b.top+b.height/2,x0=b.left+b.width*(mv?0.5:0.95);
      const T=(x)=>new Touch({identifier:7,target:r,clientX:x,clientY:y});const ev=(n,x)=>{const t=T(x);r.dispatchEvent(new TouchEvent(n,{touches:n==="touchend"?[]:[t],targetTouches:n==="touchend"?[]:[t],changedTouches:[t],bubbles:true,cancelable:true}))};
      const v0=+r.value;ev("touchstart",x0);if(mv)for(let i=1;i<=10;i++)ev("touchmove",x0+dx*i/10);ev("touchend",x0+(mv?dx:0));return {v0,v1:+r.value,span:+r.max-+r.min,w:b.width}}'''
    rk=g.evaluate('()=>[...document.querySelectorAll(".objrt-dimcard input[type=range][data-key]")].map(r=>r.dataset.key)')[0]
    g.evaluate('k=>{const it=document.querySelector(\'input[type=range][data-key="\'+k+\'"]\').closest(".param-item"),cb=it.querySelector(".sx-lock input");if(cb&&!cb.checked){cb.checked=true;cb.dispatchEvent(new Event("change",{bubbles:true}))}}',rk);g.wait_for_timeout(200)
    before=num(g,rk)
    r=g.evaluate(touch,[rk,0,False])
    ok('касание ползунка без движения — размер не прыгает к пальцу',r['v1']==r['v0'] and num(g,rk)==before,(r,before,num(g,rk)))
    r=g.evaluate(touch,[rk,100,True]);native=100/r['w']*r['span']
    ok('тянем на 100 px — размер меняется',abs(r['v1']-r['v0'])>0,r)
    ok('но в 2+ раза меньше, чем у обычного ползунка',abs(r['v1']-r['v0'])<=native*.5,(abs(r['v1']-r['v0']),native))
    ok('модель следует за ползунком',abs(float(num(g,rk))-r['v1'])<.051,(num(g,rk),r['v1']))
    m.close()
    ok('ошибок на страницах нет',not errors,errors[:3])
    b.close()
print(f'\nИтого: пройдено {ok_n}, ошибок {bad_n}');sys.exit(1 if bad_n else 0)
