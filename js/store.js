/* store.js — 퀴즈 저장·불러오기·채점. 이 파일만 바꾸면 서버 방식으로 교체된다.
 * 지금(1단계)은 이 브라우저의 localStorage에 저장한다. 같은 브라우저에서만 보인다.
 * 모든 함수는 Promise를 돌려준다(서버 방식과 같은 모양).
 *   list()                     내 퀴즈 목록
 *   get(id)                    퀴즈 (학생용: 정답 없는 공개본)
 *   getFull(id)                퀴즈 전체 (교사용)
 *   save(quiz)                 저장하고 id를 돌려줌
 *   remove(id)                 삭제
 *   check(id, inputs)          채점: [{ ok }] — 서버 방식에서는 정답이 학생 쪽에 가지 않는다 */
(function (root) {
  'use strict';
  const T = root.LF.text;
  const KEY = 'lf.quizzes.v1';
  const ID_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const write = (db) => localStorage.setItem(KEY, JSON.stringify(db));
  const newId = (db) => {
    for (;;) {
      let id = '';
      for (let i = 0; i < 6; i++) id += ID_CHARS[Math.floor(Math.random() * ID_CHARS.length)];
      if (!db[id]) return id;
    }
  };

  /** 학생에게 보여 줄 공개본: 빈칸 단어가 빠진 지문 조각(parts)과 빈칸별 힌트뿐이다.
   *  정답 글자는 들어 있지 않고, 잠긴 힌트도 보내지 않는다(서버 방식에서도 같은 모양). */
  function publicView(q) {
    const parsed = T.parse(q.text);
    const startOf = new Map();
    const blanks = [];
    q.blanks.forEach((b) => {
      const info = T.blankInfo(parsed, b);
      if (!info) return;
      const level = q.hintMode === 'lock' ? 0 : levelOf(q, b);
      const item = {
        n: blanks.length + 1, lead: info.lead, trail: info.trail, level,
        len: level >= 1 ? T.lenHint(info.answer) : '', cho: level >= 2 ? T.chosung(info.answer) : '',
      };
      blanks.push(item);
      startOf.set(b.s, { item, e: b.e });
    });
    const parts = [];
    const pushText = (v) => {
      const last = parts[parts.length - 1];
      if (last && last.t === 'text') last.v += v; else parts.push({ t: 'text', v });
    };
    let skipTo = -1;
    for (const tk of parsed.tokens) {
      if (skipTo >= 0) { if (tk.type === 'word' && tk.i === skipTo) skipTo = -1; continue; }
      if (tk.type !== 'word') { pushText(tk.text); continue; }
      const hit = startOf.get(tk.i);
      if (!hit) { pushText(tk.raw); continue; }
      if (hit.e > tk.i) skipTo = hit.e;
      parts.push({ t: 'blank', k: hit.item.n - 1 });
    }
    // 음원 링크는 공개 정보. 내장 음성은 교사가 허용했을 때만 지문 전체를 보낸다(정답이 드러나므로 기본은 끔).
    return {
      id: q.id, title: q.title, hintMode: q.hintMode, selfCheck: !!q.selfCheck, parts, blanks,
      audioUrl: q.audioUrl || '', ttsText: q.tts ? q.text : '',
      cues: q.cues && q.cues.length ? q.cues.map((c) => ({ s: c.s, e: c.e })) : null,
    };
  }

  /** 빈칸의 힌트 단계: 0 없음, 1 글자 수, 2 글자 수 → 초성 */
  function levelOf(q, b) {
    const kind = b.hint && b.hint !== 'default' ? b.hint : q.hintDefault;
    return { none: 0, len: 1, cho: 2 }[kind] || 0;
  }

  const api = {
    list() {
      const db = read();
      return Promise.resolve(Object.values(db).filter((q) => q.id[0] !== '_').sort((a, b) => b.updated - a.updated)
        .map((q) => ({ id: q.id, title: q.title, blanks: q.blanks.length, updated: q.updated })));
    },
    get(id) {
      const q = read()[id];
      return Promise.resolve(q ? publicView(q) : null);
    },
    getFull(id) {
      return Promise.resolve(read()[id] || null);
    },
    save(quiz) {
      const db = read();
      const id = quiz.id || newId(db);
      db[id] = Object.assign({}, quiz, { id, updated: Date.now() });
      write(db);
      return Promise.resolve(id);
    },
    remove(id) {
      const db = read();
      delete db[id];
      write(db);
      return Promise.resolve();
    },
    /** inputs: 빈칸 순서대로 학생이 쓴 글. 결과: 빈칸마다 { ok } (자가 채점 허용 시 answer도) */
    check(id, inputs) {
      const q = read()[id];
      if (!q) return Promise.resolve(null);
      const parsed = T.parse(q.text);
      const res = q.blanks.map((b, n) => {
        const info = T.blankInfo(parsed, b);
        if (!info) return { ok: false };
        const answers = T.answerList(info.answer, b.alts);
        const r = { ok: T.isCorrect(inputs[n] || '', answers) };
        if (q.selfCheck) r.answer = info.answer;
        return r;
      });
      return Promise.resolve(res);
    },
    publicView,
  };
  root.LF.store = api;
})(window);
