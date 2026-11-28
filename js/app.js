/* app.js — 화면과 이동. 1단계: 퀴즈 목록 · 만들기 · 학생 풀이(미리보기 포함)
 * 주소(해시): #/ 목록, #/new 새로 만들기, #/edit/ID 고치기, #/q/ID 학생 풀이, #/preview 미리보기 */
(function () {
  'use strict';
  const { text: T, store, i18n } = window.LF;
  const $app = document.getElementById('app');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CIRC = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳';
  const num = (n) => CIRC[n - 1] || String(n);
  const LOGO = '<svg width="26" height="26" viewBox="0 0 30 30" aria-hidden="true"><rect width="30" height="30" rx="8" fill="#FFC83D"/><path d="M8 18v-6M12 21V9M16 17v-4M20 19v-8" stroke="#1B2A4A" stroke-width="2.2" stroke-linecap="round"/><path d="M8 24h14" stroke="#1B2A4A" stroke-width="2.2" stroke-linecap="round"/></svg>';
  const BULB = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#1B2A4A" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.8V16h5v-.3c0-.7.4-1.4 1-1.8A6 6 0 0 0 12 3z"/></svg>';

  const S = { q: null, keep: false, stu: null, toastTimer: 0 };

  function toast(msg) {
    document.querySelectorAll('.toast').forEach((n) => n.remove());
    const t = document.createElement('div');
    t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t);
    clearTimeout(S.toastTimer);
    S.toastTimer = setTimeout(() => t.remove(), 2600);
  }

  const blankQuiz = () => ({ title: '', text: '', blanks: [], hintDefault: 'len', hintMode: 'tap', selfCheck: false, pin: '', audioUrl: '', tts: false, cues: null });

  /* ───────── 교사 공통 머리글 ───────── */
  function teacherHead(active) {
    return `<header class="t-head"><div class="in">
      <a class="logo" href="#/">${LOGO}<span>ListenFill</span></a>
      <nav><a href="#/" ${active === 'list' ? 'aria-current="page"' : ''}>내 퀴즈</a><a href="#/new" ${active === 'new' ? 'aria-current="page"' : ''}>만들기</a></nav>
      <span class="pill">교사 모드</span></div></header>`;
  }

  /* ───────── 내 퀴즈 ───────── */
  async function viewList() {
    const items = await store.list();
    $app.innerHTML = `${teacherHead('list')}<main class="t-main">
      <div class="t-title"><div><p class="crumb">내 퀴즈</p><h1>내 퀴즈</h1></div>
        <div class="actions"><a class="btn primary" href="#/new" style="display:grid;place-items:center;text-decoration:none">새 퀴즈 만들기</a></div></div>
      ${items.length ? `<ul class="list">${items.map((q) => `<li><div class="tt">${esc(q.title || '(제목 없음)')}<small>빈칸 ${q.blanks}개 · ${new Date(q.updated).toLocaleDateString('ko-KR')}</small></div>
        <a class="btn small" href="#/class/${q.id}" style="text-decoration:none;display:grid;place-items:center">수업 모드</a>
        <a class="btn small" href="#/print/${q.id}" style="text-decoration:none;display:grid;place-items:center">인쇄</a>
        <a class="btn small" href="#/q/${q.id}" style="text-decoration:none;display:grid;place-items:center">학생 화면</a>
        <a class="btn small" href="#/edit/${q.id}" style="text-decoration:none;display:grid;place-items:center">고치기</a>
        <button class="btn small danger" data-del="${q.id}">삭제</button></li>`).join('')}</ul>`
        : '<p class="empty">아직 만든 퀴즈가 없어요. 위의 “새 퀴즈 만들기”로 시작해 보세요.</p>'}
      <p class="note">지금 버전은 이 브라우저에만 저장돼요. 서버를 연결하면 어느 기기에서든 열 수 있는 짧은 링크가 만들어집니다.</p></main>`;
    $app.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
      if (confirm('이 퀴즈를 삭제할까요? 되돌릴 수 없어요.')) { await store.remove(b.dataset.del); viewList(); }
    }));
  }

  /* ───────── 만들기 · 고치기 ───────── */
  const HINT_KIND = { none: '없음', len: '글자 수', cho: '초성' };
  const levelOfBlank = (q, b) => ({ none: 0, len: 1, cho: 2 }[b.hint && b.hint !== 'default' ? b.hint : q.hintDefault] || 0);

  async function viewEdit(id) {
    if (S.keep && S.q && (S.q.id || '') === (id || '')) { /* 미리보기에서 돌아옴: 작성 중이던 내용 유지 */ }
    else if (id) S.q = await store.getFull(id) || blankQuiz();
    else S.q = blankQuiz();
    S.keep = false;
    const q = S.q;
    let parsed = T.parse(q.text);
    let anchor = -1;

    $app.innerHTML = `${teacherHead(id ? '' : 'new')}<main class="t-main">
      <div class="t-title"><div><p class="crumb">내 퀴즈 / ${id ? '고치기' : '새 퀴즈'}</p><h1>듣기 빈칸 퀴즈 ${id ? '고치기' : '만들기'}</h1></div>
        <div class="actions"><button class="btn" id="bPrev">학생 화면 미리보기</button><button class="btn primary" id="bSave">저장하고 링크 만들기</button></div></div>
      <div class="grid"><div>
        <section class="card"><label class="field">퀴즈 이름<input type="text" id="fTitle" maxlength="80" placeholder="예: 3급 1과 · 공원 듣기"></label>
          <label class="field">지문 (들려줄 내용)<small>문장부호는 그대로 붙여 넣어도 돼요. 학생 화면에서는 밑줄 뒤에 그대로 보입니다.</small>
          <textarea id="fText" placeholder="여기에 지문을 붙여 넣으세요."></textarea></label></section>
        <section class="card"><h2>음원 · 불러오기</h2>
          <p class="help">음원은 이 사이트에 저장되지 않아요. 수업 때 내 기기에서 올려 재생하거나, 학생에게는 링크만 알려 줄 수 있어요.</p>
          <label class="field">음원 링크 (선택)<small>내가 만들었거나 사용 허락을 받은 음원만 링크해 주세요. mp3 등 소리 파일의 직접 주소와 유튜브 링크는 이 화면 안에서 재생·제어되고(유튜브는 영상이 함께 보여요), 그 밖의 링크는 새 창으로 열려요.</small>
            <input type="text" id="fAudio" placeholder="https://" inputmode="url" autocomplete="off"></label>
          <div class="row2"><label class="btn small" style="display:inline-grid;place-items:center">자막(SRT)·텍스트 불러오기<input type="file" id="fImport" accept=".srt,.txt,text/plain" hidden></label>
            <span class="help" id="cueNote" style="margin:0"></span></div>
          <label class="radio" style="margin-top:10px"><input type="checkbox" id="fTts">학생 화면에서 내장 음성(기기 음성)으로 듣기 허용</label>
          <p class="help" style="margin:0 0 0 26px">음원이 없을 때만 쓰는 보조 기능이에요. 학생 화면에서는 음원이 있으면 이 버튼이 꺼져요. 켜면 학생 기기에 지문 전체가 전달되어 개발자 도구로 정답을 볼 수 있고, 음질은 기기마다 달라요.</p>
          <button type="button" class="btn small" id="aiOpen" style="margin-top:12px">음원을 글로 바꾸고 싶다면 (무료 AI 사용) →</button>
          <dialog class="aidlg" id="aiDlg"><h3>AI로 지문 만들기 (무료)</h3>
            <p class="help" style="margin:0">Gemini를 새 창에서 열고, 아래 요청 문구를 복사해 붙여 넣어요. 나온 글은 꼭 확인해서 고쳐 주세요. 틀릴 수 있어요.</p>
            <div class="aicards">
              <div class="aicard"><b>PDF에서 읽어오기</b><span>PDF를 올리고 듣기 대본만 뽑아요.</span>
                <button type="button" class="btn small" data-copy="pdf">요청 문구 복사</button></div>
              <div class="aicard"><b>음원에서 지문 추출하기</b><span>음원을 올리고 들리는 말을 글로 받아요.</span>
                <div class="row2"><button type="button" class="btn small" data-copy="p1">글만 받기</button>
                  <button type="button" class="btn small" data-copy="p2">시간 포함(SRT)</button></div></div>
            </div>
            <textarea id="aiPrompt" readonly aria-label="요청 문구"></textarea>
            <div class="row2" style="justify-content:space-between;margin-top:12px"><a class="btn primary small" href="https://gemini.google.com/app" target="_blank" rel="noopener noreferrer" style="text-decoration:none;display:inline-grid;place-items:center">Gemini 열기</a>
              <button type="button" class="btn small" id="aiClose">닫기</button></div>
            <p class="help" style="margin:10px 0 0">내 계정으로 쓰는 외부 서비스예요. 올린 파일은 그 회사로 전달되니 저작권과 학교 규정을 확인해 주세요. 시간 정보(SRT)는 정확하지 않을 수 있어요.</p></dialog></section>
        <section class="card"><h2>빈칸 선택 <span class="pill" id="cnt"></span></h2>
          <p class="help">단어를 누르면 빈칸이 됩니다. Shift를 누른 채 누르면 앞서 누른 단어부터 여기까지 한 번에 고를 수 있어요. 문장부호는 자동으로 빠져요.</p>
          <div class="passage" id="passage"></div></section></div>
      <aside><section class="card"><h2>빈칸 목록</h2><ul class="bl" id="bl"></ul>
          <p class="help" style="margin-top:12px">정답이 여러 개면 “가족|식구”처럼 | 로 구분해서 적어요.</p></section>
        <section class="card set"><div><p class="lbl">힌트 기본값</p><div class="seg" id="hdef" role="group" aria-label="힌트 기본값">
            ${['none', 'len', 'cho'].map((k) => `<button type="button" data-k="${k}" aria-pressed="${q.hintDefault === k}">${HINT_KIND[k]}</button>`).join('')}</div>
          <p class="help" style="margin:8px 0 0">글자 수는 □, 초성은 글자 수 다음 단계로 열려요.</p></div>
          <div><p class="lbl">학생 화면에서 힌트</p>
            ${[['tap', '학생이 눌러서 한 단계씩 열기'], ['show', '처음부터 보이기'], ['lock', '힌트 잠금']].map(([v, l]) => `<label class="radio"><input type="radio" name="hm" value="${v}" ${q.hintMode === v ? 'checked' : ''}>${l}</label>`).join('')}</div>
          <label class="radio"><input type="checkbox" id="fSelf" ${q.selfCheck ? 'checked' : ''}>학생이 채점 후 정답을 볼 수 있게 하기</label>
          <label class="field" style="margin:0">교사 PIN<small>서버를 연결하면 같은 링크에서 정답을 보고 고칠 때 필요해요. 지금은 저장만 됩니다.</small>
            <input type="password" id="fPin" inputmode="numeric" maxlength="12" autocomplete="off"></label></section>
        <section class="card" id="share" hidden></section></aside></div></main>`;

    const $ = (s) => $app.querySelector(s);
    $('#fTitle').value = q.title; $('#fText').value = q.text; $('#fPin').value = q.pin || '';
    $('#fAudio').value = q.audioUrl || ''; $('#fTts').checked = !!q.tts;

    function drawPassage() {
      if (!parsed.words.length) { $('#passage').innerHTML = '<span class="empty">지문을 입력하면 여기에 단어가 나타나요.</span>'; return; }
      const inBlank = (i) => q.blanks.findIndex((b) => i >= b.s && i <= b.e);
      $('#passage').innerHTML = parsed.tokens.map((t) => {
        if (t.type !== 'word') return esc(t.text);
        const k = inBlank(t.i);
        const mark = k >= 0 ? `<sup>${k + 1}</sup>` : '';
        return `${esc(t.lead)}<button type="button" class="w ${k >= 0 ? 'on' : ''}" data-i="${t.i}" aria-pressed="${k >= 0}">${mark}${esc(t.core)}</button>${esc(t.trail)}`;
      }).join('');
    }
    function drawBlanks() {
      $('#cnt').textContent = `빈칸 ${q.blanks.length}개`;
      $('#bl').innerHTML = q.blanks.length ? q.blanks.map((b, n) => {
        const info = T.blankInfo(parsed, b); if (!info) return '';
        const lv = levelOfBlank(q, b);
        const prev = lv === 0 ? '힌트 없음' : lv === 1 ? T.lenHint(info.answer) : T.lenHint(info.answer) + ' → ' + T.chosung(info.answer);
        return `<li data-n="${n}"><div class="row"><span class="no">${n + 1}</span><span class="wd">${esc(info.answer)}</span>
          <select aria-label="${n + 1}번 힌트">${['default', 'none', 'len', 'cho'].map((k) => `<option value="${k}" ${((b.hint || 'default') === k) ? 'selected' : ''}>${k === 'default' ? '기본값' : HINT_KIND[k]}</option>`).join('')}</select></div>
          <div class="hint" style="margin-top:4px">${esc(prev)}</div>
          <input class="alts" type="text" placeholder="추가 정답 (예: 식구|친척)" aria-label="${n + 1}번 추가 정답" value="${esc(b.alts || '')}"></li>`;
      }).join('') : '<li class="empty" style="border:0">지문에서 단어를 눌러 빈칸을 만드세요.</li>';
    }
    const redraw = () => { drawPassage(); drawBlanks(); };

    const PROMPTS = {
      pdf: '첨부한 PDF에서 학생들이 듣게 되는 듣기 대본(지문)만 골라서 한 문장씩 줄을 바꿔 그대로 옮겨 적어 줘. 문제 번호, 보기, 해설, 쪽 번호, 머리말은 빼고, 문장부호는 그대로 둬. 읽기 어려운 부분은 [?]로 표시해 줘.',
      p1: '첨부한 한국어 음원을 한 문장씩 줄을 바꿔서 그대로 받아 적어 줘. 문장부호(마침표, 쉼표, 물음표)를 넣고, 화자 표시나 설명은 쓰지 마. 확실하지 않게 들리는 부분은 [?]로 표시해 줘.',
      p2: '첨부한 한국어 음원을 SRT 자막 형식으로 받아 적어 줘. 한 문장을 자막 하나로 하고, 각 자막에 시작·끝 시간(00:00:00,000 --> 00:00:00,000)을 넣어 줘. 문장부호를 넣고, 설명은 쓰지 마.',
    };
    $('#aiPrompt').value = PROMPTS.pdf;
    $('#aiOpen').addEventListener('click', () => $('#aiDlg').showModal());
    $('#aiClose').addEventListener('click', () => $('#aiDlg').close());
    $('#aiDlg').addEventListener('click', (e) => { if (e.target.id === 'aiDlg') e.target.close(); });
    $app.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
      const t = PROMPTS[b.dataset.copy]; $('#aiPrompt').value = t;
      try { await navigator.clipboard.writeText(t); toast('요청 문구를 복사했어요.'); }
      catch (e) { $('#aiPrompt').select(); toast('문구를 선택했어요. 복사해 주세요.'); }
    }));
    const cueNote = () => { $('#cueNote').textContent = q.cues ? `문장별 시간 ${q.cues.length}개가 연결돼 있어요 (수업 모드에서 문장 단위 재생).` : ''; };
    $('#fAudio').addEventListener('input', (e) => { q.audioUrl = e.target.value.trim(); });
    $('#fTts').addEventListener('change', (e) => { q.tts = e.target.checked; });
    $('#fImport').addEventListener('change', async (e) => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      if (f.size > 1024 * 1024) return toast('파일이 너무 커요. 1MB 이하만 불러올 수 있어요.');
      const raw = (await f.text()).replace(/^\uFEFF/, '');
      const cues = /-->/.test(raw) ? T.parseSrt(raw) : [];
      const txt = cues.length ? cues.map((c) => c.t).join('\n') : raw.trim();
      if (!txt) return toast('불러올 내용이 없어요.');
      if (q.text.trim() && !confirm('지금 입력된 지문을 불러온 내용으로 바꿀까요?')) return;
      q.text = txt; q.cues = cues.length ? cues.map((c) => ({ s: c.s, e: c.e })) : null;
      $('#fText').value = txt; q.blanks = []; parsed = T.parse(txt); anchor = -1; redraw(); cueNote();
      toast(cues.length ? `자막 ${cues.length}개를 불러왔어요. 빈칸을 골라 주세요.` : '텍스트를 불러왔어요. 빈칸을 골라 주세요.');
    });
    $('#fText').addEventListener('input', (e) => {
      const np = T.parse(e.target.value);
      if (q.cues && T.lines(e.target.value).length !== q.cues.length) { q.cues = null; cueNote(); }
      q.blanks = T.reconcile(parsed, np, q.blanks);
      parsed = np; q.text = e.target.value; anchor = -1; redraw();
    });
    $('#fTitle').addEventListener('input', (e) => { q.title = e.target.value; });
    $('#fPin').addEventListener('input', (e) => { q.pin = e.target.value; });
    $('#fSelf').addEventListener('change', (e) => { q.selfCheck = e.target.checked; });
    $app.querySelectorAll('input[name=hm]').forEach((r) => r.addEventListener('change', () => { q.hintMode = r.value; }));
    $('#hdef').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      q.hintDefault = b.dataset.k;
      $('#hdef').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      drawBlanks();
    });
    $('#passage').addEventListener('click', (e) => {
      const btn = e.target.closest('.w'); if (!btn) return;
      const i = +btn.dataset.i;
      const has = (x) => q.blanks.some((b) => x >= b.s && x <= b.e);
      if (e.shiftKey && anchor >= 0) {
        const [a, z] = anchor < i ? [anchor, i] : [i, anchor];
        let allOn = true;
        for (let x = a; x <= z; x++) if (!has(x)) allOn = false;
        q.blanks = q.blanks.filter((b) => b.e < a || b.s > z);
        if (!allOn) for (let x = a; x <= z; x++) q.blanks.push({ s: x, e: x, hint: 'default', alts: '' });
      } else if (has(i)) q.blanks = q.blanks.filter((b) => !(i >= b.s && i <= b.e));
      else q.blanks.push({ s: i, e: i, hint: 'default', alts: '' });
      q.blanks.sort((a, b) => a.s - b.s);
      anchor = i; redraw();
    });
    $('#bl').addEventListener('change', (e) => {
      const li = e.target.closest('li[data-n]'); if (!li || e.target.tagName !== 'SELECT') return;
      q.blanks[+li.dataset.n].hint = e.target.value; drawBlanks();
    });
    $('#bl').addEventListener('input', (e) => {
      const li = e.target.closest('li[data-n]'); if (!li || !e.target.classList.contains('alts')) return;
      q.blanks[+li.dataset.n].alts = e.target.value;
    });

    const problem = () => {
      if (!q.title.trim()) return '퀴즈 이름을 입력해 주세요.';
      if (!parsed.words.length) return '지문을 입력해 주세요.';
      if (!q.blanks.length) return '빈칸을 하나 이상 골라 주세요.';
      return '';
    };
    $('#bPrev').addEventListener('click', async () => {
      if (!parsed.words.length) return toast('지문을 먼저 입력해 주세요.');
      if (!q.blanks.length) return toast('빈칸을 하나 이상 골라 주세요.');
      await store.save(Object.assign({}, q, { id: '_draft' }));
      S.keep = true; location.hash = '#/preview';
    });
    $('#bSave').addEventListener('click', async () => {
      const p = problem(); if (p) return toast(p);
      const saved = await store.save(q);
      q.id = saved;
      const url = location.href.split('#')[0] + '#/q/' + saved;
      const box = $('#share'); box.hidden = false;
      box.innerHTML = `<h2>학생용 링크</h2><div class="link-box"><input type="text" readonly value="${esc(url)}" aria-label="학생용 링크"><button class="btn primary" id="bCopy" type="button">복사</button></div>
        <p style="margin:12px 0 0;display:flex;gap:8px;flex-wrap:wrap"><a class="btn small" href="#/class/${esc(saved)}" style="text-decoration:none;display:inline-grid;place-items:center">수업 모드 열기</a>
          <a class="btn small" href="#/print/${esc(saved)}" style="text-decoration:none;display:inline-grid;place-items:center">학습지·답안지 인쇄</a></p>
        <p class="note">지금은 이 브라우저에서만 열려요. 서버를 연결하면 짧은 링크(예: /q/${esc(saved)})로 어느 기기에서든 열립니다.</p>`;
      $('#bCopy').addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(url); toast('링크를 복사했어요.'); }
        catch (e) { $('#share input').select(); toast('링크를 선택했어요. 복사해 주세요.'); }
      });
      history.replaceState(null, '', '#/edit/' + saved);
      toast('저장했어요.');
    });
    redraw(); cueNote();
  }

  /* ───────── 학생 풀이 ───────── */
  async function viewStudent(id, preview) {
    const view = await store.get(id);
    if (!view) {
      $app.innerHTML = `<div class="s-wrap"><div class="s-empty"><p>${esc(i18n.t('notFound'))}</p></div></div>`;
      return;
    }
    if (S.stu && S.stu.player) S.stu.player.destroy();
    const player = window.LF.player.create();
    if (view.ttsText) player.setSegments(T.segmentsFor(view.ttsText, view.cues).segs, view.cues);
    else if (view.cues) player.setSegments(view.cues.map(() => ''), view.cues);
    if (window.LF.player.youtubeId(view.audioUrl)) player.loadYoutube(window.LF.player.youtubeId(view.audioUrl));
    else if (window.LF.player.isAudioUrl(view.audioUrl)) player.loadUrl(view.audioUrl);
    S.stu = { player, offBar: null, id, preview, view, vals: view.blanks.map(() => ''), open: view.blanks.map((b) => (view.hintMode === 'show' ? b.level : 0)), res: null, name: '' };
    drawStudent();
  }

  function drawStudent() {
    const st = S.stu, v = st.view, t = i18n.t;
    if (st.offBar) { st.offBar(); st.offBar = null; }
    // 줄 단위 강조: 자막 시간(cues)이 있고 줄 수가 같을 때만. 문장은 빈칸 상태 그대로 감싸 정답은 드러나지 않는다
    let body = '', nLine = 0, open = false, has = false;
    const wrap = !!v.cues;
    const openLine = () => { if (wrap && !open) { body += `<span class="sl" data-seg="${nLine}">`; open = true; has = false; } };
    const closeLine = () => { if (open) { body += '</span>'; open = false; if (has) nLine++; } };
    for (const part of v.parts) {
      if (part.t === 'text') {
        if (!wrap) { body += esc(part.v); continue; }
        part.v.split(/(\n)/).forEach((seg) => {
          if (seg === '\n') { closeLine(); body += '\n'; return; }
          if (seg === '') return;
          if (seg.trim()) { openLine(); has = true; } else if (!open) { body += esc(seg); return; }
          body += esc(seg);
        });
        continue;
      }
      openLine(); has = true;
      const k = part.k, b = v.blanks[k];
      const o = st.open[k], r = st.res && st.res[k];
      const line = o >= 2 ? b.cho : o === 1 ? b.len : '';
      const canOpen = v.hintMode === 'tap' && b.level > o && !st.res;
      body += `${esc(b.lead)}<span class="bk ${r ? (r.ok ? 'ok' : 'ng') : ''}" data-k="${k}"><span class="top"><b>${num(b.n)}</b>
        <input type="text" value="${esc(st.vals[k])}" aria-label="${esc(t('blank'))} ${b.n}" autocomplete="off" autocapitalize="off" spellcheck="false" ${st.res ? 'readonly' : ''}>
        ${v.hintMode === 'tap' && b.level > 0 ? `<button type="button" class="hbtn" data-h="${k}" ${canOpen ? '' : 'disabled'} aria-label="${esc(t('hint'))} ${b.n}" title="${esc(o === 0 ? t('hint') : o === 1 ? t('hintLen') : t('hintCho'))}">${BULB}</button>` : ''}</span>
        <span class="hintline" aria-live="polite">${esc(line)}</span>${r && !r.ok && r.answer ? `<span class="ans">${esc(r.answer)}</span>` : ''}</span>${esc(b.trail)}`;
    }
    closeLine();
    const hlOk = wrap && nLine === v.cues.length;
    const filled = st.vals.filter((x) => x.trim()).length, total = v.blanks.length;
    const score = st.res ? st.res.filter((r) => r.ok).length : 0;
    const html = `${st.preview ? `<div class="t-head"><div class="in" style="height:44px"><span style="font-size:13px">미리보기 · 학생에게 이렇게 보여요</span><a class="pill" style="margin-left:auto;text-decoration:none" href="#/${S.q && S.q.id ? 'edit/' + S.q.id : 'new'}">편집으로 돌아가기</a></div></div>` : ''}
      <div class="s-wrap"><header class="s-head"><div class="s-top"><span class="logo">${LOGO}<span>ListenFill</span></span><span class="pill">${esc(t('student'))}</span>
        <select class="lang" aria-label="${esc(t('lang'))}">${i18n.LANGS.map((l) => `<option value="${l.code}" ${l.code === i18n.lang ? 'selected' : ''}>${l.label}</option>`).join('')}</select></div>
        <h1>${esc(v.title)}</h1><p>${esc(t('instr'))}<br>${esc(t('punct'))}</p>
        <label class="s-name">${esc(t('name'))}<input type="text" id="sName" value="${esc(st.name)}" autocomplete="name"></label></header>
      <div class="s-audio" id="sAudio"></div>
      <section class="s-body">${body}</section>
      <footer class="s-foot"><div class="prog"><span>${esc(t('progress'))}</span><span class="bar"><i style="width:${total ? (filled / total) * 100 : 0}%"></i></span><b>${filled} / ${total}</b></div>
        ${st.res ? `<div class="result"><span class="sc">${score} / ${total}</span><span>${esc(score === total ? t('correct') : t('wrong'))}</span></div><button type="button" class="btn primary" id="sRetry">${esc(t('retry'))}</button>`
          : `<button type="button" class="btn primary" id="sCheck">${esc(t('check'))}</button>`}</footer></div>`;
    // 유튜브 영상은 DOM에서 떼었다 붙이면 처음부터 다시 로드되므로, 음원 칸(#sAudio)은 그대로 두고 나머지만 바꾼다
    const oldWrap = $app.querySelector('.s-wrap');
    if (st.keepAudio && oldWrap && oldWrap.querySelector('#sAudio')) {
      const tmp = document.createElement('div'); tmp.innerHTML = html;
      const nw = tmp.querySelector('.s-wrap');
      ['.s-head', '.s-body', '.s-foot'].forEach((sel) => oldWrap.querySelector(sel).replaceWith(nw.querySelector(sel)));
    } else $app.innerHTML = html;
    st.keepAudio = true;
    const $ = (s) => $app.querySelector(s);
    st.offBar = window.LF.ui.mountBar($('#sAudio'), st.player, { tr: t, full: false, audioUrl: v.audioUrl, ttsAllowed: !!v.ttsText });
    if (st.offHL) { st.offHL(); st.offHL = null; }
    if (hlOk) {
      const mark = () => { const Sx = st.player.S, on = (Sx.mode === 'audio' || Sx.mode === 'yt') && (Sx.playing || Sx.time > 0);
        $app.querySelectorAll('.sl').forEach((d) => d.classList.toggle('cur', on && +d.dataset.seg === Sx.cur)); };
      st.offHL = st.player.on(mark); mark();
    }
    $('.lang').addEventListener('change', (e) => { i18n.set(e.target.value); drawStudent(); });
    $('#sName').addEventListener('input', (e) => { st.name = e.target.value; });
    $app.querySelectorAll('.bk input').forEach((inp) => inp.addEventListener('input', () => {
      const k = +inp.closest('.bk').dataset.k; st.vals[k] = inp.value;
      const f = st.vals.filter((x) => x.trim()).length;
      $('.prog b').textContent = `${f} / ${total}`; $('.prog .bar i').style.width = (total ? (f / total) * 100 : 0) + '%';
    }));
    $app.querySelectorAll('[data-h]').forEach((b) => b.addEventListener('click', () => {
      const k = +b.dataset.h; if (st.open[k] < v.blanks[k].level) st.open[k]++;
      drawStudent();
      const again = $app.querySelector(`.bk[data-k="${k}"] input`); if (again) again.focus();
    }));
    const chk = $('#sCheck');
    if (chk) chk.addEventListener('click', async () => { st.res = await store.check(st.id, st.vals); drawStudent(); });
    const rt = $('#sRetry');
    if (rt) rt.addEventListener('click', () => { st.res = null; st.vals = v.blanks.map(() => ''); st.open = v.blanks.map((b) => (v.hintMode === 'show' ? b.level : 0)); drawStudent(); });
  }

  /* ───────── 이동 ───────── */
  function route() {
    if (S.stu && S.stu.player && location.hash.indexOf('#/q/') !== 0 && location.hash.indexOf('#/preview') !== 0) { if (S.stu.offBar) S.stu.offBar(); if (S.stu.offHL) S.stu.offHL(); S.stu.player.destroy(); S.stu = null; }
    const h = location.hash.replace(/^#\/?/, '');
    const [a, b] = h.split('/');
    document.title = 'ListenFill';
    if (a === 'new') return viewEdit(null);
    if (a === 'edit' && b) return viewEdit(b);
    if (a === 'q' && b) return viewStudent(b, false);
    if (a === 'class' && b) return window.LF.ui.viewClass($app, b);
    if (a === 'print' && b) return window.LF.print.view($app, b);
    if (a === 'preview') return viewStudent('_draft', true);
    return viewList();
  }
  window.addEventListener('hashchange', route);
  route();
})();
