(function () {
'use strict';
var C = window.CENAS || { cenas: [], niveis: [], total: 0 };
var S = C.cenas, N = S.length, TOTAL = C.total || 1;
var $ = function (id) { return document.getElementById(id); };
var stage = $('stage'), wrap = $('stagewrap'), sceneEl = $('scene'), fadeEl = $('fade'), subEl = $('sub');
var bar = $('bar'), fill = $('fill'), tip = $('tip');

function hash(s) { var h = 7; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
function ease(x) { x = clamp(x, 0, 1); return x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; }
function easeOut(x) { x = clamp(x, 0, 1); return 1 - Math.pow(1 - x, 3); }
function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); }
function fmt(t) { t = Math.max(0, t | 0); var m = (t / 60) | 0, s = t % 60; return m + ':' + (s < 10 ? '0' : '') + s; }

/* ---------- escala do palco ---------- */
function resize() {
  var w = wrap.clientWidth, h = wrap.clientHeight, s = Math.min(w / 1920, h / 1080);
  stage.style.transform = 'scale(' + s + ')';
  stage.style.left = ((w - 1920 * s) / 2) + 'px';
  stage.style.top = ((h - 1080 * s) / 2) + 'px';
}
window.addEventListener('resize', resize); resize();

/* ---------- imagens ---------- */
function imgBox(sc) {
  var kb = el('div', 'kb');
  var inner = el('div', 'inner'); kb.appendChild(inner);
  if (!sc.img) { inner.appendChild(placeholder(sc)); return { kb: kb, inner: inner }; }
  var bg = el('img', 'bg'), fg = el('img', 'fg');
  bg.src = fg.src = sc.img;
  fg.onload = function () { if (fg.naturalWidth / fg.naturalHeight < 1.5) kb.classList.add('sq'); };
  fg.onerror = function () { inner.innerHTML = ''; inner.appendChild(placeholder(sc)); };
  inner.appendChild(bg); inner.appendChild(fg);
  return { kb: kb, inner: inner };
}
function placeholder(sc) {
  var p = sc.ph || {};
  var d = el('div', 'ph', '<b>' + esc(p.plano || 'imagem') + ' · ' + esc(sc.id) + '</b>' + esc(p.prompt || '') + '<br><br><small>(imagem faltando)</small>');
  d.style.position = 'absolute'; d.style.inset = '0';
  return d;
}

/* ---------- construtores de cena ---------- */
function kenBurns(inner, sc, p) {
  var h = hash(sc.id), zin = h & 1, ax = (h >> 1) % 3 - 1, ay = (h >> 3) % 3 - 1;
  var z = zin ? 1 + .08 * p : 1.08 - .08 * p;
  var tx = ax * 2.2 * (p - .5), ty = ay * 1.6 * (p - .5);
  inner.style.transform = 'translate(' + tx + '%,' + ty + '%) scale(' + z + ')';
}

function bIlustracao(sc) {
  var b = imgBox(sc);
  return { root: b.kb, upd: function (te, p) { kenBurns(b.inner, sc, p); } };
}

/* REGRA (29/11/2026): NENHUMA CENA ESCURA. O player nunca multiplica o brilho de uma imagem por menos que LUZ_MIN,
   e nenhuma camada por cima (vinheta, sombra) passa de 45% de preto. A imagem aparece como foi gerada. */
var LUZ_MIN = .75;
function bReuso(sc) {
  var b = imgBox(sc), h = hash(sc.id), ef = sc.visual.efeito || 'zoom_detalhe';
  var ox = 30 + (h % 40), oy = 30 + ((h >> 4) % 40);
  var root = b.kb;
  if (ef === 'escurecer') {
    var dark = el('div'); dark.style.cssText = 'position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 45%,rgba(0,0,0,.35) 100%);pointer-events:none';
    root.appendChild(dark);
  }
  return { root: root, upd: function (te, p) {
    var i = b.inner;
    if (ef === 'zoom_detalhe') { i.style.transformOrigin = (45 + h % 11) + '% ' + (45 + (h >> 4) % 11) + '%'; i.style.transform = 'scale(' + (1.10 + .08 * p) + ')'; }
    else if (ef === 'pan') { i.style.transform = 'translateX(' + ((h & 1 ? 1 : -1) * 5 * (p - .5)) + '%) scale(1.15)'; }
    else { /* 'escurecer' virou foco suave: NUNCA reduzir o brilho da imagem (regra: nenhuma cena escura) */ i.style.filter = 'saturate(.85)'; i.style.transformOrigin = (40 + h % 21) + '% ' + (40 + (h >> 4) % 21) + '%'; i.style.transform = 'scale(' + (1.04 + .07 * p) + ')'; }
  } };
}

function cardBase(sc, faixa) {
  var r = el('div', 'cardbg');
  if (sc && sc.img) {   // REGRA sem cena escura: título, mapa e contador ficam sobre a ilustração anterior desfocada e clara
    var im = el('img'); im.src = sc.img;
    im.style.cssText = 'position:absolute;left:-60px;top:-60px;width:2040px;height:1200px;object-fit:cover;filter:brightness(' + LUZ_MIN + ') blur(12px) saturate(1.1)';
    r.appendChild(im);
    if (faixa) { var f = el('div'); f.style.cssText = 'position:absolute;left:0;right:0;top:' + faixa[0] + 'px;height:' + faixa[1] + 'px;background:linear-gradient(90deg,rgba(36,12,8,0),rgba(36,12,8,.6) 25%,rgba(36,12,8,.6) 75%,rgba(36,12,8,0))'; r.appendChild(f); }
  }
  var n = el('div', 'noise'); n.style.cssText = 'position:absolute;inset:0'; r.appendChild(n); return r;
}

function bTitulo(sc) {
  var d = sc.visual.dados || {}, r = cardBase(sc, [300, 480]);
  var w = el('div', 'tn'); w.style.cssText = 'position:absolute;inset:0';
  var k = el('div', 'k gold', 'NÍVEL ' + esc(d.n)), nm = el('div', 'nm gold', esc(d.nome)), ln = el('div', 'ln');
  w.appendChild(k); w.appendChild(nm); w.appendChild(ln); r.appendChild(w);
  return { root: r, upd: function (te, p) {
    k.style.opacity = easeOut(te / .7);
    nm.style.opacity = easeOut((te - .3) / .9); nm.style.transform = 'scale(' + (.94 + .06 * easeOut((te - .3) / 1.2)) + ')';
    ln.style.transform = 'scaleX(' + easeOut((te - .6) / 1) + ')';
    w.style.transform = 'scale(' + (1 + .03 * p) + ')';
  } };
}

var FIGURA = '<svg class="fig" viewBox="0 0 90 130"><circle cx="45" cy="26" r="18" fill="#d8b25a"/><path d="M45 44 C20 50 8 95 8 125 L82 125 C82 95 70 50 45 44Z" fill="#d8b25a"/><path d="M45 12 C30 14 28 34 45 40 C62 34 60 14 45 12Z" fill="#1a1208"/></svg>';
/* MAPA DOS NÍVEIS = "placas" (identidade visual do vídeo). REGRA: o estilo muda a cada vídeo conforme o tema da facção.
   Os caminhos passam POR BAIXO das placas (tronco entre as fileiras) e cada placa se liga ao tronco por uma ramificação.
   Tema deste vídeo (Khorne): placa de bronze forjado, rebites de ferro escuro, trilha vermelho-sangue, runa de Khorne (8 com crânio). */
var TEMA_MAPA = {
  placa: 'linear-gradient(160deg,#9a5a2c,#6e3a1c 60%,#87502a)', rebite: '#2a1810',
  borda: '#3b1a10', bordaFoi: '#a4322a', bordaAtual: '#ff4a3a', brilho: 'rgba(255,74,58,.55)',
  linha: '#e0352b', linhaApagada: '#3a2018', txt: '#fbe7cf',
  simbolo: '<g fill="none" stroke="#fbe7cf" stroke-width="7" stroke-linecap="round"><path d="M-26 -30 L26 -30 M-26 32 L26 32 M-20 -30 L0 -2 L20 -30 M-20 32 L0 4 L20 32"/></g><g fill="#fbe7cf"><circle cx="0" cy="1" r="6"/></g>'
};
function bMapa(sc) {
  var d = sc.visual.dados || {}, niv = C.niveis && C.niveis.length ? C.niveis : [], r = cardBase(sc), TM = TEMA_MAPA;
  var cnt = Math.max(niv.length, 1), act = 0, i;
  for (i = 0; i < niv.length; i++) if (String(niv[i].n) === String(d.atual)) act = i;
  var BW = 470, BH = 150, pos = [];
  for (i = 0; i < cnt; i++) { var row = (i / 3) | 0, col = i % 3; if (row % 2) col = 2 - col; pos.push({ x: 380 + col * 580, y: 175 + row * 270, row: row }); }
  var rows = Math.ceil(cnt / 3), tr = [], XL = 380 - BW / 2 - 60, XR = 1540 + BW / 2 + 60;
  for (i = 0; i < rows; i++) tr.push(175 + i * 270 + 135);           // tronco: no vão abaixo de cada fileira
  var P = [[pos[0].x, pos[0].y + BH / 2], [pos[0].x, tr[0]]];
  for (i = 0; i < rows; i++) {
    var dir = i % 2 ? -1 : 1, xe = dir > 0 ? XR : XL;
    if (i === rows - 1) { P.push([pos[cnt - 1].x, tr[i]]); break; }
    P.push([xe, tr[i]]); P.push([xe, tr[i + 1]]);
  }
  var dPath = 'M' + P.map(function (p) { return p[0] + ' ' + p[1]; }).join(' L');
  var segL = [];
  for (i = 1; i < P.length; i++) segL.push(Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  function along(px, py) {
    var a = 0;
    for (var k = 1; k < P.length; k++) {
      var p0 = P[k - 1], p1 = P[k];
      if (p0[1] === p1[1] && Math.abs(py - p0[1]) < 1 && px >= Math.min(p0[0], p1[0]) - 1 && px <= Math.max(p0[0], p1[0]) + 1) return a + Math.abs(px - p0[0]);
      a += segL[k - 1];
    }
    return a;
  }
  var Lk = [];
  for (i = 0; i < cnt; i++) Lk.push(i === 0 ? 0 : along(pos[i].x, tr[pos[i].row]));
  var Ltot = segL.reduce(function (s, x) { return s + x; }, 0);
  var br = function (k, cls, cor, extra) { return '<line class="' + cls + '" x1="' + pos[k].x + '" y1="' + tr[pos[k].row] + '" x2="' + pos[k].x + '" y2="' + (pos[k].y + BH / 2) + '" stroke="' + cor + '" stroke-width="9" stroke-linecap="round"' + extra + '/>'; };
  var g = '<path d="' + dPath + '" fill="none" stroke="' + TM.linhaApagada + '" stroke-width="10" stroke-linecap="round" stroke-dasharray="0 24"/>';
  for (i = 1; i < cnt; i++) g += br(i, '', TM.linhaApagada, ' stroke-dasharray="0 24"');
  g += '<path id="mlit" d="' + dPath + '" fill="none" stroke="' + TM.linha + '" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" style="filter:drop-shadow(0 0 8px ' + TM.linha + ')"/>';
  for (i = 1; i < cnt; i++) g += br(i, 'mbr', TM.linha, ' style="filter:drop-shadow(0 0 8px ' + TM.linha + ')"');
  for (i = 1; i < cnt; i++) g += '<circle class="mno" cx="' + pos[i].x + '" cy="' + tr[pos[i].row] + '" r="11" fill="' + TM.linha + '"/>';
  var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 1920 1080'); svg.innerHTML = g;
  var w = el('div', 'mp'); w.style.cssText = 'position:absolute;inset:0'; w.appendChild(svg);
  var lit = svg.querySelector('#mlit'), brs = svg.querySelectorAll('.mbr'), nos = svg.querySelectorAll('.mno');
  lit.style.strokeDasharray = Ltot + 1;
  var boxes = [];
  for (i = 0; i < cnt; i++) {
    var bx = el('div', 'pl' + (i === act ? ' act' : i < act ? ' foi' : ' vem'), '<div class="a">NÍVEL ' + esc(niv[i] ? niv[i].n : i) + '</div><div class="t">' + esc(niv[i] ? niv[i].nome : '') + '</div>');
    bx.style.cssText = 'left:' + pos[i].x + 'px;top:' + pos[i].y + 'px;width:' + BW + 'px;height:' + BH + 'px;background:' +
      ['16px 16px', 'calc(100% - 16px) 16px', '16px calc(100% - 16px)', 'calc(100% - 16px) calc(100% - 16px)'].map(function (q) { return 'radial-gradient(circle at ' + q + ',' + TM.rebite + ' 5px,transparent 6px)'; }).join(',') + ',' + TM.placa +
      ';border-color:' + (i === act ? TM.bordaAtual : i < act ? TM.bordaFoi : TM.borda) + ';color:' + TM.txt;
    w.appendChild(bx); boxes.push(bx);
  }
  var mk = el('div', 'msimb', '<svg viewBox="-60 -60 120 120" width="84" height="84">' + TM.simbolo + '</svg>');
  mk.style.cssText = 'position:absolute;left:' + (pos[act].x - BW / 2 - 52) + 'px;top:' + (pos[act].y - BH / 2 - 48) + 'px;width:84px;height:84px;filter:drop-shadow(0 0 10px ' + TM.linha + ') drop-shadow(0 4px 6px #000)';
  w.appendChild(mk); r.appendChild(w);
  return { root: r, upd: function (te, p) {
    var ate = Lk[act], k0 = clamp(te / 1.6, 0, 1), cur = ate * (1 - Math.pow(1 - k0, 3));
    lit.style.strokeDashoffset = (Ltot + 1) - cur; lit.style.opacity = act ? 1 : 0;
    for (var k = 1; k < cnt; k++) {
      var on = k <= act && cur >= Lk[k] - 2;
      brs[k - 1].style.opacity = k < act ? (on ? 1 : 0) : k === act ? clamp((te - 1.6) / .35, 0, 1) : 0;
      nos[k - 1].style.opacity = on ? 1 : 0;
    }
    var l = act ? clamp((te - 1.75) / .5, 0, 1) : clamp(te / .5, 0, 1), e = 1 - Math.pow(1 - l, 3), bb = boxes[act];
    bb.style.transform = 'translate(-50%,-50%) scale(' + (1 + .09 * e) + ')';
    bb.style.boxShadow = 'inset 0 0 30px #000,0 14px 24px #000,0 0 ' + 60 * e + 'px ' + 10 * e + 'px ' + TM.brilho;
    bb.style.filter = 'brightness(' + (.55 + .45 * e) + ')';
    mk.style.opacity = e; mk.style.transform = 'translateY(' + (-Math.abs(Math.sin(te * 2.2)) * 12) + 'px) rotate(' + te * 20 + 'deg)';
  } };
}

function bPapel(sc) {
  /* Documento estilizado (aprovado 29/11): mesa de ferro + pergaminho + carimbo + selo de cera, texto de máquina de escrever */
  var v = sc.visual, d = v.dados || {}, doc = v.modelo === 'documento';
  var r = el('div', 'dk');
  var mesa = el('div', 'dk-mesa'); r.appendChild(mesa);
  var shade = el('div', 'dk-sombra'); r.appendChild(shade);
  var paper = el('div', 'dk-papel'); r.appendChild(paper);
  var txt = el('div', 'dk-txt'); paper.appendChild(txt);
  var h = el('h2', '', ''); txt.appendChild(h);
  var titulo = String(d.titulo || (doc ? 'Documento' : 'Ficha')).toUpperCase();
  var rows = [], items = [];
  if (doc) (d.linhas || []).forEach(function (l) { items.push({ k: null, v: String(l) }); });
  else { var c = d.campos || {}; Object.keys(c).forEach(function (k) { items.push({ k: k, v: String(c[k]) }); }); }
  items.forEach(function (it) {
    var row = el('div', 'row'); row.innerHTML = (it.k != null ? '<b>' + esc(it.k) + ':</b> ' : '') + '<span></span>';
    txt.appendChild(row); rows.push({ e: row, sp: row.querySelector('span'), txt: it.v });
  });
  var cur = el('span', 'dk-cursor', '▌');
  var stamp = el('div', 'dk-carimbo'); stamp.appendChild(el('div', 'dk-carimbo-txt', doc ? 'ARQUIVO SELADO' : 'REGISTRO CONFIRMADO')); paper.appendChild(stamp);
  var selo = el('div', 'dk-selo'); paper.appendChild(selo);
  var hh = hash(sc.id), rot = ((hh % 5) - 2) * .6;
  return { root: r, upd: function (te, p, dur) {
    mesa.style.transform = 'scale(' + (1.04 + .03 * p) + ')';
    var sl = easeOut(te / .8);
    paper.style.transform = 'translate(-50%,-50%) translateY(' + ((1 - sl) * 120) + '%) rotate(' + (rot + (1 - sl) * 8) + 'deg)';
    shade.style.opacity = sl;
    // título digitado, depois cada linha
    var cps = DOC_CPS, t0 = .9, tt = te - t0;
    var nT = Math.floor(clamp(tt * cps, 0, titulo.length)); h.textContent = titulo.slice(0, nT);
    var tl = t0 + titulo.length / cps + .25;
    var vel = cps, at = tl, ativo = nT < titulo.length ? h : null;
    rows.forEach(function (rw) {
      var q = clamp((te - at) * vel, 0, rw.txt.length);
      rw.e.style.opacity = te >= at ? 1 : 0; rw.sp.textContent = rw.txt.slice(0, Math.floor(q));
      if (te >= at && q < rw.txt.length && !ativo) ativo = rw.sp;
      at += rw.txt.length / vel + .15;
    });
    if (ativo) { if (cur.parentNode !== ativo.parentNode || cur.previousSibling !== ativo) ativo.parentNode.insertBefore(cur, ativo.nextSibling); cur.style.opacity = 1; }
    else cur.style.opacity = (te % 1 < .5) ? 1 : 0;
    // carimbo (bate com tremor) e selo de cera (cai)
    var ts = at + .15, qs = clamp((te - ts) / .18, 0, 1);
    stamp.style.opacity = qs * .9; stamp.style.transform = 'rotate(-12deg) scale(' + (1.6 - .6 * easeOut(qs)) + ')';
    var sh = te > ts && te < ts + .35 ? (1 - (te - ts) / .35) * 7 : 0;
    r.style.transform = sh ? 'translate(' + (Math.sin(te * 90) * sh) + 'px,' + (Math.cos(te * 77) * sh) + 'px)' : '';
    var tw = ts + .55, qw = clamp((te - tw) / .3, 0, 1);
    selo.style.opacity = qw; selo.style.transform = 'rotate(' + (8 - 4 * qw) + 'deg) scale(' + (1.8 - .8 * easeOut(qw)) + ')';
  } };
}

function bPalavra(sc) {
  var d = sc.visual.dados || {}, b = imgBox(sc);
  b.inner.style.filter = 'brightness(' + LUZ_MIN + ') blur(6px)';   // fundo atrás da palavra: piso de brilho, nunca preto
  var w = el('div', 'wd'); w.style.cssText = 'position:absolute;inset:0';
  var t = el('div', 'w gold', esc(d.texto)); w.appendChild(t); b.kb.appendChild(w);
  return { root: b.kb, upd: function (te, p) {
    var q = easeOut(te / .9);
    if (!t._fit && t.isConnected && t.clientWidth) { t._fit = 1; var rg = document.createRange(); rg.selectNodeContents(t); var sw = rg.getBoundingClientRect().width / (t.getBoundingClientRect().width / t.clientWidth || 1), cw = t.clientWidth; if (sw > cw * .92) t.style.fontSize = Math.floor(230 * cw * .9 / sw) + 'px'; }
    t.style.opacity = q; t.style.transform = 'scale(' + (1.25 - .25 * q + .05 * p) + ')';
    kenBurns(b.inner, sc, p);
  } };
}

function bContador(sc) {
  var d = sc.visual.dados || {}, r = cardBase(sc, [250, 580]), val = String(d.valor == null ? '' : d.valor);
  var m = val.match(/[\d.,]+/), num = null, pre = '', pos = '';
  if (m) { num = parseFloat(m[0].replace(/\./g, '').replace(',', '.')); pre = val.slice(0, m.index); pos = val.slice(m.index + m[0].length); if (isNaN(num)) num = null; }
  var w = el('div', 'ct'); w.style.cssText = 'position:absolute;inset:0';
  var n = el('div', 'n gold'), l = el('div', 'l', esc(d.rotulo)); w.appendChild(n); w.appendChild(l); r.appendChild(w);
  return { root: r, upd: function (te, p) {
    if (num == null) n.textContent = val;
    else if (num === 0) n.textContent = pre + 'ZERO' + pos;   // "0" na fonte serifada parece a letra O
    else { var q = 1 - Math.pow(1 - clamp(te / 2, 0, 1), 4); n.textContent = pre + Math.round(num * q).toLocaleString('pt-BR') + pos; }
    l.style.opacity = easeOut((te - .8) / .8);
    n.style.transform = 'scale(' + (1 + .04 * p) + ')';
  } };
}

function build(sc) {
  var v = sc.visual || {}, o;
  if (v.tipo === 'ilustracao') o = bIlustracao(sc);
  else if (v.tipo === 'reuso') o = bReuso(sc);
  else if (v.tipo === 'card') {
    var m = v.modelo;
    o = m === 'titulo_nivel' ? bTitulo(sc) : m === 'mapa_niveis' ? bMapa(sc) : (m === 'ficha' || m === 'documento') ? bPapel(sc) : m === 'palavra' ? bPalavra(sc) : m === 'contador' ? bContador(sc) : bIlustracao(sc);
  } else o = bIlustracao(sc);
  return o;
}

/* ---------- relógio / áudio ---------- */
var t = 0, playing = false, last = 0, audio = null, cur = -1, curObj = null;
/* Narração ao vivo: narr_live.js (window.NARR = {versao, partes:[{src,ini,fim,cenas:[[id,ini,fim]]}]}) é relido a cada 3 s.
   As cenas narradas usam o tempo real; as seguintes são estimadas a WPM palavras/min. O relógio é interno: o áudio segue o vídeo. */
var WPM = 150, PARTS = [], pAud = {}, pCur = -1, narrVer = null, PAUSAS = [];
function a2v(A) { var sh = 0; for (var k = 0; k < PAUSAS.length; k++) if (PAUSAS[k].a <= A + 1e-6) sh += PAUSAS[k].d; return A + sh; }
function v2a(T) {   // tempo do vídeo -> tempo da voz ({a, pausa})
  var sh = 0;
  for (var k = 0; k < PAUSAS.length; k++) {
    var pv = PAUSAS[k].a + sh; if (T < pv) break;
    if (T < pv + PAUSAS[k].d) return { a: PAUSAS[k].a, pausa: true };
    sh += PAUSAS[k].d;
  }
  return { a: T - sh, pausa: false };
}
function recalc() {
  var nar = {}; (PARTS || []).forEach(function (p) { p.cenas.forEach(function (c) { nar[c[0]] = c; }); });
  var tt = 0;
  for (var i = 0; i < N; i++) {
    var c = nar[S[i].id];
    if (c) { S[i].ini = c[1]; S[i].fim = c[2]; tt = c[2]; }
    else { var w = (S[i].texto || '').split(/\s+/).filter(Boolean).length, d = Math.max(2.5, w / WPM * 60); S[i].ini = tt; S[i].fim = tt + d; tt += d; }
  }
  /* tempo de TELA (vi/vf) separado do tempo da VOZ (ini/fim): documento/ficha fica na tela o tempo de ler tudo;
     a voz segue, e as cenas seguintes começam quando o documento sai (cena coberta inteira é pulada) */
  /* REGRA INQUEBRÁVEL do documento/ficha: fica na tela o tempo de digitar + selar + LER (docNeed).
     A VOZ NUNCA PARA (sem silêncio): o narrador segue falando por cima do documento.
     As cenas cuja fala acontece enquanto o documento está na tela não aparecem (nada de acelerar imagens);
     a cena que termina depois entra no meio da própria fala, já sincronizada com a voz. */
  var base = [], skip = []; PAUSAS = [];
  for (var j = 0; j < N; j++) {
    var cc = nar[S[j].id], b = (cc && cc[3] != null) ? cc[3] : S[j].ini;
    if ((S[j].visual || {}).modelo === 'titulo_nivel') b = S[j].ini;   // título do nível entra na 1ª palavra do nível
    b = Math.min(b, S[j].fim - .5);
    if (j > 0) b = Math.max(b, base[j - 1] + .8);
    base.push(b); skip.push(false);
  }
  /* card (palavra/contador) fica no mínimo CARD_MIN s: se a palavra-chave cai no fim da frase, entra mais cedo (nunca antes da própria fala).
     documento/ficha cuja palavra-chave caiu muito depois do início da fala (>6 s) entra no início da fala. */
  for (var j = N - 2; j >= 0; j--) {
    var vv = S[j].visual || {}, md = vv.tipo === 'card' ? vv.modelo : '';
    if (md === 'documento' || md === 'ficha') { if (base[j] - S[j].ini > 6) base[j] = S[j].ini; continue; }
    if (md === 'palavra' || md === 'contador') base[j] = Math.max(S[j].ini, Math.min(base[j], base[j + 1] - CARD_MIN));
  }
  for (var j = 1; j < N; j++) base[j] = Math.max(base[j], base[j - 1] + .8);
  var vend = 0;
  for (var j = 0; j < N; j++) {
    var sc2 = S[j], v2 = sc2.visual || {}, ehDoc = v2.tipo === 'card' && (v2.modelo === 'documento' || v2.modelo === 'ficha');
    var fixo = v2.tipo === 'card' && (v2.modelo === 'mapa_niveis' || v2.modelo === 'titulo_nivel');   // mapa e título de nível nunca somem
    var ehCard = v2.tipo === 'card' && (v2.modelo === 'palavra' || v2.modelo === 'contador');
    if (ehCard && base[j] < vend && sc2.fim - vend < 1.5) { sc2.vi = vend; vend = vend + CARD_MIN; continue; }   // card coberto não some: entra logo depois do documento
    if (!ehDoc && !fixo && base[j] < vend && sc2.fim - vend < 1.5) { skip[j] = true; sc2.vi = vend; continue; }   // fala coberta pelo documento
    sc2.vi = Math.max(base[j], vend);
    vend = ehDoc ? sc2.vi + docNeed(sc2) : (v2.modelo === 'titulo_nivel' && v2.tipo === 'card') ? sc2.vi + TIT_MIN : sc2.vi;
  }
  var nxt = null;
  for (var j = N - 1; j >= 0; j--) {
    if (skip[j]) { S[j].vf = S[j].vi; continue; }
    S[j].vf = nxt == null ? Math.max(S[j].fim, vend) : Math.max(S[j].vi, nxt); nxt = S[j].vi;
  }
  tt = a2v(tt);
  tt = Math.max(tt, vend);
  TOTAL = tt || 1; $('ttot').textContent = fmt(TOTAL); drawMarks();
  var narrado = PARTS.length ? PARTS[PARTS.length - 1].fim : 0;
  $('narr').style.width = (100 * a2v(narrado) / TOTAL) + '%';
  $('narr').title = 'narrado até ' + fmt(narrado);
}
var DOC_CPS = 30, TIT_MIN = 6.5, CARD_MIN = 2.4;   // título de nível fica no mínimo 6,5 s na tela
function docNeed(sc) {   // REGRA: digitação (30 car/s) + carimbo e selo + LEITURA depois do selo (mín 2,5 s)
  var d = (sc.visual || {}).dados || {}, tit = String(d.titulo || '').length, ch = 0, n = 0;
  (d.linhas || []).forEach(function (l) { ch += String(l).length; n++; });
  var c = d.campos || {}; Object.keys(c).forEach(function (k) { ch += String(c[k]).length; n++; });
  var digita = .9 + tit / DOC_CPS + .25 + ch / DOC_CPS + .15 * n;
  return digita + .15 + 1.0 + Math.max(2.5, (tit + ch) / 60);   // lê junto com a digitação; depois do selo, mais 2,5 s ou mais
}
function pollNarr() {
  var sc = document.createElement('script'); sc.src = 'narr_live.js?' + Date.now();
  sc.onload = sc.onerror = function () {
    sc.remove();
    var n = window.NARR; if (!n || n.versao === narrVer) return;
    narrVer = n.versao; PARTS = n.partes || []; recalc(); render();
  };
  document.body.appendChild(sc);
}
function partAt(tt) { for (var k = 0; k < PARTS.length; k++) if (tt >= PARTS[k].ini && tt < PARTS[k].fim) return k; return -1; }
function syncAudio() {
  var q = v2a(t), k = playing && !q.pausa ? partAt(q.a) : -1;
  for (var key in pAud) if (+key !== k && !pAud[key].paused) pAud[key].pause();   // só uma parte tocando por vez (corrige sobreposição ao pular)
  if (k >= 0) {
    var a = pAud[k] || (pAud[k] = new Audio(PARTS[k].src)), want = q.a - PARTS[k].ini;
    if (k !== pCur || Math.abs(a.currentTime - want) > .3) { try { a.currentTime = want; } catch (e) {} }
    if (a.paused) { var pr = a.play(); if (pr && pr.catch) pr.catch(function () {}); }
    if (PARTS[k + 1] && !pAud[k + 1]) { pAud[k + 1] = new Audio(PARTS[k + 1].src); pAud[k + 1].preload = 'auto'; }
  }
  pCur = k;
}
function findScene(tt) {   // cena VISUAL
  var lo = 0, hi = N - 1;
  while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (S[mid].vi <= tt) lo = mid; else hi = mid - 1; }
  while (lo > 0 && S[lo].vf <= S[lo].vi) lo--;
  return lo;
}
function findVoz(tt) {     // cena da VOZ (legenda)
  var lo = 0, hi = N - 1;
  while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (S[mid].ini <= tt) lo = mid; else hi = mid - 1; }
  return lo;
}
var subCur = -1;
function preload(i) { for (var k = i + 1; k <= i + 3 && k < N; k++) if (S[k].img && !S[k]._pl) { S[k]._pl = 1; var im = new Image(); im.src = S[k].img; } }

function show(i) {
  var prev = cur; cur = i;
  var sc = S[i];
  curObj = build(sc);
  sceneEl.innerHTML = ''; sceneEl.appendChild(curObj.root);
  if (prev >= 0 && S[prev] && S[prev].nivel !== sc.nivel && playing) { fadeEl.classList.remove('go'); void fadeEl.offsetWidth; fadeEl.classList.add('go'); }
  $('cnt').textContent = 'cena ' + (i + 1) + '/' + N + ' · imagens faltando ' + (C.faltam || 0);
  preload(i);
}

function render() {
  if (!N) return;
  var i = findScene(t);
  if (i !== cur) show(i);
  var vz = findVoz(v2a(t).a); if (vz !== subCur) { subCur = vz; subEl.textContent = S[vz].texto || ''; }
  var sc = S[i], dur = Math.max(.01, sc.vf - sc.vi), te = clamp(t - sc.vi, 0, dur);
  var vm = (sc.visual || {}).modelo; subEl.style.visibility = (vm === 'documento' || vm === 'ficha') ? 'hidden' : '';
  curObj.upd(te, te / dur, dur);
  fill.style.width = (100 * t / TOTAL) + '%';
  $('tcur').textContent = fmt(t);
}

function setPlay(on) {
  playing = on; last = performance.now();
  $('bplay').textContent = on ? '❚❚' : '▶'; $('bplay').classList.toggle('on', on);
  syncAudio();
}
function seek(x) {
  t = clamp(x, 0, TOTAL - .01);
  pCur = -2; syncAudio();
  render();
}
window.__X=function(){return {P:PAUSAS,R:PARTS,T:TOTAL}};window.__seek = function (x) { seek(x); }; window.__S = S;   // para conferência automática
function loop(now) {
  if (playing) {
    t += (now - last) / 1000;
    if (t >= TOTAL) { t = TOTAL - .01; setPlay(false); }
    syncAudio();
  }
  last = now; render();
  requestAnimationFrame(loop);
}

/* ---------- UI ---------- */
$('ttot').textContent = fmt(TOTAL);
function drawMarks() {
  var seen = {}; $('marks').innerHTML = '';
  S.forEach(function (sc) {
    if (seen[sc.nivel]) return; seen[sc.nivel] = 1;
    var m = el('div', 'mk'); m.style.left = (100 * (sc.vi != null ? sc.vi : sc.ini) / TOTAL) + '%'; $('marks').appendChild(m);
  });
}
var nb = el('div'); nb.id = 'narr'; $('bar').insertBefore(nb, $('fill'));
recalc(); pollNarr(); setInterval(pollNarr, 3000);
function barT(e) { var r = bar.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1) * TOTAL; }
bar.addEventListener('click', function (e) { seek(barT(e)); });
bar.addEventListener('mousemove', function (e) {
  var tt = barT(e), sc = S[findScene(tt)], lv = (C.niveis || []).filter(function (n) { return String(n.n) === String(sc.nivel); })[0];
  tip.style.display = 'block'; tip.style.left = (e.clientX - bar.getBoundingClientRect().left) + 'px';
  tip.textContent = fmt(tt) + (lv ? ' · Nível ' + lv.n + ' ' + lv.nome : '');
});
bar.addEventListener('mouseleave', function () { tip.style.display = 'none'; });
$('bplay').onclick = function () { setPlay(!playing); };
$('bsub').onclick = toggleSub; $('bfs').onclick = toggleFs;
stage.addEventListener('click', function () { setPlay(!playing); });
function toggleSub() { subEl.classList.toggle('off'); $('bsub').classList.toggle('on', !subEl.classList.contains('off')); }
function toggleFs() {
  if (document.fullscreenElement) document.exitFullscreen();
  else (document.documentElement.requestFullscreen || function () {}).call(document.documentElement);
}
document.addEventListener('fullscreenchange', function () { document.body.classList.toggle('fs', !!document.fullscreenElement); setTimeout(resize, 50); });
var hideT;
document.addEventListener('mousemove', function () {
  document.body.classList.add('show'); document.body.classList.remove('hide'); clearTimeout(hideT);
  hideT = setTimeout(function () { document.body.classList.remove('show'); document.body.classList.add('hide'); }, 2500);
});
document.addEventListener('keydown', function (e) {
  var k = e.key;
  if (k === ' ') { e.preventDefault(); setPlay(!playing); }
  else if (k === 'ArrowLeft') seek(t - 5);
  else if (k === 'ArrowRight') seek(t + 5);
  else if (k === 'f' || k === 'F') toggleFs();
  else if (k === 'l' || k === 'L') toggleSub();
});
$('bsub').classList.add('on');
var qm = location.search.match(/[?&]t=([\d.]+)/); if (qm) t = parseFloat(qm[1]);
render(); requestAnimationFrame(loop);
})();
