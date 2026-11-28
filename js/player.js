/* player.js — 음원 재생 엔진. 음원은 저장·업로드하지 않는다.
 *  - 내 기기 파일: 브라우저 안에서만 재생(objectURL)
 *  - 링크: 소리 파일(mp3 등)의 직접 주소는 여기서 재생
 *  - 유튜브 링크: 유튜브 공식 재생기(IFrame API)를 화면에 넣고 코드로 제어한다.
 *      첫 재생은 학생·교사가 유튜브 화면의 ▶를 직접 눌러 시작한다(config.scriptedStart=false).
 *      시작한 뒤에는 문장 이동·구간 반복·배속·문장 강조를 mp3와 똑같이 쓴다.
 *  - 내장 음성(TTS): 기기에 내장된 음성으로 문장을 읽는다
 * 문장 목록(segs)과 문장별 시간(cues)을 알려 주면 "이 문장만 재생", 이전/다음 문장이 된다. */
(function (root) {
  'use strict';
  const NS = root.LF = root.LF || {};

  const AUDIO_EXT = /\.(mp3|m4a|wav|ogg|oga|aac|flac|webm)(\?.*)?$/i;
  const isAudioUrl = (u) => /^https?:\/\//i.test(u || '') && AUDIO_EXT.test(u);
  const YT_ID = /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/|v\/))([A-Za-z0-9_-]{11})/i;
  const youtubeId = (u) => { const m = String(u || '').match(YT_ID); return m ? m[1] : ''; };
  const config = { scriptedStart: false };          // true로 바꾸면 첫 재생도 코드로 시작(광고 동작 비교용)
  const YT_RATES = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

  let ytApiP = null;
  function loadYtApi() {
    if (root.YT && root.YT.Player) return Promise.resolve();
    if (ytApiP) return ytApiP;
    ytApiP = new Promise((res, rej) => {
      const prev = root.onYouTubeIframeAPIReady;
      root.onYouTubeIframeAPIReady = () => { if (typeof prev === 'function') prev(); res(); };
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api'; s.async = true;
      s.onerror = () => { ytApiP = null; rej(new Error('api')); };
      document.head.appendChild(s);
    });
    return ytApiP;
  }

  function create() {
    const audio = new Audio();
    audio.preload = 'metadata';
    const synth = root.speechSynthesis || null;
    const S = {
      mode: 'none',         // none | audio | yt | tts
      label: '', rate: 1, playing: false, error: '', ytErr: '',
      a: null, b: null,     // A–B 반복 구간(초)
      segs: [], cues: null, cur: 0, segEnd: null,
      time: 0, dur: 0, objUrl: null, ttsToken: 0,
      vid: '', started: false, rates: null,
    };
    const subs = new Set();
    const emit = () => subs.forEach((f) => f(S));
    const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
    let yt = null, ytBox = null, ytPoll = 0, ytCreating = false;

    /* ── 소리 파일·유튜브를 같은 방식으로 다루는 작은 도구 ── */
    const ready = () => S.mode === 'audio' || (S.mode === 'yt' && (S.started || config.scriptedStart));
    const curTime = () => (S.mode === 'yt' ? (yt && yt.getCurrentTime ? +yt.getCurrentTime() || 0 : S.time) : audio.currentTime);
    const seekAbs = (t) => { if (S.mode === 'yt') { if (yt && yt.seekTo) yt.seekTo(t, true); S.time = t; } else audio.currentTime = t; };
    const mPause = () => { if (S.mode === 'yt') { if (yt && yt.pauseVideo) yt.pauseVideo(); } else audio.pause(); };
    const mPlay = () => {
      if (S.mode === 'yt') { if (yt && yt.playVideo) yt.playVideo(); }
      else audio.play().catch(() => { S.error = 'bad'; emit(); });
    };

    function koVoice() {
      if (!synth) return null;
      return synth.getVoices().find((v) => /^ko/i.test(v.lang || '')) || null;
    }
    function stopTts() { S.ttsToken++; if (synth) synth.cancel(); }
    function stopAudio() { audio.pause(); S.segEnd = null; }
    function stopPoll() { if (ytPoll) { clearInterval(ytPoll); ytPoll = 0; } }
    function destroyYt() {
      stopPoll();
      if (yt && yt.destroy) { try { yt.destroy(); } catch (e) { /* 무시 */ } }
      yt = null; ytCreating = false;
      if (ytBox) { ytBox.remove(); ytBox = null; }
      Object.assign(S, { vid: '', started: false, rates: null, ytErr: '' });
    }

    function tick() {
      const t = curTime(); S.time = t;
      let stopped = false;
      if (S.a != null && S.b != null && t >= S.b) seekAbs(S.a);
      if (S.segEnd != null && t >= S.segEnd) { mPause(); S.segEnd = null; stopped = true; }
      if (!stopped && S.cues && S.segEnd == null) {
        const i = S.cues.findIndex((c) => t >= c.s - 0.05 && t < c.e);
        if (i >= 0) S.cur = i;
      }
      emit();
    }
    audio.addEventListener('timeupdate', tick);
    audio.addEventListener('loadedmetadata', () => { S.dur = audio.duration || 0; S.error = ''; emit(); });
    ['play', 'playing'].forEach((ev) => audio.addEventListener(ev, () => { if (S.mode === 'audio') { S.playing = true; emit(); } }));
    ['pause', 'ended'].forEach((ev) => audio.addEventListener(ev, () => { if (S.mode === 'audio') { S.playing = false; emit(); } }));
    audio.addEventListener('error', () => { S.error = 'bad'; S.playing = false; emit(); });

    function ttsFrom(i, continuous) {
      if (!synth || i < 0 || i >= S.segs.length) { S.playing = false; emit(); return; }
      synth.cancel();
      const tok = ++S.ttsToken;
      S.cur = i; S.playing = true;
      const u = new SpeechSynthesisUtterance(S.segs[i]);
      u.lang = 'ko-KR';
      const v = koVoice(); if (v) u.voice = v;
      u.rate = S.rate;
      u.onend = () => {
        if (tok !== S.ttsToken) return;
        if (continuous && i + 1 < S.segs.length) ttsFrom(i + 1, true);
        else { S.playing = false; emit(); }
      };
      u.onerror = () => { if (tok === S.ttsToken) { S.playing = false; emit(); } };
      synth.speak(u);
      emit();
    }

    /* ── 유튜브 ── */
    const nearestRate = (r, list) => list.reduce((p, x) => (Math.abs(x - r) < Math.abs(p - r) ? x : p), list[0]);
    function createYt() {
      const holder = ytBox && ytBox.querySelector('.ytframe');
      if (!holder) { ytCreating = false; return; }
      yt = new root.YT.Player(holder, {
        videoId: S.vid, width: '100%', height: '100%',
        playerVars: Object.assign({ playsinline: 1, rel: 0, enablejsapi: 1, start: Math.floor(S.time) || 0 },
          /^https?:/.test(root.location.protocol) ? { origin: root.location.origin } : {}),
        events: {
          onReady() {
            ytCreating = false;
            try { const l = yt.getAvailablePlaybackRates(); S.rates = l && l.length ? l : YT_RATES; } catch (e) { S.rates = YT_RATES; }
            try { S.dur = yt.getDuration() || 0; } catch (e) { /* 아직 모름 */ }
            if (S.rate !== 1) { S.rate = nearestRate(S.rate, S.rates); try { yt.setPlaybackRate(S.rate); } catch (e) { /* 무시 */ } }
            emit();
          },
          onStateChange(e) {
            const st = e.data;
            if (st === 1) {
              S.started = true; S.playing = true;
              try { S.dur = yt.getDuration() || S.dur; const l = yt.getAvailablePlaybackRates(); if (l && l.length) S.rates = l; } catch (er) { /* 무시 */ }
              if (!ytPoll) ytPoll = setInterval(tick, 100);
              emit();
            } else if (st === 2 || st === 0) {
              S.playing = false; stopPoll(); S.time = curTime(); emit();
            }
          },
          onPlaybackRateChange(e) { S.rate = e.data; emit(); },
          onError(e) { ytCreating = false; S.error = 'bad'; S.ytErr = String(e.data); S.playing = false; stopPoll(); emit(); },
        },
      });
    }

    const api = {
      S, isAudioUrl, youtubeId,
      get ttsSupported() { return !!synth; },
      on(f) { subs.add(f); return () => subs.delete(f); },

      setSegments(segs, cues) {
        S.segs = segs || [];
        S.cues = cues && cues.length === S.segs.length ? cues : null;
        S.cur = 0; emit();
      },
      loadFile(file) {
        stopTts(); stopAudio(); destroyYt();
        if (S.objUrl) URL.revokeObjectURL(S.objUrl);
        S.objUrl = URL.createObjectURL(file);
        audio.src = S.objUrl; audio.playbackRate = S.rate;
        Object.assign(S, { mode: 'audio', label: file.name, error: '', a: null, b: null, time: 0, dur: 0, playing: false });
        emit();
      },
      loadUrl(url) {
        if (!isAudioUrl(url)) { S.error = 'bad'; emit(); return false; }
        stopTts(); stopAudio(); destroyYt();
        audio.src = url; audio.playbackRate = S.rate;
        Object.assign(S, { mode: 'audio', label: url, error: '', a: null, b: null, time: 0, dur: 0, playing: false });
        emit(); return true;
      },
      /** 유튜브 영상 불러오기. 화면에 영상 상자(videoBox)를 붙인 뒤 startVideo()를 부른다 */
      loadYoutube(id) {
        if (!id) { S.error = 'bad'; emit(); return false; }
        stopTts(); stopAudio(); destroyYt();
        if (S.rate !== 1 && S.rate < 0.25) S.rate = 1;
        Object.assign(S, { mode: 'yt', vid: id, label: 'youtube', error: '', ytErr: '', a: null, b: null, time: 0, dur: 0, playing: false, started: false, rates: null });
        emit(); return true;
      },
      /** 화면에 붙일 영상 상자(한 번 만들어 계속 쓴다. 옮기면 영상이 다시 로드되므로 붙인 자리에 둔다) */
      videoBox() {
        if (!ytBox) { ytBox = document.createElement('div'); ytBox.className = 'ytbox'; ytBox.innerHTML = '<div class="ytframe"></div>'; }
        return ytBox;
      },
      /** 영상 상자가 문서에 붙은 뒤 한 번 부른다(여러 번 불러도 안전) */
      startVideo() {
        if (S.mode !== 'yt' || yt || ytCreating || !ytBox || !ytBox.isConnected) return;
        if (root.location.protocol === 'file:') { S.error = 'bad'; S.ytErr = 'file'; emit(); return; }
        ytCreating = true;
        loadYtApi().then(() => {
          if (S.mode !== 'yt' || !ytBox) { ytCreating = false; return; }
          createYt();
        }).catch(() => { ytCreating = false; S.error = 'bad'; S.ytErr = 'api'; emit(); });
      },
      useTts() {
        if (!synth) return false;
        stopAudio(); stopTts(); destroyYt();
        Object.assign(S, { mode: 'tts', label: '', error: '', a: null, b: null, playing: false });
        emit(); return true;
      },

      play() {
        if (S.mode === 'audio' || S.mode === 'yt') { if (!ready()) return; S.segEnd = null; mPlay(); }
        else if (S.mode === 'tts') ttsFrom(clamp(S.cur, 0, Math.max(0, S.segs.length - 1)), true);
      },
      pause() {
        if (S.mode === 'audio' || S.mode === 'yt') mPause();
        else if (S.mode === 'tts') { stopTts(); S.playing = false; emit(); }
      },
      toggle() { S.playing ? api.pause() : api.play(); },
      skip(d) { if (ready()) seekAbs(clamp(curTime() + d, 0, S.dur || 1e9)); },
      seek(t) { if (ready()) seekAbs(clamp(t, 0, S.dur || 1e9)); },
      setRate(r) {
        r = +r || 1;
        if (S.mode === 'yt') {
          const list = S.rates && S.rates.length ? S.rates : YT_RATES;
          r = nearestRate(r, list); S.rate = r;
          if (yt && yt.setPlaybackRate) { try { yt.setPlaybackRate(r); } catch (e) { /* 무시 */ } }
          emit(); return;
        }
        r = Math.round(clamp(r, 0.6, 2) * 10) / 10;
        S.rate = r; audio.playbackRate = r;
        if (S.mode === 'tts' && S.playing) ttsFrom(S.cur, true);
        else emit();
      },
      /** 배속 한 단계(위: +, 아래: −). 소리 파일은 0.1 단위, 유튜브는 유튜브가 정한 단계 */
      stepRate(dir) {
        if (S.mode === 'yt') {
          const list = S.rates && S.rates.length ? S.rates : YT_RATES;
          let i = list.indexOf(S.rate); if (i < 0) i = list.indexOf(nearestRate(S.rate, list));
          api.setRate(list[clamp(i + (dir > 0 ? 1 : -1), 0, list.length - 1)]);
        } else api.setRate(S.rate + (dir > 0 ? 0.1 : -0.1));
      },
      rateRange() {
        if (S.mode === 'yt') { const l = S.rates && S.rates.length ? S.rates : YT_RATES; return [l[0], l[l.length - 1]]; }
        return [0.6, 2];
      },
      markA() { if (ready()) { S.a = curTime(); if (S.b != null && S.b <= S.a) S.b = null; emit(); } },
      markB() { if (ready() && S.a != null && curTime() > S.a) { S.b = curTime(); emit(); } },
      clearLoop() { S.a = S.b = null; emit(); },

      /** i번째 문장만 재생 (continuous=true면 이어서 계속) */
      playSeg(i, continuous) {
        i = clamp(i, 0, Math.max(0, S.segs.length - 1));
        if (S.mode === 'tts') { S.cur = i; ttsFrom(i, !!continuous); }
        else if (ready() && S.cues) {
          S.cur = i;
          seekAbs(S.cues[i].s);
          S.segEnd = continuous ? null : S.cues[i].e;
          mPlay();
        } else { if (S.mode !== 'yt') S.cur = i; emit(); }
      },
      next() { api.playSeg(S.cur + 1, false); },
      prev() { api.playSeg(S.cur - 1, false); },
      /** 문장 단위 재생이 되는지 */
      get canSeg() { return S.mode === 'tts' || (ready() && !!S.cues); },
      /** 시간으로 움직이는 매체(소리 파일·유튜브)를 쓸 수 있는지 */
      get ready() { return ready(); },
      destroy() { stopTts(); stopAudio(); destroyYt(); if (S.objUrl) URL.revokeObjectURL(S.objUrl); subs.clear(); },
    };
    return api;
  }

  NS.player = { create, isAudioUrl, youtubeId, config };
})(window);
