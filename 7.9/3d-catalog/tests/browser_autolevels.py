# «Автоматизировать» в редакторе размеров: размеры ставятся на саму модель — на рёбра того элемента, который они
# измеряют, на его уровне (карман сверху — сверху, ступень — на своей высоте), а не все на одном нижнем ребре габарита
import pathlib,re,json
import numpy as np
exec(open(pathlib.Path(__file__).with_name('browser.py')).read().split('with sync_playwright() as p:')[0])
def surf(T,p):
    A,B,C=T[:,0],T[:,1],T[:,2];n=np.cross(B-A,C-A);nn=np.linalg.norm(n,axis=1);ok_=nn>1e-12;nu=n/np.where(ok_,nn,1)[:,None]
    dp=((p-A)*nu).sum(1);q=p-dp[:,None]*nu
    def inside(P0,P1,Q):return (np.cross(P1-P0,Q-P0)*nu).sum(1)>=-1e-9
    ins=ok_&inside(A,B,q)&inside(B,C,q)&inside(C,A,q)
    def seg(P0,P1):
        d=P1-P0;L=(d*d).sum(1);t=np.clip(((p-P0)*d).sum(1)/np.where(L>0,L,1),0,1);return np.linalg.norm(P0+d*t[:,None]-p,axis=1)
    e=np.minimum(np.minimum(seg(A,B),seg(B,C)),seg(C,A))
    return float(np.where(ins,np.abs(dp),e).min())
with sync_playwright() as p:
    b=p.chromium.launch();ctx=b.new_context(viewport={'width':1500,'height':900});ctx.route('**/*',route);ctx.set_default_timeout(8000);errors=[]
    for fx in ['box-freecad.html','complex-freecad.html']:
        print('Модель',fx)
        e=ctx.new_page();e.on('pageerror',lambda x:errors.append(str(x)));e.goto((OUT/'mesurments.html').as_uri());e.wait_for_timeout(1200)
        e.set_input_files('#file-input',str(T/fx));e.wait_for_timeout(1800)
        r0=e.evaluate('()=>ASSIST.automate()');e.wait_for_timeout(300)
        g=e.evaluate('()=>ASSIST.geomRaw()')
        V=np.array(g['verts'],dtype=float).reshape(-1,3);Tr=np.array(g['tri'],dtype=float).reshape(-1,3,3)
        size=float(np.ptp(V,axis=0).max());tol=size*.002
        dims=[d for d in g['dims'] if len(d['spans'])==1]
        ok('ассистент поставил размеры по каркасу',len(dims)>=5,len(dims))
        atv=lambda p:float(np.linalg.norm(V-np.array(p),axis=1).min())
        badA=[(d['name'],round(atv(d['a']),2)) for d in dims if atv(d['a'])>tol]
        ok('начало каждого размера — в вершине модели (а не на углу габарита)',not badA,badA[:4])
        nB=sum(1 for d in dims if atv(d['b'])<=tol)
        ok('конец почти у всех — тоже в вершине модели',nB>=len(dims)*.8,(nB,len(dims)))
        off=[(d['name'],round(surf(Tr,np.array(pt)),2)) for d in dims for pt in (d['a'],d['b']) if surf(Tr,np.array(pt))>tol]
        ok('все концы размеров лежат на модели',not off,off[:4])
        lv={}
        for d in dims:
            k=d['spans'][0][0];o=[q for q in range(3) if q!=k]
            lv.setdefault(k,set()).add(tuple(round(d['a'][q],1) for q in o))
        multi=[k for k,s in lv.items() if len(s)>=2]
        ok('размеры на разных уровнях модели, не на одном ребре',len(multi)>=1,{k:len(s) for k,s in lv.items()})
        e.close()
    ok('ошибок на странице нет',not errors,errors[:3])
    b.close()
print(f'\nИтого: пройдено {ok_n}, ошибок {bad_n}');sys.exit(1 if bad_n else 0)
