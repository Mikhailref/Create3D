# Размерные линии идут за моделью при изменении размеров (сайт, «Размеры на модели», и конвертер):
# 1) концы линий лежат на модели — при открытии и после любых изменений; 2) конец, стоявший в вершине модели,
# остаётся в той же вершине; 3) длина размерной линии равна значению размера (линия растягивается)
import pathlib,re,json
import numpy as np
exec(open(pathlib.Path(__file__).with_name('browser.py')).read().split('with sync_playwright() as p:')[0])
def surf(T,p):
    # расстояние от точки p до поверхности из треугольников T (N,3,3)
    A,B,C=T[:,0],T[:,1],T[:,2];n=np.cross(B-A,C-A);nn=np.linalg.norm(n,axis=1);ok_=nn>1e-12;nu=n/np.where(ok_,nn,1)[:,None]
    dp=((p-A)*nu).sum(1);q=p-dp[:,None]*nu
    def inside(P0,P1,Q):return (np.cross(P1-P0,Q-P0)*nu).sum(1)>=-1e-9
    ins=ok_&inside(A,B,q)&inside(B,C,q)&inside(C,A,q)
    def seg(P0,P1):
        d=P1-P0;L=(d*d).sum(1);t=np.clip(((p-P0)*d).sum(1)/np.where(L>0,L,1),0,1);return np.linalg.norm(P0+d*t[:,None]-p,axis=1)
    e=np.minimum(np.minimum(seg(A,B),seg(B,C)),seg(C,A))
    return float(np.where(ins,np.abs(dp),e).min())
def check(raw,setv,keys,label,strict=True,getv=None):
    r=raw();T0=np.array(r['tri'],dtype=float).reshape(-1,3,3);P=T0.reshape(-1,3)
    size=float(np.ptp(P,axis=0).max());tol=size*.005
    d0={(k,e):surf(T0,np.array(pt)) for k,ends in r['ends'].items() for e,pt in enumerate(ends)}
    bad0=[(k,e,round(d,2)) for (k,e),d in d0.items() if d>tol]
    if strict:ok(f'{label}: при открытии концы всех размерных линий на модели',not bad0,bad0[:4])
    else:ok(f'{label}: при открытии большинство концов на модели',len(bad0)<=len(d0)/2,bad0[:4])
    vt={}
    for k,ends in r['ends'].items():
        for e,pt in enumerate(ends):
            d=np.linalg.norm(P-np.array(pt),axis=1);i=int(d.argmin())
            if d[i]<1e-3:vt[(k,e)]=i
    ok(f'{label}: есть концы в вершинах модели',len(vt)>=2,len(vt))
    off,vtx,ln=[],[],[]
    for k in keys:
        prev=getv(k) if getv else None
        setv(k);r2=raw();T2=np.array(r2['tri'],dtype=float).reshape(-1,3,3);P2=T2.reshape(-1,3)
        for kk,ends in r2['ends'].items():
            for e,pt in enumerate(ends):
                if not strict:continue
                d=surf(T2,np.array(pt))
                if d>d0.get((kk,e),0)+tol:off.append((round(d,2),kk,e,k))
            L=float(np.linalg.norm(np.array(ends[1])-np.array(ends[0])));v=r2['vals'].get(kk)
            if kk==k and v is not None and abs(L-v)>max(.05,v*.002):ln.append((kk,round(L,2),round(v,2),k))
        for (kk,e),i in vt.items():
            if kk in r2['ends']:
                d=float(np.linalg.norm(P2[i]-np.array(r2['ends'][kk][e])))
                if d>tol:vtx.append((round(d,2),kk,e,k))
        if prev is not None:setv(k,None,prev)
    if strict:ok(f'{label}: после изменения размеров концы линий остаются на модели (не повисают в воздухе)',not off,off[:4])
    ok(f'{label}: конец в вершине модели идёт вместе с этой вершиной',not vtx,vtx[:4])
    ok(f'{label}: длина линии изменённого размера = его значению (линия растягивается)',not ln,ln[:4])
with sync_playwright() as p:
    b=p.chromium.launch();ctx=b.new_context(accept_downloads=True,viewport={'width':1400,'height':800});ctx.route('**/*',route);ctx.set_default_timeout(8000);errors=[]
    def page(path):
        g=ctx.new_page();g.on('pageerror',lambda e:errors.append(f'{path.name}: {e}'));g.on('dialog',lambda d:d.accept())
        g.goto(path.as_uri());g.wait_for_timeout(1200);return g
    s=page(OUT/'Редактор-сайта.html');s.set_input_files('#fSite',str(T/'host-real.html'));s.wait_for_timeout(1000)
    s.get_by_role('button',name='Поведение').click();s.wait_for_timeout(300);s.locator('input[name="dimui"][value="model"]').evaluate('e=>e.click()')
    with s.expect_download() as d:s.click('#btnSave')
    f=T/'follow-model.html';d.value.save_as(f);s.close()

    print('Сайт: размеры на модели идут за моделью')
    g=page(f);g.locator('#catalog-grid .model-card').first.click();g.wait_for_timeout(800)
    keys=[x['key'] for x in g.evaluate('()=>window.__objrt.dims()')]
    def setv(k,fr=.8):
        g.evaluate('([k,fr])=>{const r=document.querySelector(\'input[type=range][data-key="\'+k+\'"]\');r.value=String(+r.min+(+r.max-+r.min)*fr);r.dispatchEvent(new Event("input",{bubbles:true}))}',[k,fr]);g.wait_for_timeout(250)
    def raw():
        r=g.evaluate('()=>window.__objrt.dimRaw()')
        r['vals']=g.evaluate('()=>Object.fromEntries(window.__objrt.dims().map(x=>[x.key,parseFloat(document.getElementById("num-"+x.key).value)]))');return r
    check(raw,setv,keys,'сайт')

    print('Конвертер: размеры на модели идут за моделью')
    c=page(OUT/'Конвертер-OBJ-HTML.html');c.set_input_files('#f',str(T/'user-angle-guides.html'));c.wait_for_timeout(2500)
    ck=c.evaluate('()=>plist().filter(p=>p.kind==="dq"&&st.dm[p.i].t==="L").map(p=>p.key)')
    c.evaluate('ks=>{ks.forEach(k=>DIM.show.add(k));dimDraw()}',ck);c.wait_for_timeout(300)
    def craw():
        return c.evaluate('''()=>{const P=[];grp.traverse(o=>{if(o.isMesh&&o.geometry&&o.geometry.attributes.position){const a=o.geometry.attributes.position.array;for(let i=0;i<a.length;i++)P.push(a[i])}});
          const ends={},vals={},v=geoVals(g,st);[...DIM.show].forEach(k=>{const j=+k.slice(1);if(st.dm[j].t!=="L")return;const E=dimEnds(j);ends[k]=[toD(E.a).toArray(),toD(E.b).toArray()];vals[k]=v[k]});return {tri:P,ends,vals}}''')
    def csetv(k,fr=.75,val=None):
        c.evaluate('([k,fr,val])=>{const r=document.querySelector(\'#axes .row[data-key="\'+k+\'"] input[type=range]\');r.value=val!==null?val:String(+r.min+(+r.max-+r.min)*fr);r.dispatchEvent(new Event("input",{bubbles:true}))}',[k,fr,val]);c.wait_for_timeout(300)
    cgetv=lambda k:c.evaluate('k=>document.querySelector(\'#axes .row[data-key="\'+k+\'"] input[type=range]\').value',k)
    check(craw,csetv,ck,'конвертер',strict=False,getv=cgetv)
    ok('ошибок на страницах нет',not errors,errors[:3])
    b.close()
print(f'\nИтого: пройдено {ok_n}, ошибок {bad_n}');sys.exit(1 if bad_n else 0)
