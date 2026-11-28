const T = require('../js/text.js');
let pass = 0, fail = 0;
const eq = (name, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); ok ? pass++ : (fail++, console.log('FAIL', name, JSON.stringify(a), '!=', JSON.stringify(b))); };

const P = T.parse('오늘은 날씨가 좋아서 “공원에” 갔습니다. 3,000원이에요! 그런데... don\'t 가세요? - (네)');
const info = (i) => T.blankInfo(P, { s: i, e: i });
const core = P.words.map((w) => w.core);
eq('단어 수', core.length, 10);
eq('따옴표 분리', [info(3).lead, info(3).answer, info(3).trail], ['“', '공원에', '”']);
eq('마침표 분리', [info(4).answer, info(4).trail], ['갔습니다', '.']);
eq('쉼표 유지', [info(5).answer, info(5).trail], ['3,000원이에요', '!']);
eq('말줄임표', [info(6).answer, info(6).trail], ['그런데', '...']);
eq('아포스트로피 유지', info(7).answer, "don't");
eq('물음표', info(8).trail, '?');
eq('문장부호만 있는 덩어리는 제외', P.tokens.some((t) => t.type === 'punct' && t.text === '-'), true);
eq('괄호', [info(9).lead, info(9).answer, info(9).trail], ['(', '네', ')']);

// 두 단어 빈칸
const Q = T.parse('나는 큰 사과를 먹었다.');
eq('두 단어 정답', T.blankInfo(Q, { s: 1, e: 2 }).answer, '큰 사과를');
eq('두 단어 끝 문장부호', T.blankInfo(Q, { s: 2, e: 3 }).trail, '.');

// 글자 수·초성
eq('글자 수', T.charCount('3,000원이에요'), 8);
eq('글자 수 힌트', T.lenHint('공원에'), '□□□');
eq('글자 수 힌트 공백', T.lenHint('큰 사과를'), '□ □□□');
eq('초성', T.chosung('방문객이'), 'ㅂㅁㄱㅇ');
eq('초성 쌍자음', T.chosung('꿈 뛰어'), 'ㄲ ㄸㅇ');
eq('초성 숫자·영문', T.chosung('3,000원 OK'), '○○○○ㅇ ○○');
eq('초성 겹받침', T.chosung('읽었어요'), 'ㅇㅇㅇㅇ');
eq('초성 자음 자모', T.chosung('ㅋㅋ'), 'ㅋㅋ');

// 채점
eq('채점 기본', T.isCorrect('공원에', ['공원에']), true);
eq('채점 문장부호 무시', T.isCorrect('공원에.', ['공원에']), true);
eq('채점 공백 무시', T.isCorrect(' 큰사과를 ', ['큰 사과를']), true);
eq('채점 대소문자', T.isCorrect('ok', ['OK']), true);
eq('채점 틀림', T.isCorrect('공원', ['공원에']), false);
eq('채점 빈칸', T.isCorrect('', ['공원에']), false);
eq('채점 NFD 입력', T.isCorrect('공원에'.normalize('NFD'), ['공원에']), true);
eq('복수 정답', T.isCorrect('식구', T.answerList('가족', '식구|친척')), true);
eq('복수 정답 목록', T.answerList('가족', ' 식구 | |친척'), ['가족', '식구', '친척']);

// 지문 수정 후 빈칸 유지
const O = T.parse('가 나 다 나 라');
const N = T.parse('가 새로 나 다 나 라');
const kept = T.reconcile(O, N, [{ s: 1, e: 1 }, { s: 3, e: 3 }]);
eq('수정 후 빈칸 이동', kept.map((b) => b.s), [2, 4]);
const dropped = T.reconcile(O, T.parse('가 다 라'), [{ s: 1, e: 1 }]);
eq('사라진 단어는 버림', dropped.length, 0);
eq('빈 지문', T.parse('').words.length, 0);
eq('줄바꿈', T.parse('가\n나').tokens.map((t) => t.type), ['word', 'space', 'word']);


// SRT·문장 나누기
const srt = '\uFEFF1\n00:00:01,200 --> 00:00:03,500\n안녕하세요.\n\n2\n00:00:04,000 --> 00:00:06,000\n오늘은 <i>날씨가</i>\n좋아요.\n\n3\n00:00:07,5 --> 00:00:09,25\n감사합니다.';
const cu = T.parseSrt(srt);
eq('SRT 개수', cu.length, 3);
eq('SRT 시간', [cu[0].s, cu[0].e], [1.2, 3.5]);
eq('SRT 여러 줄·태그', cu[1].t, '오늘은 날씨가 좋아요.');
eq('SRT 짧은 소수', [cu[2].s, cu[2].e], [7.5, 9.25]);
eq('SRT 빈 입력', T.parseSrt('').length, 0);
eq('줄 나누기', T.lines('가\n\n나\r\n 다 ').length, 3);
const sg = T.segmentsFor('안녕하세요. 오늘은 날씨가 좋아요! 갈까요?', null);
eq('문장 나누기', sg.segs, ['안녕하세요.', '오늘은 날씨가 좋아요!', '갈까요?']);
eq('줄 단위 우선', T.segmentsFor('가\n나', null).segs, ['가', '나']);
eq('시간 정보 일치', T.segmentsFor('가\n나', [{s:0,e:1},{s:1,e:2}]).cues.length, 2);
eq('시간 정보 불일치는 버림', T.segmentsFor('가\n나\n다', [{s:0,e:1},{s:1,e:2}]).cues, null);
eq('빈 문장', T.segmentsFor('', null).segs, []);

console.log(`통과 ${pass} / 실패 ${fail}`);
process.exit(fail ? 1 : 0);
