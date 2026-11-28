# Сайт: линии размеров на модели толще и ярче (слой поверх, 2 px с обводкой); окошко тянется за любое место, кроме
# полей и кнопок, курсор — маленький крестик; 0 / 0.0 / 0.00 в окошке — прямо над полем размера; на панели выбор
# точности — под «Масштабом» и не уходит при прокрутке, без значков %; в «Размеры на модели» вместо слов
# «Ползунки размеров» — переключатель мм / см
import pathlib,re,json
exec(open(pathlib.Path(__file__).with_name('browser.py')).read().split('with sync_playwright() as p:')[0])
with sync_playwright() as p:
    b=p.chromium.launch();ctx=b.new_context(accept_downloads=True,viewport={'width':1400,'height':760});ctx.route('**/*',route);ctx.set_default_timeout(8000);errors=[]
    def page(path):
        g=ctx.new_page();g.on('pageerror',lambda e:errors.append(f'{path.name}: {e}'));g.on('dialog',lambda d:d.accept())
        g.goto(path.as_uri());g.wait_for_timeout(1200);return g
    def site(mode,name):
        s=page(OUT/'Редактор-сайта.html');s.set_input_files('#fSite',str(T/'host-real.html'));s.wait_for_timeout(1000)
        s.get_by_role('button',name='Поведение').click();s.wait_for_timeout(300);s.locator(f'input[name="dimui"][value="{mode}"]').evaluate('e=>e.click()')
        with s.expect_download() as d:s.click('#btnSave')
        f=T/name;d.value.save_as(f);s.close();return f
    fm=site('model','ui8-model.html');fc=site('classic','ui8-classic.html')
    def open_model(g):g.locator('#catalog-grid .model-card').first.click();g.wait_for_timeout(900)
    def below_scale(g,label):
        sc=g.evaluate('()=>{const r=document.querySelector(\'#controls-pane input[type=range][data-key="sc"]\');return r&&r.closest(".param-item").getBoundingClientRect().toJSON()}')
        pr=g.locator('#controls-pane .objrt-prec-panel')
        ok(f'{label}: 0 / 0.0 / 0.00 — сразу под «Масштабом»',sc and pr.count()==1 and pr.bounding_box()['y']>=sc['bottom']-2 and pr.bounding_box()['y']-sc['bottom']<40,(sc and sc['bottom'],pr.bounding_box() if pr.count() else None))
        ok(f'{label}: при прокрутке остаётся на виду (прилипает)',pr.evaluate('e=>getComputedStyle(e).position')=='sticky')
        t=g.evaluate('()=>document.querySelector(\'#controls-pane input[type=range][data-key="sc"]\').closest(".param-item").innerText')
        ok(f'{label}: у «Масштаба» нет значков %',('%' not in t),t)

    print('Размеры на модели')
    w=page(fm);open_model(w)
    paths=w.locator('#objrt-dims svg.objrt-lines path.objrt-ln')
    n=len(w.evaluate('()=>window.__objrt.dims()'))
    ok('линии размеров нарисованы слоем поверх модели — у каждого размера',paths.count()>=n and n>=5,(paths.count(),n))
    sw=paths.first.evaluate('e=>parseFloat(getComputedStyle(e).strokeWidth)')
    hw=w.locator('#objrt-dims svg.objrt-lines path.objrt-halo').first.evaluate('e=>parseFloat(getComputedStyle(e).strokeWidth)')
    ok('толщина — средняя: толще прежних 1 px, тоньше 2 px',1<sw<2 and hw<=3,(sw,hw))
    ok('есть лёгкая обводка для контраста',w.locator('#objrt-dims svg.objrt-lines path.objrt-halo').count()>=n)
    ops=paths.evaluate_all('ps=>ps.map(p=>+getComputedStyle(p).opacity)')
    ok('ничего не выбрано — все линии тусклые',all(o<.7 for o in ops),ops[:4])
    ok('у линии есть отрезки на экране',all(re.search(r'M\s*[\d.-]+',x) for x in paths.evaluate_all('ps=>ps.map(p=>p.getAttribute("d")||"")')[:n]))
    ok('слева/справа «Ползунки размеров» убрано, на месте — мм / см',not w.locator('#ui-dims-label').is_visible() and w.locator('#unit-btn-mm').is_visible() and w.locator('#unit-btn-cm').is_visible())
    below_scale(w,'Размеры на модели')
    pads=w.evaluate('()=>[...document.querySelectorAll("#controls-pane .param-item .range-safe-pad")].filter(e=>e.offsetParent!==null).length')
    ok('Размеры на модели: по бокам ползунков в карточках тоже нет обозначений',pads==0,pads)
    k=w.evaluate('()=>window.__objrt.dims()[0].key')
    w.locator(f'#objrt-dims .objrt-dl[data-key="{k}"]').dispatch_event('click');w.wait_for_timeout(300)
    on=w.evaluate('k=>{const ls=[...document.querySelectorAll("#objrt-dims svg.objrt-lines path.objrt-ln")];return ls.map(p=>[p.dataset.key,+getComputedStyle(p).opacity,parseFloat(getComputedStyle(p).strokeWidth)])}',k)
    me=[x for x in on if x[0]==k];oth=[x for x in on if x[0]!=k]
    ok('выбрали размер — его линия загорается (ярко и чуть толще)',me and me[0][1]==1 and me[0][2]>=2,me)
    ok('остальные остаются тусклыми',oth and all(x[1]<.7 for x in oth),oth[:3])
    w.locator('.lang-btn[data-lang="ru"]').dispatch_event('click');w.wait_for_timeout(400)
    for sel,nm in (('.objrt-pop .objrt-prec-lbl','в окошке'),('#controls-pane .objrt-prec-panel .objrt-prec-lbl','на панели')):
        lb=w.locator(sel)
        ok(f'{nm}: перед 0 / 0.0 / 0.00 — пояснение',lb.count()==1 and lb.is_visible() and 'после запятой' in lb.inner_text(),lb.inner_text() if lb.count() else '')
    pop=w.locator('.objrt-pop');nb=w.locator('.objrt-pop input[type=number]').bounding_box();pr=w.locator('.objrt-pop .objrt-prec').bounding_box()
    ok('в окошке 0 / 0.0 / 0.00 — прямо над полем размера',abs((pr['x']+pr['width']/2)-(nb['x']+nb['width']/2))<=8 and pr['y']+pr['height']<=nb['y']+1,(pr,nb))
    cur=pop.evaluate('e=>getComputedStyle(e).cursor')
    ok('курсор над окошком — маленький крестик (свой значок)','url(' in cur,cur[:60])
    ok('над полем ввода курсор обычный',w.locator('.objrt-pop input[type=number]').evaluate('e=>getComputedStyle(e).cursor')!=cur)
    pb=pop.bounding_box();x0,y0=pb['x']+pb['width']-10,pb['y']+pb['height']-5
    ok('точка у нижнего края — не поле и не кнопка',pop.evaluate('(p,[x,y])=>{const e=document.elementFromPoint(x,y);return p.contains(e)&&!e.closest("input,button")}',[x0,y0]))
    w.mouse.move(x0,y0);w.mouse.down();w.mouse.move(x0-90,y0+40,steps=6);w.mouse.up();w.wait_for_timeout(250)
    p2=pop.bounding_box()
    ok('окошко тянется не только за заголовок',abs(p2['x']-pb['x']+90)<=6 and abs(p2['y']-pb['y']-40)<=6,(pb['x'],pb['y'],p2['x'],p2['y']))
    w.close()

    print('Классический')
    c=page(fc);open_model(c)
    below_scale(c,'Классический')
    pane=c.evaluate('''()=>{const pr=document.querySelector("#controls-pane .objrt-prec-panel");let s=pr.parentElement;while(s&&!(s.scrollHeight>s.clientHeight+5&&/(auto|scroll)/.test(getComputedStyle(s).overflowY)))s=s.parentElement;if(!s)return null;s.scrollTop=s.scrollHeight;return true}''')
    c.wait_for_timeout(300)
    vis=c.evaluate('()=>{const pr=document.querySelector("#controls-pane .objrt-prec-panel").getBoundingClientRect(),p=document.getElementById("controls-pane").getBoundingClientRect();return pr.top>=p.top-1&&pr.bottom<=p.bottom+1}')
    ok('Классический: прокрутили панель вниз — выбор точности на виду',pane and vis,(pane,vis))
    ok('Классический: слова «Ползунки размеров» на месте',c.locator('#ui-dims-label').is_visible())
    pads=c.evaluate('()=>[...document.querySelectorAll("#controls-pane .param-item .range-safe-pad")].filter(e=>e.offsetParent!==null).length')
    ok('Классический: по бокам ползунков нет мм / см',pads==0,pads)
    ok('Классический: единица у поля числа осталась',c.evaluate('()=>[...document.querySelectorAll("#controls-pane .param-item .param-unit")].some(e=>e.offsetParent!==null&&/мм|mm|מ"מ|см|cm|ס"מ/.test(e.textContent))'))
    ok('ошибок на страницах нет',not errors,errors[:3])
    b.close()
print(f'\nИтого: пройдено {ok_n}, ошибок {bad_n}');sys.exit(1 if bad_n else 0)
