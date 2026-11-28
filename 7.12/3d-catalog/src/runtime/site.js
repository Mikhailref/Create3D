// ===== Подключение OBJ-моделей к каталогу сайта =====
const REG = (function () {
  try {
    const el = document.getElementById('obj-models-data');
    const t = el ? el.textContent.trim() : '';
    const d = t ? JSON.parse(t) : {};
    return { models: Array.isArray(d.models) ? d.models : [], hidden: Array.isArray(d.hidden) ? d.hidden : [] };
  } catch (err) { console.error('OBJ models registry error', err); return { models: [], hidden: [] }; }
})();
const byId = new Map(), state = new Map();
// ползунок размера: в панели сайта или в карточке «Все размеры» (режим «Размеры на модели»)
function rangeOf(k) {
  const q = 'input[type="range"][data-key="' + k + '"]';
  const a = typeof paramsContainer !== 'undefined' && paramsContainer && paramsContainer.querySelector(q);
  if (a) return a;
  const c = document.querySelector('.objrt-dimcard-b');
  return c ? c.querySelector(q) : null;
}
function geoVis(e) { const off = geoOff(e); return geoParams(e.geo).filter(function (p) { return !off.has(p.key); }); }
function schemaOfGeo(e) {
  const rg = (e.ui && e.ui.rg) || {};
  return geoVis(e).map(function (p) {
    let mn = p.min, mx = p.max;
    const o = rg[p.key];
    if (o && o.length === 2 && isFinite(o[0]) && isFinite(o[1])) { mn = +o[0]; mx = +o[1]; }
    mn = Math.min(mn, p.def); mx = Math.max(mx, p.def);
    return { key: p.key, min: Math.floor(mn * 10) / 10, max: Math.ceil(mx * 10) / 10, step: p.unit === 'pct' ? 1 : 0.1, def: p.def, unit: p.unit };
  });
}
function paramsOfGeo(e, lang) {
  const o = {};
  geoVis(e).forEach(function (p) { const ov = e.ui && e.ui.lab && e.ui.lab[p.key]; o[p.key] = (ov && ov[lang]) || p.lab[lang]; });
  return o;
}
function buildNB(pos, n) {
  const fn = faceNormals(pos, n), c = Math.cos(40 * Math.PI / 180), map = new Map();
  const key = function (i) { return Math.round(pos[i * 3] * 1e4) + ',' + Math.round(pos[i * 3 + 1] * 1e4) + ',' + Math.round(pos[i * 3 + 2] * 1e4); };
  for (let i = 0; i < n * 3; i++) { const k = key(i); (map.get(k) || map.set(k, []).get(k)).push((i / 3) | 0); }
  const offs = new Int32Array(n * 3 + 1), list = [];
  for (let i = 0; i < n * 3; i++) {
    const f = (i / 3) | 0;
    for (const j of map.get(key(i))) if (fn[j * 3] * fn[f * 3] + fn[j * 3 + 1] * fn[f * 3 + 1] + fn[j * 3 + 2] * fn[f * 3 + 2] > c) list.push(j);
    offs[i + 1] = list.length;
  }
  return { off: offs, list: Int32Array.from(list) };
}
function visOf(e) {
  const off = offSet(e), pl = paramList(e.axes);
  const nw = pl.filter(function (p) { return isWall(p) && !off.has(p.key); }).length;
  return pl.filter(function (p) { return !off.has(p.key) && (p.kind !== 'm' || nw > 1); });
}
function limitsOf(e, p) {
  const ax = p.ax, rg = (e.ui && e.ui.rg && e.ui.rg[p.key]) || null;
  let mn, mx, def;
  if (p.kind === 'm') { mn = 30; mx = 300; def = 100; } else if (p.kind === 't') { mn = ax.trng[0]; mx = ax.trng[1]; def = ax.tdef; } else { mn = ax.rng[p.i][0]; mx = ax.rng[p.i][1]; def = ax.def[p.i]; }
  if (rg && rg.length === 2 && isFinite(rg[0]) && isFinite(rg[1])) { mn = +rg[0]; mx = +rg[1]; }
  return { mn: Math.min(mn, def), mx: Math.max(mx, def), def: def };
}
function schemaOf(e) {
  return visOf(e).map(function (p) {
    const l = limitsOf(e, p);
    if (p.kind === 'm') return { key: p.key, min: l.mn, max: l.mx, step: 1, def: 100, unit: 'pct' };
    return { key: p.key, min: Math.floor(l.mn * 10) / 10, max: Math.ceil(l.mx * 10) / 10, step: 0.1, def: l.def, unit: 'mm' };
  });
}
function paramsOf(e, lang) {
  const o = {};
  visOf(e).forEach(function (p) { o[p.key] = labelOf(e, p, lang); });
  return o;
}
const PLACEHOLDER = '<svg viewBox="0 0 120 120" fill="none"><polygon points="22,70 60,90 98,70 60,50" fill="#cbd5e1" stroke="#0f172a" stroke-width="2.4"/><polygon points="22,70 60,90 60,104 22,84" fill="#94a3b8" stroke="#0f172a" stroke-width="2.4"/><polygon points="60,90 98,70 98,84 60,104" fill="#64748b" stroke="#0f172a" stroke-width="2.4"/></svg>';
REG.hidden.forEach(function (hid) {
  const i = MODEL_DEFS.findIndex(function (m) { return m.id === hid; });
  if (i >= 0) MODEL_DEFS.splice(i, 1);
});
REG.models.forEach(function (e) {
  if (!e || !e.id || !e.pos || !e.idx || !(Array.isArray(e.axes) || e.geo)) return;
  if (byId.has(e.id) || MODEL_DEFS.some(function (m) { return m.id === e.id; })) return;
  byId.set(e.id, e);
  MODEL_DEFS.push({
    id: e.id, color: e.color || '#4a4d52', obj: true, schema: e.geo ? schemaOfGeo(e) : schemaOf(e),
    svg: !e.thumb ? PLACEHOLDER : (e.thn ? tintSvg(e.thumb, e.color || '#4a4d52', e.id) : '<svg viewBox="0 0 120 120" fill="none"><image href="' + e.thumb + '" x="0" y="0" width="120" height="120"/></svg>'),
    svgFn: (e.thumb && e.thn) ? function (c) { return tintSvg(e.thumb, c, e.id + '-c'); } : null
  });
  Object.keys(I18N).forEach(function (lang) {
    if (!I18N[lang].models) I18N[lang].models = {};
    I18N[lang].models[e.id] = { name: pick(e.name, lang) || e.src || e.id, tag: pick(e.tag, lang), desc: pick(e.desc, lang), params: e.geo ? paramsOfGeo(e, lang) : paramsOf(e, lang) };
  });
});
// ленивая подготовка модели при первом открытии
function ensure(id) {
  let S = state.get(id);
  if (S) return S;
  const e = byId.get(id);
  if (!e) return null;
  const ub = b64dec(e.pos), ib = b64dec(e.idx);
  const U = new Float32Array(ub.buffer, 0, ub.byteLength / 4);
  const I = e.ib === 4 ? new Uint32Array(ib.buffer, 0, ib.byteLength / 4) : new Uint16Array(ib.buffer, 0, ib.byteLength / 2);
  const pos = expand(U, I), n = I.length / 3;
  if (e.geo) {
    const G = geoDetect(U, I), st = JSON.parse(JSON.stringify(e.geo.st));
    while (st.hf.length < G.holes.length) st.hf.push(1);
    while (st.df.length < G.bosses.length) st.df.push(1);
    while (st.sf.length < G.slopes.length) st.sf.push(1);
    const snap = {}, keys = [];
    schemaOfGeo(e).forEach(function (s) { snap[s.key] = s.def; keys.push(s.key); });
    const S2 = { e: e, geo: true, U: U, I: I, pos: pos, n: n, G: G, g: e.geo, st: st, NB: e.s ? buildNB(pos, n) : null,
                 out: new Float32Array(n * 9), W: new Float32Array(U.length), snap: snap, keys: keys, vis: new Set(keys), zu: !!e.z };
    // значения применяются в постоянном порядке, как бы ни были расставлены карточки
    S2.akeys = geoParams(Object.assign({}, e.geo, { st: Object.assign({}, st, { ord: null }) })).map(function (p) { return p.key; }).filter(function (k) { return S2.vis.has(k); });
    state.set(id, S2);
    return S2;
  }
  const AX = detect(pos, n, { split: !!e.split }), off = offSet(e), pl = paramList(e.axes);
  AX.forEach(function (A, i) {
    const m = e.axes[i];
    if (!m || m.n !== A.vals.length) { console.warn('OBJ model axis mismatch', id, i); return; }
    A.vals = m.def.slice(); A.rng = m.rng.map(function (r) { return r.slice(); }); A.trng = m.trng.slice();
    pl.forEach(function (p) {
      if (p.ai !== i || p.kind === 'm') return;
      const l = limitsOf(e, p);
      if (p.kind === 't') A.trng = [l.mn, l.mx]; else A.rng[p.i] = [l.mn, l.mx];
    });
    if (!A.sym) {
      A.free = A.vals.map(function (_, j) { return !off.has('a' + i + 's' + j); });
      A.seg = A.vals.length > 1 && A.free.some(Boolean);
    }
  });
  const NB = e.s ? buildNB(pos, n) : null;
  const snap = {}, vis = new Set();
  schemaOf(e).forEach(function (s) { snap[s.key] = s.def; vis.add(s.key); });
  const walls = [];
  paramList(e.axes).forEach(function (p) {
    if (!isWall(p) || off.has(p.key)) return;
    const l = limitsOf(e, p), ax = e.axes[p.ai];
    walls.push({ key: p.key, orig: (ax.orig && ax.orig[p.i]) || ax.def[p.i], min: l.mn, max: l.mx });
  });
  const lk = (e.ui && e.ui.link) || { show: true, on: false };
  S = { e: e, pos: pos, n: n, AX: AX, NB: NB, out: new Float32Array(n * 9), snap: snap, vis: vis, zu: !!e.z,
        walls: walls, linkShow: lk.show !== false && walls.length > 1, link: !!lk.on };
  state.set(id, S);
  return S;
}
function syncKeys(id, p, keys) {
  if (!keys.length || typeof activeModelId === 'undefined' || activeModelId !== id) return;
  const def = MODEL_DEFS.find(function (x) { return x.id === id; });
  if (!def) return;
  keys.forEach(function (k) {
    const item = def.schema.find(function (s) { return s.key === k; });
    if (!item) return;
    const disp = mmToDisplay(p[k], item);
    const rg = rangeOf(k);
    const nm = document.getElementById('num-' + k);
    if (rg) rg.value = String(disp);
    if (nm && document.activeElement !== nm) nm.value = formatManualInputNumber(disp, item);
  });
}
function buildOld(S, id, p) {
  const AX = S.AX, changed = [], vis = S.vis, forced = [];
  const hasM = vis.has('wall_all') && S.walls.length > 1;
  if (S.walls.length > 1) {
    const ch = S.walls.filter(function (w) { return typeof p[w.key] === 'number' && p[w.key] !== S.snap[w.key]; });
    const mCh = hasM && typeof p.wall_all === 'number' && p.wall_all !== S.snap.wall_all;
    if (mCh && ch.length === 0) {
      const r = wallScaleF(S.walls, p.wall_all / 100);
      S.walls.forEach(function (w) { p[w.key] = r.vals[w.key]; forced.push(w.key); });
      p.wall_all = r.f * 100;
    } else if (S.link && ch.length === 1 && !mCh) {
      const m = wallScale(S.walls, ch[0].key, p[ch[0].key]);
      if (m) S.walls.forEach(function (w) { p[w.key] = m[w.key]; forced.push(w.key); });
    }
  }
  AX.forEach(function (A) {
    const ai = A.a, kt = 'a' + ai + 't';
    let segCh = false;
    A.vals.forEach(function (_, i) {
      const k = 'a' + ai + 's' + i;
      if (!vis.has(k)) return;
      if (typeof p[k] === 'number' && p[k] !== S.snap[k]) { setSeg(A, i, p[k]); segCh = true; }
    });
    if (!segCh && vis.has(kt) && typeof p[kt] === 'number' && p[kt] !== S.snap[kt]) setTotal(A, p[kt]);
    A.vals.forEach(function (_, i) {
      const k = 'a' + ai + 's' + i;
      if (!vis.has(k)) return;
      if (p[k] !== A.vals[i]) { p[k] = A.vals[i]; changed.push(k); }
      S.snap[k] = A.vals[i];
    });
    if (vis.has(kt)) {
      const T = total(A);
      if (p[kt] !== T) { p[kt] = T; changed.push(kt); }
      S.snap[kt] = T;
    }
  });
  if (hasM) {
    const pct = wallPct(S.walls, function (k) { return p[k]; });
    if (Math.abs(pct - p.wall_all) > 0.05) { p.wall_all = pct; forced.push('wall_all'); }
    S.snap.wall_all = p.wall_all;
  }
  syncKeys(id, p, changed.concat(forced));
  deform(S.pos, S.out, AX);
}
function buildGeo(S, id, p) {
  const changed = [];
  (S.akeys || S.keys).forEach(function (k) { if (typeof p[k] === 'number' && Math.abs(p[k] - S.snap[k]) > 1e-9) geoSet(S.g, S.st, k, p[k]); });
  const vals = geoVals(S.g, S.st);
  S.keys.forEach(function (k) {
    if (!(Math.abs((p[k] === undefined ? NaN : p[k]) - vals[k]) <= 1e-9)) { p[k] = vals[k]; changed.push(k); }
    S.snap[k] = p[k];
  });
  syncKeys(id, p, changed);
  geoApply(S.U, S.G, S.st, S.W);
  const out = S.out, W = S.W, I = S.I;
  for (let t = 0; t < S.n * 3; t++) { const q = I[t] * 3; out[t * 3] = W[q]; out[t * 3 + 1] = W[q + 1]; out[t * 3 + 2] = W[q + 2]; }
}

// ---- история изменений: «Сброс» одним нажатием и «Шаг назад» ----
let lastId = null;
const HIST = new Map();
function histOf(id) { let h = HIST.get(id); if (!h) { h = { stack: [], cur: null, t: 0, k: '', gt: 0, gp: 0, busy: 0, p: null }; HIST.set(id, h); } return h; }
function snapOf(S) { return { v: Object.assign({}, S.snap), st: S.geo ? JSON.parse(JSON.stringify(S.st)) : null }; }
function diffKey(a, b) {
  for (const k in a) { if (!(Math.abs(a[k] - b[k]) <= 1e-9)) return k; }
  for (const k in b) { if (!(k in a)) return k; }
  return '';
}
function histPush(H, s) { H.stack.push(s); if (H.stack.length > 100) H.stack.shift(); }
function histNotify() { try { window.dispatchEvent(new Event('objrt-hist')); } catch (e) {} }
// запись шага: серия движений одного ползунка (до 0,7 с) — один шаг; сброс кнопкой — тоже один шаг
function histRec(S, H) {
  const nw = snapOf(S);
  if (!H.cur) { H.cur = nw; return; }
  const key = diffKey(H.cur.v, nw.v);
  if (!key && JSON.stringify(H.cur.st) === JSON.stringify(nw.st)) return;
  const now = Date.now();
  if (now < H.gt) { if (!H.gp) { histPush(H, H.cur); H.gp = 1; } }
  else if (!(now - H.t < 700 && H.k === key)) histPush(H, H.cur);
  H.cur = nw; H.t = now; H.k = key || '*';
  histNotify();
}
function activeId() {
  try { if (typeof activeModelId !== 'undefined' && activeModelId) return activeModelId; } catch (e) {}
  return lastId;
}
// точное восстановление состояния: значения всех ползунков и внутреннее состояние модели
function histRestore(id, target) {
  const S = state.get(id), H = histOf(id);
  if (!S || !H.p) return false;
  const p = H.p;
  H.busy = 1;
  try {
    Object.keys(target.v).forEach(function (k) { p[k] = target.v[k]; });
    if (S.geo && target.st) { S.st = JSON.parse(JSON.stringify(target.st)); S.snap = Object.assign({}, target.v); }
    if (typeof buildModelGeometry === 'function') buildModelGeometry(id, p); else build(id, p);
    syncKeys(id, p, Object.keys(target.v));
    paintKeep(id);
  } finally { H.busy = 0; }
  H.cur = snapOf(S); H.t = 0; H.k = '';
  return true;
}
function histMark(id) { const H = histOf(id); H.gt = Date.now() + 600; H.gp = 0; }
function histReset(id) {
  const S = state.get(id), H = histOf(id);
  if (!S || !S.init || !H.p) return false;
  const cur = snapOf(S);
  if (!diffKey(cur.v, S.init.v) && JSON.stringify(cur.st) === JSON.stringify(S.init.st)) return true;
  if (!(Date.now() < H.gt + 400 && H.gp)) histPush(H, H.cur || cur);
  H.gp = 1;
  const ok = histRestore(id, S.init);
  histNotify();
  return ok;
}
function histUndo() {
  const id = activeId(), H = id && HIST.get(id);
  if (!H || !H.stack.length) return false;
  const t = H.stack.pop(), ok = histRestore(id, t);
  histNotify();
  return ok;
}
function build(id, p) {
  const S = ensure(id);
  if (!S) return;
  const H = histOf(id); H.p = p; lastId = id;
  if (!S.init) S.init = snapOf(S);
  if (S.geo) buildGeo(S, id, p); else buildOld(S, id, p);
  if (!H.busy) histRec(S, H);
  const n = S.n, out = S.out, zu = S.zu;
  const far = new Float32Array(n), fn = faceNormals(out, n, far), nr = new Float32Array(n * 9), w = new Float32Array(n * 9);
  for (let i = 0; i < n * 3; i++) {
    let x = 0, y = 0, z = 0;
    if (S.NB) { for (let q = S.NB.off[i]; q < S.NB.off[i + 1]; q++) { const fi = S.NB.list[q], j = fi * 3, aw = far[fi] || 1e-9; x += fn[j] * aw; y += fn[j + 1] * aw; z += fn[j + 2] * aw; } }
    else { const j = ((i / 3) | 0) * 3; x = fn[j]; y = fn[j + 1]; z = fn[j + 2]; }
    const l = Math.hypot(x, y, z) || 1;
    if (zu) { nr[i * 3] = x / l; nr[i * 3 + 1] = z / l; nr[i * 3 + 2] = -y / l; } else { nr[i * 3] = x / l; nr[i * 3 + 1] = y / l; nr[i * 3 + 2] = z / l; }
  }
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (let v = 0; v < n * 3; v++) {
    const x = out[v * 3], y = out[v * 3 + 1], z = out[v * 3 + 2];
    const q = zu ? [x, z, -y] : [x, y, z];
    for (let k = 0; k < 3; k++) { w[v * 3 + k] = q[k]; if (q[k] < mn[k]) mn[k] = q[k]; if (q[k] > mx[k]) mx[k] = q[k]; }
  }
  if (S.geo) dmViewFix(S.G, S.st, zu, mn, mx);
  const cx = (mn[0] + mx[0]) / 2, cz = (mn[2] + mx[2]) / 2;
  for (let v = 0; v < n * 3; v++) { w[v * 3] -= cx; w[v * 3 + 1] -= mn[1]; w[v * 3 + 2] -= cz; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(w, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nr, 3));
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, currentMaterial);
  mesh.castShadow = false; mesh.receiveShadow = false;
  modelGroup.add(mesh);
  if (n <= 80000) {
    const line = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), edgeMat);
    line.visible = showEdges;
    edgesGroup.add(line);
  }
  S.xf = { zu: zu, cx: cx, y0: mn[1], cz: cz };
  if (S.geo && dimUi() === 'model') dimsBuild(id, S, p); else dimsClear();
}
// динамические ближняя/дальняя плоскости: стенки не пропадают при отдалении и приближении камеры
function clip(cam, ctl) {
  dimsPlace(cam);
  const d = cam.position.distanceTo(ctl.target);
  const near = Math.max(d * 0.02, 0.05), far = d * 20 + 1000;
  if (Math.abs(cam.near - near) > near * 0.02 || Math.abs(cam.far - far) > far * 0.02) { cam.near = near; cam.far = far; cam.updateProjectionMatrix(); }
}
// галочка «все стенки пропорционально» над первым ползунком стенки
const LINKTXT = { he: 'כל הקירות בפרופורציה', en: 'All walls proportionally', ru: 'Все стенки пропорционально' };
// замки на размеры (ставятся в конвертере). Что видит посетитель, задаётся в редакторе сайта:
// hide — не видно (замки действуют), show — видно, снять нельзя, edit — можно снимать и ставить
const KEEPTXT = {
  he: { show: 'נעול: מחוונים אחרים לא משנים מידה זו', edit: 'לשמור על המידה בעת שינוי מידות אחרות' },
  en: { show: 'Locked: other sliders do not change this size', edit: 'Keep this size when others change' },
  ru: { show: 'Не меняется от других размеров', edit: 'Не менять от других размеров' }
};
function keepMode() {
  try {
    const c = JSON.parse(document.getElementById('site-config').textContent || '{}');
    const m = c.x && c.x.keep && c.x.keep.mode;
    return m === 'show' || m === 'edit' ? m : 'hide';
  } catch (e) { return 'hide'; }
}
function paintKeep(id) {
  const S = state.get(id);
  if (!S || !S.geo || typeof paramsContainer === 'undefined' || !paramsContainer.querySelectorAll) return;
  if (typeof activeModelId !== 'undefined' && activeModelId !== id) return;
  const lang = typeof currentLang !== 'undefined' && KEEPTXT[currentLang] ? currentLang : 'en';
  paramsContainer.querySelectorAll('.obj-keep').forEach(function (n) {
    const pin = n.getAttribute('data-k') === 'pin', i = n.getAttribute('data-i'), t = (pin ? PINTXT : KEEPTXT)[lang];
    const on = pin ? !!(S.st.cp && S.st.cp[i] !== undefined) : !!(S.st.lk && S.st.lk[i]), edit = n.getAttribute('role') === 'checkbox';
    if (edit) n.setAttribute('aria-checked', on ? 'true' : 'false');
    n.firstChild.textContent = on ? '✓' : '';
    n.lastChild.textContent = (pin ? '🎯 ' : '🔒 ') + (edit ? t.edit : t.show);
  });
}
function toggleKeep(id, i, kind) {
  const S = state.get(id), H = histOf(id);
  if (!S || !H.p) return;
  if (kind === 'pin') dmPin(S.st, i, !(S.st.cp && S.st.cp[i] !== undefined));
  else dmLock(S.st, i, !(S.st.lk && S.st.lk[i]));
  const vals = geoVals(S.g, S.st), changed = [];
  S.keys.forEach(function (k) {
    if (Math.abs(H.p[k] - vals[k]) > 1e-9) { H.p[k] = vals[k]; changed.push(k); }
    S.snap[k] = H.p[k];
  });
  syncKeys(id, H.p, changed);
  histRec(S, H);
  paintKeep(id);
}
function decorateKeep(id, S) {
  const mode = keepMode();
  if (mode === 'hide') return;
  const st0 = S.e.geo.st || {};
  Object.keys(st0.lk || {}).map(function (k) { return [k, '']; }).concat(Object.keys(st0.cp || {}).map(function (k) { return [k, 'pin']; })).forEach(function (pair) {
    const k = pair[0], kind = pair[1];
    const rg = rangeOf('q' + k);
    const item = rg && rg.closest('.param-item');
    if (!item || item.querySelector('.obj-keep[data-k="' + kind + '"]')) return;
    // это не input: общая блокировка ползунков на сайте не должна выключать замок
    const row = document.createElement('span');
    row.className = 'obj-keep'; row.setAttribute('data-i', k); row.setAttribute('data-k', kind);
    row.style.cssText = 'display:flex;align-items:center;gap:6px;margin-top:6px;font-size:12px;font-weight:600;line-height:1.3;user-select:none';
    const box = document.createElement('span');
    box.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;width:17px;height:17px;flex:none;box-sizing:border-box;border:2px solid currentColor;border-radius:4px;font-size:12px;line-height:1';
    row.appendChild(box); row.appendChild(document.createElement('span'));
    if (mode === 'edit') {
      row.setAttribute('role', 'checkbox'); row.tabIndex = 0; row.style.cursor = 'pointer';
      const flip = function (e) { e.preventDefault(); e.stopPropagation(); toggleKeep(id, +k, kind); };
      row.addEventListener('click', flip);
      row.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') flip(e); });
    } else { box.style.opacity = '.6'; }
    item.appendChild(row);
  });
  paintKeep(id);
}
const PINTXT = {
  he: { show: 'מרכז המידה נשאר במקומו', edit: 'להשאיר את מרכז המידה במקומו' },
  en: { show: 'The center of this size stays in place', edit: 'Keep the center in place' },
  ru: { show: 'Центр размера остаётся на месте', edit: 'Держать центр на месте' }
};
const INTXT = { he: 'חלק מ־«{n}»', en: 'Part of “{n}”', ru: 'Входит в «{n}»' };
function decorateComp(id, S) {
  const lang = typeof currentLang !== 'undefined' && INTXT[currentLang] ? currentLang : 'en';
  const m = typeof I18N !== 'undefined' && I18N[lang] && I18N[lang].models && I18N[lang].models[id];
  const names = (m && m.params) || {};
  const find = function (k) {
    const rg = rangeOf(k);
    return rg && rg.closest('.param-item');
  };
  (S.st.cm || []).forEach(function (c, ci) {
    // пометка нужна, только если сам составной ползунок виден на сайте
    if (!find('c' + ci)) return;
    const text = '⛓ ' + INTXT[lang].replace('{n}', names['c' + ci] || c.lab[lang]);
    c.m.forEach(function (j) {
      const item = find('q' + j);
      if (!item || item.querySelector('.obj-in[data-c="' + ci + '"]')) return;
      const row = document.createElement('span');
      row.className = 'obj-in'; row.setAttribute('data-c', ci); row.textContent = text;
      row.style.cssText = 'display:block;margin-top:6px;font-size:12px;line-height:1.3;opacity:.75';
      item.appendChild(row);
    });
  });
}
function decorate(id) {
  const S = ensure(id);
  if (!S) return;
  precMount(); panelTidy();
  if (DCARD.card && !S.geo) { DCARD.body.innerHTML = ''; DCARD.card.style.display = 'none'; }
  if (S.geo) { decorateComp(id, S); decorateKeep(id, S); if (dimUi() === 'model') dimsPanel(id, S); return; }
  if (!S.linkShow || !S.walls.length) return;
  const rg = rangeOf(S.walls[0].key);
  const item = rg && rg.closest('.param-item');
  if (!item) return;
  const row = document.createElement('label');
  row.className = 'param-item';
  row.style.cssText = 'display:flex;align-items:center;gap:8px;cursor:pointer;font-size:12.5px;font-weight:700';
  const cb = document.createElement('input');
  cb.type = 'checkbox'; cb.checked = S.link;
  cb.addEventListener('change', function () { S.link = cb.checked; });
  const sp = document.createElement('span');
  sp.textContent = LINKTXT[currentLang] || LINKTXT.en;
  row.appendChild(cb); row.appendChild(sp);
  item.parentNode.insertBefore(row, item);
}

// ===== интерфейс размеров на сайте: «Классический» (панель ползунков) или «Размеры на модели» =====
function siteX() { try { const c = JSON.parse(document.getElementById('site-config').textContent || '{}'); return c.x || {}; } catch (e) { return {}; } }
function dimUi() { return siteX().dimui === 'model' ? 'model' : 'classic'; }
const DIMS = { id: null, grp: null, ov: null, lab: {}, pop: null, popKey: null, off: {}, lim: 1e9, cam: null, hl: null, mesh: {}, popOff: {} };
const DIMTXT = { he: 'לחצו על מידה בדגם כדי לשנות אותה', en: 'Click a dimension on the model to change it', ru: 'Нажмите на размер на модели, чтобы изменить его' };
const DEFN = [[0, -1, 0], [-1, 0, 0], [-0.7071, -0.7071, 0]];
const hostFn = function (name) { try { return eval('typeof ' + name) === 'function' ? eval(name) : null; } catch (e) { return null; } };
function itemOf(id, k) { const d = MODEL_DEFS.find(function (x) { return x.id === id; }); return d && d.schema.find(function (s) { return s.key === k; }); }
function fmtDim(id, k, v) {
  const it = itemOf(id, k) || { unit: 'mm' };
  const f = hostFn('formatDisplayNumber'), u = hostFn('getUnitLabel');
  return (f ? f(v, it) : String(Math.round(v * 100) / 100)) + (u ? ' ' + u(it, typeof currentLang !== 'undefined' ? currentLang : undefined) : '');
}
// размеры, которые рисуются на модели: видимые линейные и диаметры из конвертера
function dimKeys(S) { return S.keys.filter(function (k) { const s = /^q\d+$/.test(k) && S.st.dm[+k.slice(1)]; return s && (s.t === 'L' || s.t === 'D'); }); }
function dimSize(S) {
  if (!S.dsz) { const U = S.U; let m = 0; for (let k = 0; k < 3; k++) { let a = 1e30, b = -1e30; for (let i = k; i < U.length; i += 3) { if (U[i] < a) a = U[i]; if (U[i] > b) b = U[i]; } m = Math.max(m, b - a); } S.dsz = m > 0 && isFinite(m) ? m : 1; }
  return S.dsz;
}
function dimNear(S, P, ax) {
  const U = S.U, n = U.length / 3;
  dimSize(S);
  const tl = S.dsz * 1e-4 + 1e-4;
  let b = 0, bd = 1e30, bp = -1, bpd = 1e30;
  for (let i = 0; i < n; i++) {
    const dx = U[i * 3] - P[0], dy = U[i * 3 + 1] - P[1], dz = U[i * 3 + 2] - P[2], d = dx * dx + dy * dy + dz * dz;
    if (d < bd) { bd = d; b = i; }
    if (ax >= 0 && Math.abs(U[i * 3 + ax] - P[ax]) <= tl && d < bpd) { bpd = d; bp = i; }
  }
  return [b, bp];
}
function dimsClear() {
  if (DIMS.grp) { while (DIMS.grp.children.length) { const c = DIMS.grp.children.pop(); if (c.geometry) c.geometry.dispose(); } }
  Object.keys(DIMS.lab).forEach(function (k) { const L = DIMS.lab[k]; L.el.remove(); if (L.ln) { L.ln.remove(); L.halo.remove(); } });
  DIMS.lab = {}; DIMS.id = null; DIMS.hl = null; DIMS.mesh = {}; popClose();
}
function dimsBuild(id, S, p) {
  if (typeof scene === 'undefined') return;
  if (!DIMS.grp) { DIMS.grp = new THREE.Group(); scene.add(DIMS.grp); }
  if (!DIMS.ov) {
    const host = (typeof viewportPane !== 'undefined' && viewportPane) || document.querySelector('.viewport-pane') || document.body;
    DIMS.ov = document.createElement('div'); DIMS.ov.id = 'objrt-dims';
    DIMS.ov.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:5';
    host.appendChild(DIMS.ov);
    DIMS.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    DIMS.svg.setAttribute('class', 'objrt-lines');
    DIMS.svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible';
    DIMS.ov.appendChild(DIMS.svg);
    // телефон: касание модели или пустого места окна 3D закрывает окошко размера. Слушаем на самом верхнем уровне
    // (window, перехват), чтобы управление камерой или другие скрипты сайта не мешали; касание — и pointer, и touch
    let tap = null;
    const inView = function (t) { return t && t.closest && host.contains(t) && !t.closest('.objrt-pop,.objrt-dl'); };
    const narrow = function () { return window.matchMedia && window.matchMedia('(max-width: 900px)').matches; };
    const down = function (x, y, kind, t) { tap = DIMS.popKey && inView(t) ? { x: x, y: y, t: kind } : null; };
    const up = function (x, y) { if (tap && Math.hypot(x - tap.x, y - tap.y) < (tap.t === 'touch' ? 12 : 6)) popClose(); tap = null; };
    window.addEventListener('pointerdown', function (e) { down(e.clientX, e.clientY, e.pointerType, e.target); }, true);
    window.addEventListener('pointerup', function (e) { up(e.clientX, e.clientY); }, true);
    window.addEventListener('touchstart', function (e) { const p = e.touches[0]; if (p && !tap) down(p.clientX, p.clientY, 'touch', e.target); }, { capture: true, passive: true });
    window.addEventListener('touchend', function (e) { const p = e.changedTouches[0]; if (p && tap) up(p.clientX, p.clientY); }, { capture: true, passive: true });
  }
  if (DIMS.id !== id) { dimsClear(); DIMS.off = {}; }
  DIMS.id = id;
  DIMS.lim = dimSize(S) * 1.5;
  while (DIMS.grp.children.length) { const c = DIMS.grp.children.pop(); if (c.geometry) c.geometry.dispose(); }
  DIMS.mesh = {};
  const keys = dimKeys(S), X = S.xf, U = S.U, W = S.W;
  if (!S.dnear) S.dnear = {};
  const toD = function (q) { const r = X.zu ? [q[0], q[2], -q[1]] : q; return new THREE.Vector3(r[0] - X.cx, r[1] - X.y0, r[2] - X.cz); };
  const toV = function (q) { const r = X.zu ? [q[0], q[2], -q[1]] : q; return new THREE.Vector3(r[0], r[1], r[2]); };
  Object.keys(DIMS.lab).forEach(function (k) { if (keys.indexOf(k) < 0) { const L = DIMS.lab[k]; L.el.remove(); if (L.ln) { L.ln.remove(); L.halo.remove(); } delete DIMS.lab[k]; } });
  // концы размеров двигаются так же, как модель: каждая точка — по тем же правилам, что и вершины
  const tl = dimSize(S) * 1e-4 + 1e-4, req = [], idx = {};
  // принадлежность точки (карман, цилиндр) — от ближайшей вершины на той же плоскости поперёк размера (у края кармана — от стенки)
  const nearOf = function (P, dv) {
    let nr = -1, bd = 1e30;
    if (dv) for (let i = 0, n = U.length / 3; i < n; i++) {
      const dx = U[i * 3] - P[0], dy = U[i * 3 + 1] - P[1], dz = U[i * 3 + 2] - P[2];
      if (Math.abs(dx * dv[0] + dy * dv[1] + dz * dv[2]) > tl) continue;
      const d = dx * dx + dy * dy + dz * dz; if (d < bd) { bd = d; nr = i; }
    }
    if (nr < 0) nr = dimNear(S, P, -1)[0];
    const d = Math.hypot(U[nr * 3] - P[0], U[nr * 3 + 1] - P[1], U[nr * 3 + 2] - P[2]);
    return { p: P, i: nr, on: d <= tl };
  };
  keys.forEach(function (k) {
    const s = S.st.dm[+k.slice(1)];
    if (!S.dnear[k]) {
      if (s.t === 'L') S.dnear[k] = [nearOf(s.a.slice(), s.d), nearOf(s.a.map(function (x, c) { return x + s.d[c] * s.L0; }), s.d)];
      else { const P = [0, 0, 0]; P[s.ax] = s.e[s.ax]; P[s.u] = s.cu; P[s.v] = s.cv; S.dnear[k] = [nearOf(P)]; }
    }
    idx[k] = req.length; S.dnear[k].forEach(function (x) { req.push(x); });
  });
  let moved = null;
  try { moved = typeof dmApplyPts === 'function' ? dmApplyPts(S.U, S.G, S.st, req) : null; } catch (e) { moved = null; }
  keys.forEach(function (k) {
    const j = +k.slice(1), s = S.st.dm[j], v = p[k], lin = s.t === 'L';
    let P, dir, ax;
    if (lin) { P = s.a; dir = s.d; ax = s.d.findIndex(function (x) { return Math.abs(x) > 0.9995; }); }
    else { P = [0, 0, 0]; P[s.ax] = s.e[s.ax]; P[s.u] = s.cu; P[s.v] = s.cv; dir = [0, 0, 0]; dir[s.u] = s.e[s.u] - s.cu; dir[s.v] = s.e[s.v] - s.cv; const l = Math.hypot(dir[0], dir[1], dir[2]) || 1; dir = dir.map(function (x) { return x / l; }); ax = -1; }
    if (!S.dnear0) S.dnear0 = {};
    const nr = S.dnear0[k] || (S.dnear0[k] = dimNear(S, P, ax)), sh = function (i, c) { return W[i * 3 + c] - U[i * 3 + c]; };
    const P0 = [0, 1, 2].map(function (c) { return P[c] + (c === ax && nr[1] >= 0 ? sh(nr[1], c) : sh(nr[0], c)); });
    let a, b;
    if (moved) {
      const m0 = moved[idx[k]];
      if (lin) { a = m0; b = moved[idx[k] + 1]; }
      else { a = m0.map(function (x, c) { return x - dir[c] * v / 2; }); b = m0.map(function (x, c) { return x + dir[c] * v / 2; }); }
    } else { a = lin ? P0 : P0.map(function (x, c) { return x - dir[c] * v / 2; }); b = a.map(function (x, c) { return x + dir[c] * v; }); }
    const A = toD(a), B = toD(b);
    const n = lin ? toV(s.nv || DEFN[ax >= 0 ? ax : 0]).normalize() : new THREE.Vector3();
    // отступ: свой у посетителя (потянул подпись) или из конвертера; не дальше предела от модели
    const of0 = lin ? (DIMS.off[k] !== undefined ? DIMS.off[k] : isFinite(s.of) ? s.of : S.dsz * 0.08) : 0;
    const of = Math.max(-DIMS.lim, Math.min(DIMS.lim, of0)), t = typeof s.lt === 'number' ? s.lt : 0.5;
    const Ao = A.clone().addScaledVector(n, of), Bo = B.clone().addScaledVector(n, of), at = function (x) { return Ao.clone().lerp(Bo, x); };
    const seg = [at(Math.min(0, t)), at(Math.max(1, t))];
    if (lin && of) { const o = n.clone().multiplyScalar(Math.sign(of) * Math.min(Math.abs(of) * 0.25, S.dsz * 0.02)); seg.push(A, Ao.clone().add(o), B, Bo.clone().add(o)); }
    const u = Bo.clone().sub(Ao), L = u.length();
    if (L > 1e-6) {
      u.divideScalar(L);
      let sd = n.lengthSq() > 0 ? n.clone() : new THREE.Vector3(0, 1, 0);
      if (Math.abs(sd.dot(u)) > 0.9) sd = new THREE.Vector3(1, 0, 0);
      const z = Math.min(L * 0.25, Math.max(S.dsz * 0.025, 0.4));
      [[Ao, 1], [Bo, -1]].forEach(function (pr) { [1, -1].forEach(function (w) { seg.push(pr[0].clone(), pr[0].clone().addScaledVector(u, z * pr[1]).addScaledVector(sd, z * 0.35 * w)); }); });
    }
    const col = s.col || '#f59e0b';
    const m = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(seg), new THREE.LineBasicMaterial({ color: col, depthTest: false, transparent: true }));
    m.visible = false;   // рисуем слоем SVG (толще и ярче); геометрия остаётся для проверок
    m.renderOrder = 999; DIMS.grp.add(m); DIMS.mesh[k] = m;
    let lb = DIMS.lab[k];
    if (!lb) {
      const e = document.createElement('button');
      e.type = 'button'; e.className = 'objrt-dl'; e.setAttribute('data-key', k);
      e.style.cssText = 'position:absolute;transform:translate(-50%,-50%);pointer-events:auto;cursor:pointer;white-space:nowrap;background:rgba(15,23,42,.9);color:#f8fafc;border:1.5px solid;border-radius:7px;padding:2px 7px;font:700 12px/1.3 system-ui,sans-serif;box-shadow:0 2px 6px rgba(0,0,0,.3)';
      e.addEventListener('click', function (ev) { ev.stopPropagation(); if (e.dataset.dragged) { delete e.dataset.dragged; return; } selectDim(k, true); popOpen(k); });
      e.addEventListener('pointerdown', function (ev) { dimDragStart(k, e, ev); });
      e.style.touchAction = 'none';
      DIMS.ov.appendChild(e);
      lb = DIMS.lab[k] = { el: e };
    }
    lb.seg = seg; lb.col = col;
    if (!lb.ln) {
      const NS = 'http://www.w3.org/2000/svg';
      lb.halo = document.createElementNS(NS, 'path'); lb.halo.setAttribute('class', 'objrt-halo');
      lb.ln = document.createElementNS(NS, 'path'); lb.ln.setAttribute('class', 'objrt-ln');
      [lb.halo, lb.ln].forEach(function (x) { x.setAttribute('fill', 'none'); x.setAttribute('stroke-linecap', 'round'); DIMS.svg.appendChild(x); });
      lb.halo.setAttribute('stroke', 'rgba(15,23,42,.35)'); lb.halo.setAttribute('stroke-width', '2.6');
      lb.ln.setAttribute('stroke-width', '1.5'); lb.ln.setAttribute('data-key', k); lb.halo.setAttribute('data-key', k);
      lb.ln.style.opacity = lb.halo.style.opacity = '0.45';
    }
    lb.ln.setAttribute('stroke', col);
    lb.pos = at(t); lb.lin = lin; lb.of = of; lb.n = n; lb.Ao = Ao; lb.Bo = Bo; lb.A = A; lb.B = B;
    lb.el.style.borderColor = col;
    lb.el.textContent = (lin ? '' : 'Ø') + fmtDim(id, k, v);
    try { const nm = I18N[currentLang].models[id].params[k]; if (nm) lb.el.title = nm; } catch (e) {}
  });
  if (DIMS.popKey) { if (DIMS.lab[DIMS.popKey]) popSync(); else popClose(); }
  paintHl();
}
// выбранный размер: подсвечен на модели (остальные приглушены) и его ползунок в карточке «Все размеры»
function paintHl() {
  const h = DIMS.hl && DIMS.lab[DIMS.hl] ? DIMS.hl : null;
  Object.keys(DIMS.lab).forEach(function (k) {
    const e = DIMS.lab[k].el, on = k === h;
    e.classList.toggle('objrt-on', on);
    e.style.opacity = h && !on ? '0.55' : '1';
    e.style.zIndex = on ? '2' : '';
    e.style.boxShadow = on ? '0 0 0 3px ' + (e.style.borderColor || '#f59e0b') + ',0 4px 14px rgba(0,0,0,.35)' : '0 2px 6px rgba(0,0,0,.3)';
    e.style.transform = 'translate(-50%,-50%)' + (on ? ' scale(1.12)' : '');
    const m = DIMS.mesh[k];
    if (m && m.material) { m.material.opacity = h && !on ? 0.3 : 1; m.material.needsUpdate = true; }
    const L = DIMS.lab[k];
    // линии всегда тусклые; выбранный размер — загорается
    if (L.ln) { const op = on ? '1' : '0.45'; L.ln.style.opacity = op; L.halo.style.opacity = on ? '0.8' : '0.35'; L.ln.setAttribute('stroke-width', on ? '2.4' : '1.5'); L.halo.setAttribute('stroke-width', on ? '3.6' : '2.6'); }
  });
  document.querySelectorAll('.objrt-dimcard .param-item').forEach(function (it) {
    const r = it.querySelector('input[type="range"][data-key]');
    it.classList.toggle('objrt-hl', !!(h && r && r.getAttribute('data-key') === h));
  });
}
function selectDim(k, fromModel) {
  if (!DIMS.lab[k]) return;
  DIMS.hl = k;
  if (fromModel && DCARD.card && DCARD.open && DCARD.card.style.display !== 'none') {
    const r = rangeOf(k), it = r && r.closest('.param-item');
    if (it) {
      // замок ползунка (если на сайте включена блокировка ползунков) — открыть этот
      const cb = it.querySelector('.sx-lock input');
      if (cb && !cb.checked) { cb.checked = true; cb.dispatchEvent(new Event('change', { bubbles: true })); }
      // прокрутить только панель, не страницу
      const pane = DCARD.card.parentNode, pr = pane.getBoundingClientRect(), ir = it.getBoundingClientRect();
      const top = pane.scrollTop + (ir.top - pr.top) - Math.max(0, (pr.height - ir.height) / 2);
      try { pane.scrollTo({ top: Math.max(0, top), behavior: 'smooth' }); } catch (e) { pane.scrollTop = Math.max(0, top); }
    }
  }
  paintHl();
}
// выбор ползунка в карточке или панели (касание, фокус, движение, галочка) — подсветка его размера на модели
try {
  ['pointerdown', 'focusin', 'input', 'change'].forEach(function (ev) {
    document.addEventListener(ev, function (e) {
      const t = e.target;
      if (!t || !t.closest || !DIMS.id || t.closest('.objrt-pop')) return;
      const it = t.closest('.param-item');
      const r = it && it.querySelector('input[type="range"][data-key]');
      const k = r && r.getAttribute('data-key');
      if (k && DIMS.lab[k] && k !== DIMS.hl) { DIMS.hl = k; paintHl(); }
    }, true);
  });
} catch (e) {}
function dimsRefresh() { const S = DIMS.id && ensure(DIMS.id); if (S && S.xf && typeof modelParamsMap !== 'undefined') dimsBuild(DIMS.id, S, modelParamsMap[DIMS.id]); }
function scrOf(v) { const q = v.clone().project(DIMS.cam); return [(q.x * 0.5 + 0.5) * DIMS.ov.clientWidth, (-q.y * 0.5 + 0.5) * DIMS.ov.clientHeight]; }
// посетитель тянет подпись поперёк размерной линии — линия отходит от модели или придвигается (до предела)
function dimDragStart(k, el, ev) {
  if (ev.button !== undefined && ev.button !== 0) return;
  const L = DIMS.lab[k];
  if (!L || !L.lin || !DIMS.cam) return;
  ev.stopPropagation();
  const sx = ev.clientX, sy = ev.clientY, o0 = L.of, p0 = scrOf(L.pos), p1 = scrOf(L.pos.clone().addScaledVector(L.n, 1));
  const ox = p1[0] - p0[0], oy = p1[1] - p0[1], oL = Math.hypot(ox, oy);
  const ppu = Math.max(1e-3, Math.max.apply(null, [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(function (v) { const q = scrOf(L.pos.clone().add(new THREE.Vector3(v[0], v[1], v[2]))); return Math.hypot(q[0] - p0[0], q[1] - p0[1]); })));
  const weak = oL < ppu * 0.3, dx = oL > 1e-9 ? ox / oL : 0, dy = oL > 1e-9 ? oy / oL : -1;
  let moved = false;
  try { el.setPointerCapture(ev.pointerId); } catch (e) {}
  const mv = function (e) {
    const mx = e.clientX - sx, my = e.clientY - sy;
    if (!moved && Math.hypot(mx, my) < 5) return;
    if (!moved) { moved = true; popClose(); }
    const d = weak ? (mx * dx + my * dy) / ppu : (mx * ox + my * oy) / (oL * oL);
    DIMS.off[k] = Math.max(-DIMS.lim, Math.min(DIMS.lim, Math.round((o0 + d) * 10) / 10));
    dimsRefresh();
    if (DIMS.cam) dimsPlace(DIMS.cam);
  };
  const up = function () {
    el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
    if (moved) { el.dataset.dragged = '1'; setTimeout(function () { delete el.dataset.dragged; }, 0); }
  };
  el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
}
function dimsPlace(cam) {
  if (!DIMS.ov || !DIMS.id) return;
  DIMS.cam = cam;
  const w = DIMS.ov.clientWidth, h = DIMS.ov.clientHeight;
  for (const k in DIMS.lab) {
    const L = DIMS.lab[k];
    if (L.ln && L.seg) {
      let d = '';
      for (let i = 0; i + 1 < L.seg.length; i += 2) {
        const a = L.seg[i].clone().project(cam), b = L.seg[i + 1].clone().project(cam);
        if (a.z > 1 || b.z > 1) continue;
        d += 'M' + ((a.x * 0.5 + 0.5) * w).toFixed(1) + ' ' + ((-a.y * 0.5 + 0.5) * h).toFixed(1) + 'L' + ((b.x * 0.5 + 0.5) * w).toFixed(1) + ' ' + ((-b.y * 0.5 + 0.5) * h).toFixed(1);
      }
      L.ln.setAttribute('d', d); L.halo.setAttribute('d', d);
    }
    if (!L.pos) continue;
    const q = L.pos.clone().project(cam);
    if (q.z > 1) { L.el.style.display = 'none'; continue; }
    L.el.style.display = 'block';
    L.el.style.left = ((q.x * 0.5 + 0.5) * w) + 'px';
    L.el.style.top = ((-q.y * 0.5 + 0.5) * h) + 'px';
  }
  if (DIMS.pop && DIMS.popKey && DIMS.lab[DIMS.popKey]) {
    const e = DIMS.lab[DIMS.popKey].el, pw = DIMS.pop.offsetWidth || 220;
    const po = DIMS.popOff[DIMS.popKey] || { x: 0, y: 0 };
    let x = e.offsetLeft - pw / 2 + po.x, y = e.offsetTop + 18 + po.y;
    x = Math.max(6, Math.min(x, w - pw - 6)); y = Math.min(y, h - (DIMS.pop.offsetHeight || 90) - 6);
    DIMS.pop.style.left = x + 'px'; DIMS.pop.style.top = y + 'px';
  }
}
function dimCardMode() { const v = siteX().dimcard; return v === 'closed' || v === 'off' ? v : 'open'; }
const DCTXT = { he: 'כל המידות', en: 'All dimensions', ru: 'Все размеры' };
const DCARD = { body: null, card: null, open: null };
const DCSS = '#controls-pane.objrt-compact,.objrt-compact{background:transparent!important;border:0!important;box-shadow:none!important;padding:10px;gap:10px;overflow-y:auto}' +
  '.objrt-compact>.objrt-card{flex:none;display:flex;flex-direction:column;min-height:0;background:var(--bg-panel,#fff);border:1px solid var(--border,#e2e8f0);border-radius:16px;box-shadow:0 6px 20px rgba(15,23,42,.08);overflow:hidden}' +
  '.objrt-compact .panel-scroll{flex:none;overflow:visible}' +
  '.objrt-dimcard-h{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;padding:11px 14px;border:0;background:none;font:inherit;font-weight:800;font-size:14px;cursor:pointer;color:inherit;text-align:start}' +
  '.objrt-dimcard-h i{font-style:normal;transition:transform .15s}.objrt-dimcard.closed .objrt-dimcard-h i{transform:rotate(-90deg)}' +
  '.objrt-dimcard .param-item{transition:background .2s,box-shadow .2s;border-radius:10px}.objrt-dimcard .param-item.objrt-hl{background:rgba(245,158,11,.13);box-shadow:0 0 0 2px #f59e0b;padding:6px}' +
  '.objrt-dimcard-b{padding:2px 14px 12px;display:flex;flex-direction:column;gap:12px}.objrt-dimcard.closed .objrt-dimcard-b{display:none}' +
  '.objrt-pop input[type=number]::-webkit-inner-spin-button,.objrt-pop input[type=number]::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}.objrt-pop input[type=number]{-moz-appearance:textfield;appearance:textfield}';
// режим «Размеры на модели»: боковая панель — небольшая карточка сверху, под ней карточка «Все размеры»
function cardsMount() {
  const pane = document.getElementById('controls-pane') || (typeof paramsContainer !== 'undefined' && paramsContainer.closest('aside'));
  if (!pane) return;
  if (!document.getElementById('objrt-dcss')) { const st = document.createElement('style'); st.id = 'objrt-dcss'; st.textContent = DCSS; document.head.appendChild(st); }
  if (!pane.classList.contains('objrt-compact')) {
    const c1 = document.createElement('div');
    c1.className = 'objrt-card objrt-card1';
    while (pane.firstChild) c1.appendChild(pane.firstChild);
    pane.appendChild(c1);
    pane.classList.add('objrt-compact');
  }
  if (dimCardMode() === 'off' || DCARD.card) return;
  if (DCARD.open === null) DCARD.open = dimCardMode() === 'open';
  const c2 = document.createElement('div');
  c2.className = 'objrt-card objrt-dimcard' + (DCARD.open ? '' : ' closed');
  const h = document.createElement('button');
  h.type = 'button'; h.className = 'objrt-dimcard-h';
  h.innerHTML = '<span></span><i>▾</i>';
  h.addEventListener('click', function () { DCARD.open = !DCARD.open; c2.classList.toggle('closed', !DCARD.open); h.setAttribute('aria-expanded', String(DCARD.open)); });
  h.setAttribute('aria-expanded', String(DCARD.open));
  const b = document.createElement('div');
  b.className = 'objrt-dimcard-b';
  c2.appendChild(h); c2.appendChild(b); pane.appendChild(c2);
  DCARD.card = c2; DCARD.body = b;
}
function dimsPanel(id, S) {
  if (typeof paramsContainer === 'undefined') return;
  const keys = dimKeys(S);
  cardsMount();
  const lang = typeof currentLang !== 'undefined' && DCTXT[currentLang] ? currentLang : 'en';
  if (DCARD.card) { DCARD.body.innerHTML = ''; DCARD.card.querySelector('.objrt-dimcard-h span').textContent = DCTXT[lang]; DCARD.card.style.display = keys.length ? '' : 'none'; }
  // у «Масштаба» и других процентов — без значка %
  [].forEach.call(paramsContainer.querySelectorAll('.param-item'), function (it) {
    const u = it.querySelector('.param-unit');
    if (u && u.textContent.trim() === '%') {
      u.style.display = 'none';
      it.querySelectorAll('.range-safe-pad').forEach(function (x) { x.style.display = 'none'; });
      const nm = it.querySelector('.param-name');
      if (nm) nm.textContent = nm.textContent.replace(/\s*[,(]?\s*%\s*\)?\s*$/, '');
    }
  });
  keys.forEach(function (k) {
    const rg = rangeOf(k), it = rg && rg.closest('.param-item');
    if (!it) return;
    it.setAttribute('data-objrt-dim', '1');
    if (DCARD.card) { it.style.display = ''; DCARD.body.appendChild(it); }
    else it.style.display = 'none';
  });
  paintHl();
  const left = [].some.call(paramsContainer.querySelectorAll('.param-item'), function (x) { return x.style.display !== 'none'; });
  if (!left && !paramsContainer.querySelector('.objrt-hint')) {
    const h = document.createElement('div');
    h.className = 'objrt-hint';
    h.style.cssText = 'padding:10px 4px;font-size:13px;opacity:.8;line-height:1.4';
    h.textContent = DIMTXT[typeof currentLang !== 'undefined' && DIMTXT[currentLang] ? currentLang : 'en'];
    paramsContainer.appendChild(h);
  }
}
const hostR = function (k) { return typeof paramsContainer !== 'undefined' && rangeOf(k); };
const hostN = function (k) { return document.getElementById('num-' + k); };
function popClose() { if (DIMS.pop) DIMS.pop.style.display = 'none'; DIMS.popKey = null; }
function popOpen(k) {
  if (!DIMS.pop) {
    const d = document.createElement('div');
    d.className = 'objrt-pop';
    d.style.cssText = 'cursor:url(\"data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2716%27 height=%2716%27 viewBox=%270 0 16 16%27%3E%3Cpath d=%27M8 1l2.2 2.4H8.8v3.8h3.8V5.8L15 8l-2.4 2.2V8.8H8.8v3.8h1.4L8 15l-2.2-2.4h1.4V8.8H3.4v1.4L1 8l2.4-2.2v1.4h3.8V3.4H5.8z%27 fill=%27%230f172a%27 stroke=%27white%27 stroke-width=%27.8%27/%3E%3C/svg%3E\") 8 8, move;touch-action:none;position:absolute;pointer-events:auto;z-index:6;width:min(340px,calc(100vw - 24px));background:#fff;color:#0f172a;border:1.5px solid #f59e0b;border-radius:12px;padding:8px 10px;box-shadow:0 10px 26px rgba(15,23,42,.25);font:600 13px system-ui,sans-serif';
    d.innerHTML = '<div class="objrt-pop-h" style="display:flex;align-items:center;gap:6px;margin-bottom:6px"><span class="objrt-pop-n" style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"></span><button type="button" class="objrt-pop-x" aria-label="Close" style="border:0;background:none;cursor:pointer;font-size:14px;line-height:1;padding:2px 4px">✕</button></div>' +
      '<div style="display:grid;grid-template-columns:1fr auto auto;align-items:center;column-gap:8px;row-gap:3px">' +
      '<span class="objrt-prec-lbl" style="justify-self:end;font:600 11px system-ui,sans-serif;opacity:.65;white-space:nowrap"></span><div class="objrt-prec" role="group" style="justify-self:start;width:75px;display:flex;justify-content:center;gap:3px">' + ['0', '0.0', '0.00'].map(function (t, i) { return '<button type="button" data-prec="' + i + '">' + t + '</button>'; }).join('') + '</div><span></span>' +
      '<input type="range" style="min-width:0;width:100%;cursor:pointer"><span style="display:inline-flex;align-items:stretch;border:1px solid #cbd5e1;border-radius:6px;overflow:hidden"><input type="number" style="width:64px;padding:3px 5px;border:0;font:inherit;outline:none;cursor:text"><span style="display:flex;flex-direction:column;border-inline-start:1px solid #cbd5e1"><button type="button" class="objrt-pop-up" aria-label="+" style="flex:1;border:0;background:#f1f5f9;cursor:pointer;font-size:12px;line-height:1;padding:2px 10px;min-height:16px">▲</button><button type="button" class="objrt-pop-dn" aria-label="−" style="flex:1;border:0;border-top:1px solid #cbd5e1;background:#f1f5f9;cursor:pointer;font-size:12px;line-height:1;padding:2px 10px;min-height:16px">▼</button></span></span><span class="objrt-pop-u" style="font-size:12px;opacity:.7"></span></div>';
    d.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    // окошко тянется за любое место, кроме полей и кнопок; место запоминается для этого размера (относительно его подписи)
    const hd = d;
    hd.addEventListener('pointerdown', function (e) {
      if (e.target.closest('button,input,select,.objrt-prec') || (e.button !== undefined && e.button !== 0)) return;
      e.preventDefault();
      const k = DIMS.popKey, o0 = DIMS.popOff[k] || { x: 0, y: 0 }, sx = e.clientX, sy = e.clientY;
      try { hd.setPointerCapture(e.pointerId); } catch (_) {}
      const mv = function (ev) { DIMS.popOff[k] = { x: o0.x + ev.clientX - sx, y: o0.y + ev.clientY - sy }; if (DIMS.cam) dimsPlace(DIMS.cam); };
      const up = function () { hd.removeEventListener('pointermove', mv); hd.removeEventListener('pointerup', up); hd.removeEventListener('pointercancel', up); };
      hd.addEventListener('pointermove', mv); hd.addEventListener('pointerup', up); hd.addEventListener('pointercancel', up);
    });
    d.querySelector('.objrt-pop-x').addEventListener('click', function (e) { e.stopPropagation(); popClose(); });
    d.querySelectorAll('.objrt-prec [data-prec]').forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); setPrec(+b.getAttribute('data-prec')); }); });
    precStyle();
    precPaint();
    const r = d.querySelector('input[type=range]'), nb = d.querySelector('input[type=number]');
    r.addEventListener('input', function () { const R = hostR(DIMS.popKey); if (!R) return; R.value = r.value; R.dispatchEvent(new Event('input', { bubbles: true })); popSync(); });
    r.addEventListener('pointerdown', function () { DIMS.pdrag = true; });
    r.addEventListener('change', function () { DIMS.pdrag = false; popSync(); });
    window.addEventListener('pointerup', function () { if (DIMS.pdrag) { DIMS.pdrag = false; setTimeout(popSync, 0); } }, true);
    nb.addEventListener('change', function () { const N = hostN(DIMS.popKey); if (!N) return; N.value = nb.value; N.dispatchEvent(new Event('change', { bubbles: true })); popSync(); });
    nb.addEventListener('keydown', function (e) { if (e.key === 'Enter') nb.dispatchEvent(new Event('change')); });
    // ▲▼: шаг ползунка; значение уходит в поле сайта (как ручной ввод)
    const stepBy = function (dir) {
      const R = hostR(DIMS.popKey), N = hostN(DIMS.popKey);
      if (!R || !N) return;
      const st = +R.step > 0 ? +R.step : 1, dec = Math.max(0, (String(R.step).split('.')[1] || '').length);
      const v = Math.round(((parseFloat(String(N.value).replace(',', '.')) || 0) + dir * st) * Math.pow(10, dec)) / Math.pow(10, dec);
      if (v < 0) return;
      N.value = v.toFixed(dec); N.dispatchEvent(new Event('change', { bubbles: true })); popSync();
    };
    d.querySelector('.objrt-pop-up').addEventListener('click', function (e) { e.stopPropagation(); stepBy(1); });
    d.querySelector('.objrt-pop-dn').addEventListener('click', function (e) { e.stopPropagation(); stepBy(-1); });
    DIMS.ov.appendChild(d); DIMS.pop = d;
  }
  DIMS.popKey = k; DIMS.pop.style.display = 'block';
  popSync(); precPaint();
}
function popSync() {
  const k = DIMS.popKey, d = DIMS.pop, R = hostR(k), N = hostN(k);
  if (!d || !R) return;
  const r = d.querySelector('input[type=range]'), nb = d.querySelector('input[type=number]');
  // мышью — плавно: окно ±30% от значения (не меньше 30 шагов), внутри хода ползунка сайта
  if (!DIMS.pdrag) {
    const v = parseFloat(R.value) || 0, st = parseFloat(R.step) > 0 ? parseFloat(R.step) : 1, W = Math.max(Math.abs(v) * 0.15, st * 20);
    const lo = Math.max(parseFloat(R.min), Math.floor((v - W) / st) * st), hi = Math.min(parseFloat(R.max), Math.ceil((v + W) / st) * st);
    r.step = R.step; r.min = String(lo); r.max = String(hi);
  }
  r.value = R.value;
  if (N && document.activeElement !== nb) { nb.min = N.min; nb.max = N.max; nb.step = N.step; nb.value = N.value; }
  let nm = '';
  try { nm = I18N[currentLang].models[DIMS.id].params[k] || ''; } catch (e) {}
  d.querySelector('.objrt-pop-n').textContent = nm;
  const it = itemOf(DIMS.id, k), u = hostFn('getUnitLabel');
  d.querySelector('.objrt-pop-u').textContent = it && u ? u(it, typeof currentLang !== 'undefined' ? currentLang : undefined) : '';
}
try { document.addEventListener('keydown', function (e) { if (e.key === 'Escape') popClose(); }); } catch (e) {}
// мышь: ползунок сайта не прыгает к курсору и идёт мягче (доля пути мыши): в панели и карточке — 0.4, в окошке — 0.5
const MSL = { r: null };
try {
  document.addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const r = e.target;
    if (!r || r.tagName !== 'INPUT' || r.type !== 'range' || r.disabled || !r.closest('.param-item,.objrt-pop')) return;
    e.preventDefault();
    const b = r.getBoundingClientRect();
    MSL.r = r; MSL.x0 = e.clientX; MSL.v0 = parseFloat(r.value) || 0; MSL.w = b.width || 1; MSL.moved = false;
    MSL.rtl = getComputedStyle(r).direction === 'rtl'; MSL.g = r.closest('.objrt-pop') ? 0.5 : 0.4;
    try { r.setPointerCapture(e.pointerId); } catch (_) {}
    try { r.focus({ preventScroll: true }); } catch (_) {}
  }, true);
  document.addEventListener('pointermove', function (e) {
    if (!MSL.r) return;
    const r = MSL.r, mn = parseFloat(r.min) || 0, mx = parseFloat(r.max), st = parseFloat(r.step) > 0 ? parseFloat(r.step) : 1;
    const dec = Math.max(0, (String(r.step).split('.')[1] || '').length);
    let dx = e.clientX - MSL.x0;
    if (MSL.rtl) dx = -dx;
    let v = MSL.v0 + dx / MSL.w * ((isFinite(mx) ? mx : 100) - mn) * MSL.g;
    v = Math.round((v - mn) / st) * st + mn;
    v = Math.max(mn, Math.min(isFinite(mx) ? mx : v, v));
    const sv = v.toFixed(dec);
    if (parseFloat(sv) !== parseFloat(r.value)) { r.value = sv; MSL.moved = true; r.dispatchEvent(new Event('input', { bubbles: true })); }
  }, true);
  const mend = function () { if (!MSL.r) return; const r = MSL.r; MSL.r = null; if (MSL.moved) r.dispatchEvent(new Event('change', { bubbles: true })); };
  document.addEventListener('pointerup', mend, true);
  document.addEventListener('pointercancel', mend, true);
} catch (e) {}
// телефон: ползунок не прыгает к пальцу и идёт медленнее (тянем — значение меняется на долю пути пальца)
const TGAIN = 0.35, TS = { r: null };
try {
  document.addEventListener('touchstart', function (e) {
    const r = e.target;
    if (!r || r.tagName !== 'INPUT' || r.type !== 'range' || r.disabled || !r.closest('.param-item,.objrt-pop') || e.touches.length !== 1) return;
    e.preventDefault();
    const b = r.getBoundingClientRect();
    TS.r = r; TS.x0 = e.touches[0].clientX; TS.v0 = parseFloat(r.value) || 0; TS.w = b.width || 1; TS.moved = false;
    TS.rtl = getComputedStyle(r).direction === 'rtl';
  }, { passive: false, capture: true });
  document.addEventListener('touchmove', function (e) {
    if (!TS.r) return;
    e.preventDefault();
    const r = TS.r, mn = parseFloat(r.min) || 0, mx = parseFloat(r.max), st = parseFloat(r.step) > 0 ? parseFloat(r.step) : 1;
    const dec = Math.max(0, (String(r.step).split('.')[1] || '').length);
    let dx = e.touches[0].clientX - TS.x0;
    if (TS.rtl) dx = -dx;
    let v = TS.v0 + dx / TS.w * ((isFinite(mx) ? mx : 100) - mn) * TGAIN;
    v = Math.round((v - mn) / st) * st + mn;
    v = Math.max(mn, Math.min(isFinite(mx) ? mx : v, v));
    const sv = v.toFixed(dec);
    if (parseFloat(sv) !== parseFloat(r.value)) { r.value = sv; TS.moved = true; r.dispatchEvent(new Event('input', { bubbles: true })); }
  }, { passive: false, capture: true });
  const tend = function () { if (!TS.r) return; const r = TS.r; TS.r = null; if (TS.moved) r.dispatchEvent(new Event('change', { bubbles: true })); };
  document.addEventListener('touchend', tend, true);
  document.addEventListener('touchcancel', tend, true);
} catch (e) {}

// ===== точность размеров для посетителя: целые / 1 / 2 знака после запятой (рядом с мм / см) =====
const PDEF = (function () { const d = siteX().prec; return d === 0 || d === 1 || d === 2 ? d : 2; })();
let PREC = PDEF, PREC_SET = true;
try { const o = JSON.parse(localStorage.getItem('objrt-prec') || 'null'); if (o && o.d === PDEF && (o.v === 0 || o.v === 1 || o.v === 2)) PREC = o.v; } catch (e) {}
function setPrec(i) {
  PREC = i; PREC_SET = true;
  try { localStorage.setItem('objrt-prec', JSON.stringify({ v: i, d: PDEF })); } catch (e) {}
  precPaint();
  try { if (activeModelId) { renderParamsForModel(activeModelId); updateHudDimensions(); dimsRefresh(); } } catch (e) {}
  popSync();
}
const rndP = function (v) { const k = Math.pow(10, PREC); return Math.round(v * k) / k; };
const PRECLBL = { he: 'ספרות אחרי הנקודה:', en: 'Decimal places:', ru: 'Знаков после запятой:' };
const PRECTXT = { he: ['מספרים שלמים', 'ספרה אחת אחרי הנקודה', 'שתי ספרות אחרי הנקודה'], en: ['Whole numbers', '1 decimal place', '2 decimal places'], ru: ['Целые', '1 знак после запятой', '2 знака после запятой'] };
(function precInstall() {
  // функции сайта подменяются, только если они есть; пока посетитель не выбрал точность — работают как раньше
  try {
    if (typeof roundToTwoDecimals === 'function') { const o = roundToTwoDecimals; roundToTwoDecimals = function (v) { return PREC_SET ? rndP(v) : o(v); }; }
    if (typeof formatDisplayNumber === 'function') { const o = formatDisplayNumber; formatDisplayNumber = function (v, it) { if (!PREC_SET) return o(v, it); if (!it || it.unit !== 'mm') return String(rndP(v)); return (lengthUnit === 'cm' ? rndP(v / 10) : rndP(v)).toFixed(PREC); }; }
    if (typeof formatManualInputNumber === 'function') { const o = formatManualInputNumber; formatManualInputNumber = function (v, it) { if (!PREC_SET) return o(v, it); if (!it || it.unit !== 'mm') return String(rndP(v)); return rndP(v).toFixed(PREC); }; }
    const stepFix = function (r, it) { if (PREC_SET && r && it && it.unit === 'mm') r.step = Math.pow(10, -PREC); return r; };
    if (typeof getDefaultDisplayBounds === 'function') { const o = getDefaultDisplayBounds; getDefaultDisplayBounds = function (it) { return stepFix(o(it), it); }; }
    if (typeof transformRangeAroundValue === 'function') { const o = transformRangeAroundValue; transformRangeAroundValue = function (id, it, v) { return stepFix(o(id, it, v), it); }; }
    // мм ↔ см: подписи на модели и окошко пересчитываются сразу
    if (typeof setLengthUnit === 'function') { const o = setLengthUnit; setLengthUnit = function (u) { o(u); try { if (DIMS.id && activeModelId === DIMS.id) dimsRefresh(); } catch (e) {} }; }
    if (typeof applyLanguage === 'function') { const o = applyLanguage; applyLanguage = function (l) { o(l); try { dimsRefresh(); popSync(); precPaint(); } catch (e) {} }; }
    if (typeof updateHudDimensions === 'function') {
      const o = updateHudDimensions;
      updateHudDimensions = function () {
        if (!PREC_SET) return o();
        if (!activeModelId) return;
        const box = new THREE.Box3().setFromObject(modelGroup);
        if (box.isEmpty()) return;
        const sz = new THREE.Vector3(); box.getSize(sz);
        const t = I18N[currentLang], cm = lengthUnit === 'cm', un = cm ? t.unitCm : t.unitMm, f = function (v) { return (cm ? rndP(v / 10) : rndP(v)).toFixed(PREC); };
        const el = document.getElementById('hud-dims');
        if (el) el.textContent = 'X: ' + f(sz.x) + ' ' + un + '  |  Y: ' + f(sz.y) + ' ' + un + '  |  Z: ' + f(sz.z) + ' ' + un;
      };
    }
  } catch (e) { console.warn('OBJ precision', e); }
})();
const PCSS = '.objrt-prec button{flex:none;border:1px solid #cbd5e1;background:#f8fafc;color:#334155;border-radius:5px;padding:1px 6px;font:700 10px/1.4 system-ui,sans-serif;cursor:pointer}.objrt-prec button.active{background:#0284c7;border-color:#0284c7;color:#fff}' +
  '.objrt-prec-panel{display:flex;justify-content:flex-end;gap:3px;margin:0;padding:5px 0;position:sticky;top:0;z-index:4;background:var(--bg-panel,#fff)}' +
  '.objrt-nopad .range-safe-pad{display:none!important}';
function precStyle() { if (!document.getElementById('objrt-pcss')) { const st = document.createElement('style'); st.id = 'objrt-pcss'; st.textContent = PCSS; document.head.appendChild(st); } }
// у «Масштаба» и других процентов — без значка %; у всех ползунков — без единиц по бокам (единица — у поля числа)
function panelTidy() {
  if (typeof paramsContainer === 'undefined' || !paramsContainer) return;
  [].forEach.call(document.querySelectorAll('#controls-pane .param-item'), function (it) {
    it.classList.add('objrt-nopad');
    const u = it.querySelector('.param-unit');
    if (u && u.textContent.trim() === '%') {
      u.style.display = 'none';
      const nm = it.querySelector('.param-name');
      if (nm) nm.textContent = nm.textContent.replace(/\s*[,(]?\s*%\s*\)?\s*$/, '');
    }
  });
  if (dimUi() === 'model') { const l = document.getElementById('ui-dims-label'); if (l) l.style.display = 'none'; }
}
function precMount() {
  precStyle();
  if (typeof paramsContainer === 'undefined' || !paramsContainer || !paramsContainer.parentNode) return precPaint();
  let g0 = document.querySelector('.objrt-prec-panel');
  // место: сразу под «Масштабом» (если он есть), иначе — первой строкой списка ползунков
  const scR = paramsContainer.querySelector('input[type="range"][data-key="sc"]'), scI = scR && scR.closest('.param-item');
  const place = function (g) { if (scI) scI.after(g); else paramsContainer.insertBefore(g, paramsContainer.firstChild); };
  if (g0) { if (!paramsContainer.contains(g0) || (scI && g0.previousElementSibling !== scI)) place(g0); return precPaint(); }
  const g = document.createElement('div');
  g.className = 'objrt-prec objrt-prec-panel';
  g.setAttribute('role', 'group');
  const lb = document.createElement('span');
  lb.className = 'objrt-prec-lbl';
  lb.style.cssText = 'font:600 11px system-ui,sans-serif;opacity:.65;margin-inline-end:4px;align-self:center;white-space:nowrap';
  g.appendChild(lb);
  ['0', '0.0', '0.00'].forEach(function (lab, i) {
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('data-prec', String(i)); b.textContent = lab;
    b.addEventListener('click', function () { setPrec(i); });
    g.appendChild(b);
  });
  place(g);
  precPaint();
}
function precPaint() {
  const lang = typeof currentLang !== 'undefined' && PRECTXT[currentLang] ? currentLang : 'en';
  document.querySelectorAll('.objrt-prec [data-prec]').forEach(function (b) { const i = +b.getAttribute('data-prec'); b.classList.toggle('active', i === PREC); b.title = PRECTXT[lang][i]; });
  document.querySelectorAll('.objrt-prec-lbl').forEach(function (x) { x.textContent = PRECLBL[lang]; });
}
try { precMount(); } catch (e) {}
const API = { ver: 10, has: function (id) { return byId.has(id); }, build: build, clip: clip, decorate: decorate,
  active: activeId, undo: histUndo, reset: histReset, mark: histMark,
  canUndo: function (id) { const H = HIST.get(id || activeId()); return !!(H && H.stack.length); },
  // размеры на модели (режим «Размеры на модели»): ключ, текст и центр подписи на экране
  dims: function () {
    return Object.keys(DIMS.lab).map(function (k) {
      const L = DIMS.lab[k], e = L.el, r = e.getBoundingClientRect(), a = L.Ao && DIMS.cam ? scrOf(L.Ao) : [0, 0], b = L.Bo && DIMS.cam ? scrOf(L.Bo) : [0, 0], o = DIMS.ov.getBoundingClientRect();
      return { key: k, text: e.textContent, x: r.left + r.width / 2, y: r.top + r.height / 2, off: L.of, lim: DIMS.lim, ax: o.left + a[0], ay: o.top + a[1], bx: o.left + b[0], by: o.top + b[1], hl: k === DIMS.hl };
    });
  },
  // для проверки: треугольники модели (координаты вида) и концы размеров (до выноса)
  dimRaw: function () {
    const P = [];
    modelGroup.traverse(function (o) { if (o.isMesh && o.geometry && o.geometry.attributes.position) { const a = o.geometry.attributes.position.array; for (let i = 0; i < a.length; i++) P.push(a[i]); } });
    const ends = {};
    Object.keys(DIMS.lab).forEach(function (k) { const L = DIMS.lab[k]; if (L.A && L.lin) ends[k] = [[L.A.x, L.A.y, L.A.z], [L.B.x, L.B.y, L.B.z]]; });
    return { tri: P, ends: ends };
  },
  // насколько концы размеров (до выноса) далеки от вершин модели: { key: [расстояние у начала, у конца] }, size — размер модели
  dimFit: function () {
    const out = { size: 0 }, P = [];
    modelGroup.traverse(function (o) { if (o.isMesh && o.geometry && o.geometry.attributes.position) { const a = o.geometry.attributes.position.array; for (let i = 0; i < a.length; i += 3) P.push(a[i], a[i + 1], a[i + 2]); } });
    // расстояние от точки до поверхности модели (ближайший треугольник)
    const near = function (v) {
      let b = 1e30;
      const p = [v.x, v.y, v.z], sub = function (a, c) { return [a[0] - c[0], a[1] - c[1], a[2] - c[2]]; }, dot = function (a, c) { return a[0] * c[0] + a[1] * c[1] + a[2] * c[2]; };
      for (let i = 0; i + 8 < P.length; i += 9) {
        const A = [P[i], P[i + 1], P[i + 2]], B = [P[i + 3], P[i + 4], P[i + 5]], C = [P[i + 6], P[i + 7], P[i + 8]];
        const ab = sub(B, A), ac = sub(C, A), ap = sub(p, A), d1 = dot(ab, ap), d2 = dot(ac, ap);
        let q;
        if (d1 <= 0 && d2 <= 0) q = A; else {
          const bp = sub(p, B), d3 = dot(ab, bp), d4 = dot(ac, bp);
          if (d3 >= 0 && d4 <= d3) q = B; else {
            const vc = d1 * d4 - d3 * d2;
            if (vc <= 0 && d1 >= 0 && d3 <= 0) { const t = d1 / (d1 - d3); q = [A[0] + ab[0] * t, A[1] + ab[1] * t, A[2] + ab[2] * t]; } else {
              const cp = sub(p, C), d5 = dot(ab, cp), d6 = dot(ac, cp);
              if (d6 >= 0 && d5 <= d6) q = C; else {
                const vb = d5 * d2 - d1 * d6;
                if (vb <= 0 && d2 >= 0 && d6 <= 0) { const t = d2 / (d2 - d6); q = [A[0] + ac[0] * t, A[1] + ac[1] * t, A[2] + ac[2] * t]; } else {
                  const va = d3 * d6 - d5 * d4;
                  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const t = (d4 - d3) / ((d4 - d3) + (d5 - d6)); q = [B[0] + (C[0] - B[0]) * t, B[1] + (C[1] - B[1]) * t, B[2] + (C[2] - B[2]) * t]; } else {
                    const dn = 1 / (va + vb + vc), vv = vb * dn, ww = vc * dn; q = [A[0] + ab[0] * vv + ac[0] * ww, A[1] + ab[1] * vv + ac[1] * ww, A[2] + ab[2] * vv + ac[2] * ww];
                  }
                }
              }
            }
          }
        }
        const d = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
        if (d < b) b = d;
      }
      return b;
    };
    Object.keys(DIMS.lab).forEach(function (k) { const L = DIMS.lab[k]; if (L.A && L.lin) out[k] = [near(L.A), near(L.B)]; });
    const S = DIMS.id && state.get(DIMS.id); out.size = S ? dimSize(S) : 0;
    return out;
  },
  // все размерные линии построены с конечными координатами
  dimLinesOk: function () {
    const ks = Object.keys(DIMS.mesh);
    return ks.length > 0 && ks.every(function (k) { const a = DIMS.mesh[k].geometry.attributes.position.array; for (let i = 0; i < a.length; i++) if (!isFinite(a[i])) return false; return a.length > 0; });
  } };
try { window.__objrt = API; } catch (e) {}
return API;
})();
/*OBJRT:END*/
