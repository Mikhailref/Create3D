# Сайт, окошко размера на модели: ползунок мышью — плавно (узкое окно вокруг значения, после отпускания центрируется
# заново); выбор точности 0 / 0.0 / 0.00 — над полем размера, кнопки мелкие
import pathlib,re,json
exec(open(pathlib.Path(__file__).with_name('browser.py')).read().split('with sync_playwright() as p:')[0])
with sync_playwright() as p:
    b=p.chromium.launch();ctx=b.new_context(accept_downloads=True,viewport={'width':1400,'height':850});ctx.route('**/*',route);ctx.set_default_timeout(8000);errors=[]
    def page(path):
        g=ctx.new_page();g.on('pageerror',lambda e:errors.append(f'{path.name}: {e}'));g.on('dialog',lambda d:d.accept())
        g.goto(path.as_uri());g.wait_for_timeout(1200);return g
    s=page(OUT/'Редактор-сайта.html');s.set_input_files('#fSite',str(T/'host-real.html'));s.wait_for_timeout(1000)
    s.get_by_role('button',name='Поведение').click();s.wait_for_timeout(300);s.locator('input[name="dimui"][value="model"]').evaluate('e=>e.click()')
    with s.expect_download() as d:s.click('#btnSave')
    f=T/'ui6-model.html';d.value.save_as(f);s.close()
    w=page(f);w.locator('#catalog-grid .model-card').first.click();w.wait_for_timeout(800)
    num=lambda k:float(w.evaluate('k=>document.getElementById("num-"+k).value',k))
    hostspan=lambda k:w.evaluate('k=>{const r=document.querySelector(\'#controls-pane input[type=range][data-key="\'+k+\'"]\');return +r.max-+r.min}',k)
    D=w.evaluate('()=>window.__objrt.dims()')
    for k in [D[0]['key'],D[-1]['key']]:
        print('Размер',k)
        w.locator(f'#objrt-dims .objrt-dl[data-key="{k}"]').dispatch_event('click');w.wait_for_timeout(300)
        r=w.locator('.objrt-pop input[type=range]');v0=num(k)
        mn,mx=float(r.get_attribute('min')),float(r.get_attribute('max'))
        ok('ползунок окошка — узкое окно вокруг значения (не весь ход)',mn<=v0<=mx and (mx-mn)<=max(abs(v0)*.8,2) and (mx-mn)<hostspan(k)*.6,(mn,mx,v0,hostspan(k)))
        bb=r.bounding_box();fx=(v0-mn)/(mx-mn) if mx>mn else .5
        x0=bb['x']+8+(bb['width']-16)*fx;y0=bb['y']+bb['height']/2
        ok('ползунок окошка широкий (не меньше 170 px)',bb['width']>=170,bb['width'])
        w.mouse.move(x0,y0);w.mouse.down();w.mouse.move(x0+30,y0,steps=6);w.mouse.up();w.wait_for_timeout(300)
        v1=num(k)
        ok('мышью на 30 px — небольшое изменение (≤ 20% размера)',0<abs(v1-v0)<=max(abs(v0)*.2,.6),(v0,v1))
        ok('поле окошка и сайт согласованы',abs(float(w.locator('.objrt-pop input[type=number]').input_value())-v1)<1e-6)
        mn2,mx2=float(r.get_attribute('min')),float(r.get_attribute('max'))
        ok('после отпускания окно снова вокруг нового значения',mn2<v1<mx2 and abs((mn2+mx2)/2-v1)<=(mx2-mn2)*.26 or mn2==float(w.evaluate('k=>document.querySelector(\'#controls-pane input[type=range][data-key="\'+k+\'"]\').min',k)),(mn2,mx2,v1))
        pr=w.locator('.objrt-pop .objrt-prec');nb=w.locator('.objrt-pop input[type=number]')
        pb,nbb=pr.bounding_box(),nb.bounding_box()
        ok('выбор точности — над полем размера',pb['y']+pb['height']<=nbb['y']+1,(pb,nbb['y']))
        bt=w.locator('.objrt-pop .objrt-prec [data-prec]').first.bounding_box()
        ok('кнопки точности мелкие',bt['height']<=20 and bt['width']<=40,bt)
        w.locator('.objrt-pop .objrt-pop-x').click();w.wait_for_timeout(200)
    ok('ошибок на странице нет',not errors,errors[:3])
    b.close()
print(f'\nИтого: пройдено {ok_n}, ошибок {bad_n}');sys.exit(1 if bad_n else 0)
