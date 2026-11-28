/* class.js — 음원 바(학생·교사 공용)와 수업 모드(교사)
 * 수업 모드는 지문을 크게 보여 주고, 빈칸을 눌러 밑줄 → 글자 수 → 초성 → 정답 순으로 공개한다.
 * 2단계(서버)에서는 이 화면을 열 때 교사 로그인 또는 PIN 확인이 붙는다. */
(function (root) {
  'use strict';
  const NS = root.LF;
  const { text: T, store, i18n, player: P } = NS;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (t) => { if (!isFinite(t)) t = 0; return Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0'); };
  const ICON = {
    play: '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>',
    pause: '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor"/></svg>',
    back: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>',
    prev: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5h2v14H6zM20 5v14L9 12z"/></svg>',
    next: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16 5h2v14h-2zM4 5v14l11-7z"/></svg>',
  };

  const SRC = {
    up: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/></svg>',
    link: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/></svg>',
    tts: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h3l4-3.5v13L7 15H4zM15 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/></svg>',
  };
  const STAR = '<span class="recstar" aria-hidden="true"><svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/></svg></span>';

  /** 음원 바. cfg: { tr(key), full, audioUrl, ttsAllowed }  반환: 떼어내는 함수
   *  host는 계속 남아 있어도 된다: 막대(.abar)만 다시 그리고, 유튜브 영상 상자(.ytbox)는 그대로 둔다
   *  (영상 상자를 옮기거나 다시 만들면 영상이 처음부터 다시 로드되기 때문) */
  function mountBar(host, player, cfg) {
    const tr = cfg.tr;
    const linkIsAudio = P.isAudioUrl(cfg.audioUrl), ytId = P.youtubeId(cfg.audioUrl);
    const hasLink = linkIsAudio || !!ytId;
    host.querySelectorAll('.abar').forEach((n) => n.remove());
    const wrap = document.createElement('div');
    wrap.innerHTML = `<div class="abar ${cfg.full ? 'full' : ''}">
      <div class="asrc">
        <label class="isrc asrc-file" title="${esc(tr('audioFile'))}" aria-label="${esc(tr('audioFile'))}">${SRC.up}<input type="file" accept="audio/*" hidden></label>
        ${cfg.audioUrl ? (hasLink ? `<button type="button" class="isrc" data-a="link" title="${esc(tr('loadLink'))}" aria-label="${esc(tr('loadLink'))}">${SRC.link}</button>`
          : `<a class="isrc" href="${esc(cfg.audioUrl)}" target="_blank" rel="noopener noreferrer" title="${esc(tr('openLink'))}" aria-label="${esc(tr('openLink'))}">${SRC.link}</a>`) : ''}
        <span class="recpill">${STAR}<span>${esc(tr('rec'))}</span></span>
        ${cfg.ttsAllowed && player.ttsSupported ? `<span class="tsep"></span><button type="button" class="isrc txt" data-a="tts">${SRC.tts}<span>${esc(tr('tts'))}</span></button><span class="twhen">${esc(tr('ttsWhen'))}</span>` : ''}
      </div>
      <div class="actl">
        <button type="button" class="ic" data-a="back" aria-label="${esc(tr('back5'))}" title="${esc(tr('back5'))}">${ICON.back}<span>5</span></button>
        ${cfg.full ? `<button type="button" class="ic" data-a="prev" aria-label="이전 문장" title="이전 문장 (←)">${ICON.prev}</button>` : ''}
        <button type="button" class="pp" data-a="pp" aria-label="${esc(tr('play'))}"></button>
        ${cfg.full ? `<button type="button" class="ic" data-a="next" aria-label="다음 문장" title="다음 문장 (→)">${ICON.next}</button>` : ''}
        <span class="atime" data-r="time">0:00 / 0:00</span>
        <span class="aspeed" role="group" aria-label="${esc(tr('speed'))}"><button type="button" data-step="-1" aria-label="${esc(tr('slower'))}">−</button><button type="button" class="rv" data-r="rate" data-step="reset" title="1.0x" aria-label="${esc(tr('speed'))}"></button><button type="button" data-step="1" aria-label="${esc(tr('faster'))}">+</button></span>
        ${cfg.full ? `<span class="aloop"><button type="button" data-a="A">A</button><button type="button" data-a="B">B</button><button type="button" data-a="clr" aria-label="반복 해제">✕</button><span data-r="loop"></span></span>
          <span class="aseg" data-r="seg"></span>` : ''}
      </div>
      <p class="anote" data-r="note" aria-live="polite"></p></div>`;
    const bar = wrap.firstElementChild;
    host.insertBefore(bar, host.firstChild);

    const $ = (s) => bar.querySelector(s);
    const all = (s) => bar.querySelectorAll(s);
    function sync() {
      const S = player.S, none = S.mode === 'none', yt = S.mode === 'yt', rdy = player.ready;
      // 유튜브: 영상 상자를 화면에 붙이고 재생기를 시작한다
      if (yt) {
        const vb = player.videoBox();
        if (vb.parentNode !== host) host.appendChild(vb);
        player.startVideo();
      }
      const pp = $('.pp'); pp.innerHTML = S.playing ? ICON.pause : ICON.play; pp.setAttribute('aria-label', tr(S.playing ? 'pause' : 'play'));
      pp.disabled = none || (yt && !rdy);
      const tb = $('[data-a=tts]'); if (tb) tb.disabled = S.mode === 'audio' || yt || hasLink;
      all('.actl .ic[data-a=back]').forEach((b) => { b.disabled = !rdy; });
      $('[data-r=time]').textContent = (S.mode === 'audio' || yt) ? `${fmt(S.time)} / ${fmt(S.dur)}` : S.mode === 'tts' ? tr('tts') : '';
      $('[data-r=rate]').textContent = S.rate.toFixed(S.rate % 0.25 === 0 && yt ? 2 : 1).replace(/(\.\d)0$/, '$1') + 'x';
      const [lo, hi] = player.rateRange();
      $('[data-step="-1"]').disabled = S.rate <= lo + 1e-9; $('[data-step="1"]').disabled = S.rate >= hi - 1e-9;
      if (cfg.full) {
        const can = player.canSeg && S.segs.length > 1;
        $('[data-a=prev]').disabled = !can || S.cur <= 0;
        $('[data-a=next]').disabled = !can || S.cur >= S.segs.length - 1;
        $('[data-r=seg]').textContent = S.segs.length ? `${S.cur + 1} / ${S.segs.length}` : '';
        ['A', 'B', 'clr'].forEach((k) => { $(`[data-a=${k}]`).disabled = !rdy; });
        $('[data-a=A]').setAttribute('aria-pressed', String(S.a != null));
        $('[data-a=B]').setAttribute('aria-pressed', String(S.b != null));
        $('[data-r=loop]').textContent = S.a != null ? `${fmt(S.a)}${S.b != null ? ' ~ ' + fmt(S.b) : ' ~'}` : '';
      }
      let note = tr('audioNote');
      if (S.error) note = yt ? tr(S.ytErr === 'file' ? 'ytFile' : S.ytErr === '101' || S.ytErr === '150' ? 'ytEmbed' : 'ytFail') : tr('badAudio');
      else if (none) note = tr('noAudio');
      else if (S.mode === 'tts') note = tr('ttsNote');
      else if (yt && !rdy) note = tr('ytStart');
      else if (yt) note = tr('ytNote');
      $('[data-r=note]').textContent = note;
      // 유튜브를 불러오지 못하면 유튜브에서 직접 여는 링크를 보여 준다
      let fb = bar.querySelector('.ytopen');
      if (yt && S.error && ytId) {
        if (!fb) { fb = document.createElement('a'); fb.className = 'ytopen'; fb.target = '_blank'; fb.rel = 'noopener noreferrer'; $('[data-r=note]').after(fb); }
        fb.href = 'https://www.youtube.com/watch?v=' + ytId; fb.textContent = tr('ytOpen');
      } else if (fb) fb.remove();
    }
    bar.addEventListener('click', (e) => {
      const sb = e.target.closest('[data-step]');
      if (sb) return sb.dataset.step === 'reset' ? player.setRate(1) : player.stepRate(+sb.dataset.step);
      const b = e.target.closest('[data-a]'); if (!b) return;
      ({
        pp: () => player.toggle(), back: () => player.skip(-5), prev: () => player.prev(), next: () => player.next(),
        A: () => player.markA(), B: () => player.markB(), clr: () => player.clearLoop(),
        link: () => (ytId ? player.loadYoutube(ytId) : player.loadUrl(cfg.audioUrl)), tts: () => player.useTts(),
      }[b.dataset.a] || (() => {}))();
    });
    bar.querySelector('input[type=file]').addEventListener('change', (e) => {
      const f = e.target.files[0]; if (f) player.loadFile(f);
    });
    const off = player.on(sync); sync();
    return () => off();
  }

  /* ───────── 수업 모드 ───────── */
  async function viewClass($app, id) {
    const q = await store.getFull(id);
    if (!q) { $app.innerHTML = '<div class="s-empty"><p>퀴즈를 찾을 수 없어요.</p></div>'; return; }
    const parsed = T.parse(q.text);
    const sg = T.segmentsFor(q.text, q.cues);
    const player = P.create();
    player.setSegments(sg.segs, sg.cues);
    if (P.isAudioUrl(q.audioUrl)) player.loadUrl(q.audioUrl);
    else if (P.youtubeId(q.audioUrl)) player.loadYoutube(P.youtubeId(q.audioUrl));
    const infos = q.blanks.map((b) => T.blankInfo(parsed, b));
    const startOf = new Map(); q.blanks.forEach((b, k) => { if (infos[k]) startOf.set(b.s, k); });
    const reveal = q.blanks.map(() => 0);
    let fs = 30, offBar = () => {};

    function passageHtml() {
      let html = '<div class="cm-seg" data-seg="0">', seg = 0, nl = false, skipTo = -1;
      const newSeg = () => { html += `</div><div class="cm-seg" data-seg="${++seg}">`; };
      for (const tk of parsed.tokens) {
        if (skipTo >= 0) { if (tk.type === 'word' && tk.i === skipTo) skipTo = -1; continue; }
        if (tk.type === 'space') { if (/\n/.test(tk.text)) nl = true; else html += esc(tk.text); continue; }
        if (nl && sg.byLine) { newSeg(); } else if (nl) html += ' ';
        nl = false;
        if (tk.type === 'punct') { html += esc(tk.text); continue; }
        if (!startOf.has(tk.i)) { html += esc(tk.raw); continue; }
        const k = startOf.get(tk.i), b = q.blanks[k], info = infos[k];
        if (b.e > b.s) skipTo = b.e;
        const r = reveal[k];
        const txt = r === 0 ? '' : r === 1 ? T.lenHint(info.answer) : r === 2 ? T.chosung(info.answer) : info.answer;
        html += `${esc(info.lead)}<button type="button" class="cb r${r}" data-k="${k}" aria-label="${k + 1}번 빈칸"><sup>${k + 1}</sup><span>${esc(txt) || '&nbsp;'}</span></button>${esc(info.trail)}`;
      }
      return html + '</div>';
    }

    $app.innerHTML = `<div class="cm" style="--cm-fs:${fs}px">
      <header class="cm-top"><span class="logo">LF<span>수업 모드</span></span><span class="cm-title">${esc(q.title)}</span>
        <span class="cm-tools"><button type="button" class="cm-btn" data-c="fs-">가−</button><button type="button" class="cm-btn" data-c="fs+">가+</button>
        <a class="cm-btn" href="#/edit/${esc(id)}">고치기</a><a class="cm-btn" href="#/">끝내기</a></span></header>
      <main class="cm-body" id="cmBody"></main>
      <section class="cm-ctl"><div class="cm-rev"><button type="button" class="cm-btn" data-c="step">한 단계 더 보기</button><button type="button" class="cm-btn y" data-c="all">정답 모두 보기</button><button type="button" class="cm-btn" data-c="hide">다시 가리기</button>
        <span class="cm-keys">Space 재생 · ←/→ 문장 이동</span></div><div id="cmBar"></div></section></div>`;
    const $ = (s) => $app.querySelector(s);
    const draw = () => { $('#cmBody').innerHTML = passageHtml(); markCur(); };
    const markCur = () => { $app.querySelectorAll('.cm-seg').forEach((d) => d.classList.toggle('cur', sg.byLine && +d.dataset.seg === player.S.cur && player.S.mode !== 'none')); };

    offBar = mountBar($('#cmBar'), player, { tr: i18n.tk, full: true, audioUrl: q.audioUrl, ttsAllowed: true });
    const offCur = player.on(markCur);
    draw();

    $app.addEventListener('click', onClick);
    function onClick(e) {
      const cb = e.target.closest('.cb');
      if (cb) { const k = +cb.dataset.k; reveal[k] = (reveal[k] + 1) % 4; draw(); return; }
      const seg = e.target.closest('.cm-seg');
      if (seg && sg.byLine && player.canSeg) { player.playSeg(+seg.dataset.seg, false); return; }
      const c = e.target.closest('[data-c]'); if (!c) return;
      const act = c.dataset.c;
      if (act === 'step') { const m = Math.min(...reveal); for (let k = 0; k < reveal.length; k++) if (reveal[k] <= m && reveal[k] < 3) reveal[k]++; draw(); }
      else if (act === 'all') { reveal.fill(3); draw(); }
      else if (act === 'hide') { reveal.fill(0); draw(); }
      else if (act === 'fs+' || act === 'fs-') { fs = Math.max(20, Math.min(64, fs + (act === 'fs+' ? 4 : -4))); $('.cm').style.setProperty('--cm-fs', fs + 'px'); }
    }
    function onKey(e) {
      if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.code === 'Space') { e.preventDefault(); player.toggle(); }
      else if (e.key === 'ArrowRight') player.next();
      else if (e.key === 'ArrowLeft') player.prev();
    }
    document.addEventListener('keydown', onKey);
    // 화면을 벗어나면 정리
    const cleanup = () => {
      if (location.hash.indexOf('#/class/') === 0) return;
      window.removeEventListener('hashchange', cleanup);
      document.removeEventListener('keydown', onKey);
      $app.removeEventListener('click', onClick);
      offBar(); offCur(); player.destroy();
    };
    window.addEventListener('hashchange', cleanup);
  }

  NS.ui = { mountBar, viewClass };
})(window);
