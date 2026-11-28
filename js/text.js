/* text.js — 지문 처리: 어절 나누기, 문장부호 분리, 글자 수·초성 힌트, 채점 정규화
 * 화면과 저장 방식에 의존하지 않는다(테스트 가능). 브라우저: window.LF.text, Node: module.exports */
(function (root) {
  'use strict';

  const EDGE = /^([\p{P}\p{S}]*)(.*?)([\p{P}\p{S}]*)$/u;
  const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  const isLetterOrNumber = (c) => /[\p{L}\p{N}]/u.test(c);

  /** 지문을 토큰으로 나눈다.
   *  words: 빈칸으로 고를 수 있는 어절(문장부호만 있는 덩어리는 제외). i = 어절 번호.
   *  tokens: 화면에 그릴 순서(어절·공백·문장부호 덩어리). */
  function parse(text) {
    const tokens = [];
    const words = [];
    const re = /(\s+)|(\S+)/g;
    let m;
    while ((m = re.exec(text)) !== null) {
      const start = m.index;
      if (m[1] !== undefined) {
        tokens.push({ type: 'space', text: m[1] });
        continue;
      }
      const raw = m[2];
      const parts = raw.match(EDGE);
      const lead = parts[1], core = parts[2], trail = parts[3];
      if (core === '') {
        tokens.push({ type: 'punct', text: raw });
        continue;
      }
      const w = {
        type: 'word', i: words.length, raw, lead, core, trail,
        start, coreStart: start + lead.length, coreEnd: start + lead.length + core.length,
      };
      words.push(w);
      tokens.push(w);
    }
    return { text, tokens, words };
  }

  /** 빈칸 하나의 정보. blank = { s, e } (어절 번호 범위, 둘이 같으면 한 단어) */
  function blankInfo(parsed, blank) {
    const first = parsed.words[blank.s];
    const last = parsed.words[blank.e];
    if (!first || !last) return null;
    const answer = parsed.text.slice(first.coreStart, last.coreEnd).replace(/\s+/g, ' ');
    return { lead: first.lead, trail: last.trail, answer };
  }

  /** 글자 수: 공백·문장부호 제외 */
  function charCount(s) {
    let n = 0;
    for (const c of s) if (isLetterOrNumber(c)) n++;
    return n;
  }

  /** 글자 수 힌트: 어절 사이 공백은 유지하고 글자마다 □ */
  function lenHint(s) {
    let out = '';
    for (const c of s) {
      if (/\s/.test(c)) out += ' ';
      else if (isLetterOrNumber(c)) out += '□';
    }
    return out.replace(/ +/g, ' ').trim();
  }

  /** 초성 힌트: 한글은 초성(쌍자음 유지), 숫자·영문 등은 ○, 공백 유지, 문장부호 제외 */
  function chosung(s) {
    let out = '';
    for (const c of s) {
      const code = c.codePointAt(0);
      if (code >= 0xac00 && code <= 0xd7a3) out += CHO[Math.floor((code - 0xac00) / 588)];
      else if (/\s/.test(c)) out += ' ';
      else if (/[ㄱ-ㅎ]/.test(c)) out += c;
      else if (isLetterOrNumber(c)) out += '○';
    }
    return out.replace(/ +/g, ' ').trim();
  }

  /** 채점용 정규화: 문장부호·공백·대소문자를 무시 */
  function normalize(s) {
    return String(s).normalize('NFC').replace(/[\p{P}\p{S}\s]/gu, '').toLowerCase();
  }

  /** 정답 목록: 본문에서 가져온 정답 + 교사가 적은 추가 정답("가족|식구") */
  function answerList(answer, alts) {
    const list = [answer];
    if (alts) for (const a of String(alts).split('|')) if (a.trim()) list.push(a.trim());
    return list;
  }

  function isCorrect(input, answers) {
    const n = normalize(input);
    if (!n) return false;
    return answers.some((a) => normalize(a) === n);
  }

  /** 지문을 고친 뒤 빈칸을 다시 맞춘다: 같은 번호의 같은 단어 → 가까운 같은 단어 → 없으면 버림 */
  function reconcile(oldParsed, newParsed, blanks) {
    const out = [];
    const used = new Set();
    for (const b of blanks) {
      const key = oldParsed.words.slice(b.s, b.e + 1).map((w) => w.core).join(' ');
      const len = b.e - b.s;
      const matches = (s) => {
        if (s < 0 || s + len >= newParsed.words.length) return false;
        if (used.has(s)) return false;
        return newParsed.words.slice(s, s + len + 1).map((w) => w.core).join(' ') === key;
      };
      let found = -1;
      if (matches(b.s)) found = b.s;
      else {
        for (let d = 1; d < newParsed.words.length && found < 0; d++) {
          if (matches(b.s - d)) found = b.s - d;
          else if (matches(b.s + d)) found = b.s + d;
        }
      }
      if (found >= 0) {
        used.add(found);
        out.push(Object.assign({}, b, { s: found, e: found + len }));
      }
    }
    return out.sort((a, b) => a.s - b.s);
  }

  /** 줄 단위: 비어 있지 않은 줄만 */
  function lines(text) {
    return String(text).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  }

  /** 문장 나누기: 줄이 여러 개면 줄 단위, 한 줄이면 문장부호 단위.
   *  cues(자막 시간)가 있고 줄 수와 같으면 함께 돌려주고, 아니면 null */
  function segmentsFor(text, cues) {
    const ls = lines(text);
    if (ls.length > 1 || (cues && cues.length === ls.length && ls.length === 1)) {
      return { segs: ls, cues: cues && cues.length === ls.length ? cues : null, byLine: ls.length > 1 };
    }
    const one = ls[0] || '';
    const parts = one.match(/[^.!?…]+[.!?…]*["”')\]]*\s*/g) || (one ? [one] : []);
    return { segs: parts.map((x) => x.trim()).filter(Boolean), cues: null, byLine: false };
  }

  /** SRT 해석: [{ s, e, t }] (초 단위). 여러 줄 자막은 공백으로 합친다 */
  function parseSrt(src) {
    const out = [];
    const blocks = String(src).replace(/^\uFEFF/, '').replace(/\r/g, '').split(/\n{2,}/);
    const tm = (h, m, s, ms) => (+h) * 3600 + (+m) * 60 + (+s) + (+ms) / 1000;
    for (const b of blocks) {
      const ls = b.split('\n').filter((x) => x.trim() !== '');
      const i = ls.findIndex((l) => l.includes('-->'));
      if (i < 0) continue;
      const m = ls[i].match(/(\d+):(\d+):(\d+)[,.](\d+)\s*-->\s*(\d+):(\d+):(\d+)[,.](\d+)/);
      if (!m) continue;
      const t = ls.slice(i + 1).join(' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
      if (!t) continue;
      out.push({ s: tm(m[1], m[2], m[3], m[4].padEnd(3, '0').slice(0, 3)), e: tm(m[5], m[6], m[7], m[8].padEnd(3, '0').slice(0, 3)), t });
    }
    return out;
  }

  const api = { lines, segmentsFor, parseSrt, parse, blankInfo, charCount, lenHint, chosung, normalize, answerList, isCorrect, reconcile };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.LF = root.LF || {}; root.LF.text = api; }
})(typeof window !== 'undefined' ? window : globalThis);
