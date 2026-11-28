/* print.js — 인쇄 화면(#/print/ID): 학생 학습지 · 교사 답안지, A4 흑백.
 * 힌트(글자 수·초성)를 따로 켜고 끄고, 빈칸마다 예외를 둔다. QR은 학생용 링크. */
(function (root) {
  'use strict';
  const NS = root.LF, T = NS.text, store = NS.store;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CIRC = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳';
  const num = (n) => CIRC[n - 1] || String(n);
  const OVER = { auto: '기본(위 설정)', none: '힌트 없음', len: '글자 수', cho: '초성', both: '글자 수 + 초성' };
  const SIZES = { m: '12pt', l: '14pt' };

  /** 학생용 링크. 서버를 연결하면 이 한 곳만 /q/코드 로 바꾸면 된다 */
  function studentUrl(id) { return location.href.split('#')[0] + '#/q/' + id; }

  function qrSvg(text) {
    if (!root.qrcode) return '';
    try {
      const q = root.qrcode(0, 'M'); q.addData(text); q.make();
      const n = q.getModuleCount(), m = 3;
      let d = '';
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + m} ${r + m}h1v1h-1z`;
      return `<svg class="qr" viewBox="0 0 ${n + m * 2} ${n + m * 2}" shape-rendering="crispEdges" role="img" aria-label="학생용 링크 QR 코드"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
    } catch (e) { return ''; }
  }

  function defaults(q) {
    const hd = q.hintDefault || 'len';
    return {
      kind: 'sheet', len: hd === 'len', cho: hd === 'cho', name: true, qr: true, memo: true, split: false, size: 'm',
      over: q.blanks.map((b) => (b.hint === 'none' || b.hint === 'len' || b.hint === 'cho' ? b.hint : 'auto')),
    };
  }

  async function view($app, id) {
    const q = await store.getFull(id);
    if (!q) { $app.innerHTML = '<div class="s-empty"><p>퀴즈를 찾을 수 없어요.</p></div>'; return; }
    const parsed = T.parse(q.text);
    const infos = q.blanks.map((b) => T.blankInfo(parsed, b));
    const startOf = new Map(); q.blanks.forEach((b, k) => { if (infos[k]) startOf.set(b.s, k); });
    const KEY = 'lf.print.' + id;
    let P = defaults(q);
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (saved && Array.isArray(saved.over) && saved.over.length === q.blanks.length) P = Object.assign(P, saved);
    } catch (e) { /* 저장 없이 진행 */ }
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { /* 무시 */ } };
    const mode = (k) => {
      const o = P.over[k];
      if (o && o !== 'auto') return o;
      return P.len && P.cho ? 'both' : P.len ? 'len' : P.cho ? 'cho' : 'none';
    };
    const hasLen = (m) => m === 'len' || m === 'both';
    const hasCho = (m) => m === 'cho' || m === 'both';

    /* ── 빈칸 그리기 ── */
    const boxes = (info, m, fill) => {
      const cho = [...T.chosung(info.answer)], ans = [...info.answer.replace(/[^\p{L}\p{N}\s]/gu, '')];
      let h = '<span class="bx">';
      cho.forEach((c, i) => {
        if (c === ' ') { h += '<u class="gap"></u>'; return; }
        h += `<i>${esc(fill ? (ans[i] === ' ' ? '' : ans[i] || '') : (hasCho(m) ? c : ''))}</i>`;
      });
      return h + '</span>';
    };
    function field(k, m) {            // 학습지의 쓰는 자리 (번호 제외)
      const info = infos[k];
      if (hasLen(m)) return boxes(info, m, false);
      return `<i class="ul"></i>${hasCho(m) ? `<em class="ch">${esc(T.chosung(info.answer))}</em>` : ''}`;
    }
    function blankHtml(k) {
      const info = infos[k], m = mode(k), no = `<b class="pn">${k + 1}</b>`;
      let inner;
      if (P.kind === 'key') inner = `<b class="an">${esc(info.answer)}</b>`;
      else if (P.split) inner = '<i class="ul short"></i>';
      else inner = field(k, m);
      return `${esc(info.lead)}<span class="pb ${hasCho(m) && !hasLen(m) && P.kind !== 'key' && !P.split ? 'hc' : ''}">${no}${inner}</span>${esc(info.trail)}`;
    }
    function passageHtml() {
      let html = '', skipTo = -1;
      for (const tk of parsed.tokens) {
        if (skipTo >= 0) { if (tk.type === 'word' && tk.i === skipTo) skipTo = -1; continue; }
        if (tk.type === 'space' || tk.type === 'punct') { html += esc(tk.text); continue; }
        if (!startOf.has(tk.i)) { html += esc(tk.raw); continue; }
        const k = startOf.get(tk.i), b = q.blanks[k];
        if (b.e > b.s) skipTo = b.e;
        html += blankHtml(k);
      }
      return html;
    }
    const hintText = (k) => {
      const m = mode(k), info = infos[k], a = [];
      if (hasLen(m)) a.push('글자 수 ' + T.charCount(info.answer));
      if (hasCho(m)) a.push('초성 ' + T.chosung(info.answer));
      return a.length ? a.join(' + ') : '없음';
    };

    function sheetHtml() {
      const key = P.kind === 'key';
      const modes = q.blanks.map((b, k) => (infos[k] ? mode(k) : 'none'));
      const anyHint = modes.some((m) => m !== 'none'), anyNone = modes.some((m) => m === 'none');
      const legend = [];
      if (!key) {
        if (modes.some(hasLen)) legend.push('□ 한 칸에 한 글자');
        if (modes.some(hasCho)) legend.push('ㄱㄴ 초성(첫 자음)');
        if (anyHint && anyNone) legend.push('힌트가 없는 빈칸은 밑줄만');
      }
      const head = `<header class="ph"><div class="ph-t"><p class="ph-eyebrow">LISTENFILL · 듣기 빈칸 ${key ? '답안지' : '학습지'}</p><h1>${esc(q.title || '(제목 없음)')}</h1></div>
        ${key ? '<span class="ph-label">교사용 답안</span>' : P.name ? '<div class="ph-who"><span>반<i style="width:12mm"></i></span><span>이름<i style="width:26mm"></i></span></div>' : ''}</header>`;
      const intro = `<div class="ph-intro"><span>${key ? '채점 기준: 띄어쓰기와 문장부호는 무시합니다. 굵은 글씨와 밑줄이 정답입니다.' : '음원을 듣고 빈칸에 알맞은 말을 쓰세요. 문장부호는 쓰지 않아도 됩니다.'}</span>${!key && P.name ? '<span class="nb">날짜<i style="width:18mm"></i></span>' : ''}</div>
        ${legend.length ? `<div class="ph-legend"><span class="chip">힌트</span><span>${esc(legend.join(' · '))}</span></div>` : ''}`;
      const body = `<p class="psg ${anyHint && !key && !P.split ? 'roomy' : ''}">${passageHtml()}</p>`;
      let extra = '';
      if (!key && P.split) {
        extra = `<section class="pa"><h2>답 쓰기</h2><div class="pa-grid">${q.blanks.map((b, k) => (infos[k] ? `<div class="pa-row"><b class="pn">${k + 1}</b><span class="pb ${hasCho(mode(k)) && !hasLen(mode(k)) ? 'hc' : ''}">${field(k, mode(k))}</span></div>` : '')).join('')}</div></section>`;
      }
      if (key) {
        extra = `<section class="pa"><h2>정답표</h2><table class="pt"><thead><tr><th style="width:12mm">번호</th><th>정답</th><th>힌트(학습지)</th><th>함께 인정하는 답</th></tr></thead><tbody>${q.blanks.map((b, k) => {
          if (!infos[k]) return '';
          const alts = T.answerList(infos[k].answer, b.alts).slice(1);
          return `<tr><td>${num(k + 1)}</td><td><b>${esc(infos[k].answer)}</b></td><td>${esc(hintText(k))}</td><td>${alts.length ? esc(alts.join(' · ')) : '–'}</td></tr>`;
        }).join('')}</tbody></table></section>`;
      } else if (P.memo) {
        extra += '<section class="pm"><h2>메모</h2><div></div><div></div><div></div><div></div></section>';
      }
      const url = studentUrl(id);
      const foot = key ? '<footer class="pf"><span>교사용 · 학생에게 배부하지 마세요</span></footer>'
        : P.qr ? `<footer class="pf has-qr">${qrSvg(url)}<div class="pf-t"><b>휴대폰으로 풀기</b><br>QR을 찍거나 ${esc(url.replace(/^https?:\/\//, ''))} 에 접속하세요.</div></footer>` : '<footer class="pf"></footer>';
      return head + intro + body + extra + foot;
    }

    /* ── 화면 ── */
    const blankRows = q.blanks.map((b, k) => (infos[k] ? `<li><b>${num(k + 1)}</b><span class="a">${esc(infos[k].answer)}</span>
      <select data-o="${k}" aria-label="${k + 1}번 빈칸 힌트">${Object.entries(OVER).map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></li>` : '')).join('');
    $app.innerHTML = `<header class="t-head pr-hide"><div class="in"><a class="logo" href="#/"><span>ListenFill</span></a>
        <nav><a href="#/">내 퀴즈</a><a href="#/edit/${esc(id)}">고치기</a></nav><span class="pill">교사 모드</span></div></header>
      <main class="pr">
        <aside class="pr-panel pr-hide">
          <p class="crumb">내 퀴즈 / 인쇄</p><h1>인쇄하기</h1>
          <div class="pgrp"><b>종류</b><div class="seg" id="prKind"><button type="button" data-v="sheet">학생 학습지</button><button type="button" data-v="key">교사 답안지</button></div></div>
          <div class="pgrp"><b>힌트</b><label class="chk"><input type="checkbox" id="prLen"><span>글자 수<small>□ 칸으로 글자 수를 보여 줘요</small></span></label>
            <label class="chk"><input type="checkbox" id="prCho"><span>초성<small>밑줄 아래에 첫 자음을 작게 써요. 둘 다 켜면 □ 안에 초성이 들어가요</small></span></label></div>
          <div class="pgrp"><b>빈칸별 예외</b><p class="help">위 설정과 다르게 하고 싶은 빈칸만 바꾸세요.</p><ul class="po" id="prOver">${blankRows}</ul></div>
          <div class="pgrp"><b>꾸미기</b>
            <label class="chk"><input type="checkbox" id="prName"><span>반·이름·날짜 칸</span></label>
            <label class="chk"><input type="checkbox" id="prQr"><span>QR 코드<small>학생용 링크로 연결돼요</small></span></label>
            <label class="chk"><input type="checkbox" id="prMemo"><span>메모 줄</span></label>
            <label class="chk"><input type="checkbox" id="prSplit"><span>답 칸 따로<small>본문에는 번호만, 아래에 답 쓰는 칸을 모아요</small></span></label>
            <div class="row2" style="margin-top:8px"><span class="help" style="margin:0">글자 크기</span><div class="seg" id="prSize"><button type="button" data-v="m">보통</button><button type="button" data-v="l">크게</button></div></div></div>
          <button type="button" class="btn primary pr-go" id="prGo">인쇄하기 / PDF로 저장</button>
          <p class="help">인쇄 창에서 ‘머리글 및 바닥글’은 끄고, 용지는 A4, 색상은 흑백으로 두면 가장 깔끔해요. PDF로 저장하려면 대상을 ‘PDF로 저장’으로 고르세요.</p>
          <p class="help">QR은 지금은 이 브라우저에서만 열려요. 서버를 연결하면 어느 기기에서든 열립니다.</p>
        </aside>
        <section class="pr-stage"><article class="sheet" id="sheet"></article></section>
      </main>`;
    const $ = (s) => $app.querySelector(s);
    const pageStyle = document.createElement('style');
    const title = String(q.title || '').replace(/["\\\n\r]/g, ' ');
    pageStyle.textContent = `@page { size: A4; margin: 15mm; @bottom-right { content: counter(page) " / " counter(pages); font: 9pt Pretendard, sans-serif; color: #444; } @top-left { content: "${title}"; font: 8pt Pretendard, sans-serif; color: #444; } }
      @page :first { @top-left { content: none; } }`;
    document.head.appendChild(pageStyle);

    const sync = () => {
      $('#sheet').innerHTML = sheetHtml();
      $('#sheet').style.fontSize = SIZES[P.size]; $('#sheet').className = 'sheet' + (P.kind === 'key' ? ' is-key' : '');
      $app.querySelectorAll('#prKind button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === P.kind)));
      $app.querySelectorAll('#prSize button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === P.size)));
      $('#prLen').checked = P.len; $('#prCho').checked = P.cho; $('#prName').checked = P.name; $('#prQr').checked = P.qr; $('#prMemo').checked = P.memo; $('#prSplit').checked = P.split;
      $app.querySelectorAll('[data-o]').forEach((s) => { s.value = P.over[+s.dataset.o] || 'auto'; });
      const key = P.kind === 'key';
      ['prName', 'prQr', 'prMemo', 'prSplit'].forEach((i) => { $('#' + i).disabled = key; });
      fit();
    };
    const fit = () => {   // 좁은 화면에서는 A4를 줄여서 보여 준다 (인쇄에는 영향 없음)
      const stage = $('.pr-stage'); if (!stage) return;
      const w = stage.clientWidth - 32, need = 794;
      $('#sheet').style.zoom = w > 0 && w < need ? String(Math.max(0.4, w / need)) : '';
    };
    $app.addEventListener('click', onClick);
    $app.addEventListener('change', onChange);
    function onClick(e) {
      const k = e.target.closest('#prKind button'); if (k) { P.kind = k.dataset.v; save(); return sync(); }
      const s = e.target.closest('#prSize button'); if (s) { P.size = s.dataset.v; save(); return sync(); }
      if (e.target.closest('#prGo')) window.print();
    }
    function onChange(e) {
      const t = e.target;
      if (t.id === 'prLen') P.len = t.checked; else if (t.id === 'prCho') P.cho = t.checked;
      else if (t.id === 'prName') P.name = t.checked; else if (t.id === 'prQr') P.qr = t.checked;
      else if (t.id === 'prMemo') P.memo = t.checked; else if (t.id === 'prSplit') P.split = t.checked;
      else if (t.dataset.o != null) P.over[+t.dataset.o] = t.value;
      else return;
      save(); sync();
    }
    window.addEventListener('resize', fit);
    const cleanup = () => {
      if (location.hash.indexOf('#/print/') === 0) return;
      window.removeEventListener('hashchange', cleanup); window.removeEventListener('resize', fit);
      $app.removeEventListener('click', onClick); $app.removeEventListener('change', onChange);
      pageStyle.remove();
    };
    window.addEventListener('hashchange', cleanup);
    sync();
  }

  NS.print = { view, studentUrl };
})(window);
