/* i18n.js — 학생 화면 안내 문구 (7개 언어). 교사 화면은 한국어만.
 * 번역은 초안이므로 사용 전 원어민 확인을 권장한다. */
(function (root) {
  'use strict';

  const LANGS = [
    { code: 'ko', label: '한국어' },
    { code: 'en', label: 'English' },
    { code: 'zh', label: '中文' },
    { code: 'vi', label: 'Tiếng Việt' },
    { code: 'ja', label: '日本語' },
    { code: 'es', label: 'Español' },
    { code: 'pt', label: 'Português' },
  ];

  const S = {
    ko: {
      student: '학생', name: '이름', instr: '음원을 들으며 빈칸에 알맞은 말을 쓰세요.', punct: '문장부호는 쓰지 않아도 돼요.',
      blank: '빈칸', hint: '힌트 보기', hintLen: '글자 수', hintCho: '초성', progress: '진행률',
      check: '정답 확인하기', correct: '정답', wrong: '다시 해 보세요', score: '점수', retry: '다시 풀기',
      lang: '언어', showAnswer: '정답 보기', notFound: '퀴즈를 찾을 수 없어요.', answerLabel: '정답',
    },
    en: {
      student: 'Student', name: 'Name', instr: 'Listen to the audio and fill in the blanks.', punct: "You don't need to type punctuation.",
      blank: 'Blank', hint: 'Show hint', hintLen: 'Number of letters', hintCho: 'First consonants', progress: 'Progress',
      check: 'Check answers', correct: 'Correct', wrong: 'Try again', score: 'Score', retry: 'Start over',
      lang: 'Language', showAnswer: 'Show answers', notFound: 'Quiz not found.', answerLabel: 'Answer',
    },
    zh: {
      student: '学生', name: '姓名', instr: '听音频，在空格处填写合适的词语。', punct: '不需要输入标点符号。',
      blank: '空格', hint: '查看提示', hintLen: '字数', hintCho: '首辅音（初声）', progress: '进度',
      check: '查看答案是否正确', correct: '正确', wrong: '再试一次', score: '得分', retry: '重新作答',
      lang: '语言', showAnswer: '查看答案', notFound: '找不到这个测验。', answerLabel: '答案',
    },
    vi: {
      student: 'Học sinh', name: 'Tên', instr: 'Hãy nghe âm thanh và điền vào chỗ trống.', punct: 'Không cần gõ dấu câu.',
      blank: 'Chỗ trống', hint: 'Xem gợi ý', hintLen: 'Số chữ', hintCho: 'Phụ âm đầu', progress: 'Tiến độ',
      check: 'Kiểm tra đáp án', correct: 'Đúng', wrong: 'Hãy thử lại', score: 'Điểm', retry: 'Làm lại',
      lang: 'Ngôn ngữ', showAnswer: 'Xem đáp án', notFound: 'Không tìm thấy bài kiểm tra.', answerLabel: 'Đáp án',
    },
    ja: {
      student: '学生', name: '名前', instr: '音声を聞いて、空欄に入る言葉を書いてください。', punct: '句読点は書かなくても大丈夫です。',
      blank: '空欄', hint: 'ヒントを見る', hintLen: '文字数', hintCho: '初声（最初の子音）', progress: '進み具合',
      check: '答えを確認する', correct: '正解', wrong: 'もう一度やってみよう', score: '点数', retry: 'やり直す',
      lang: '言語', showAnswer: '答えを見る', notFound: 'クイズが見つかりません。', answerLabel: '答え',
    },
    es: {
      student: 'Estudiante', name: 'Nombre', instr: 'Escucha el audio y completa los espacios en blanco.', punct: 'No es necesario escribir los signos de puntuación.',
      blank: 'Espacio', hint: 'Ver pista', hintLen: 'Número de letras', hintCho: 'Consonante inicial', progress: 'Progreso',
      check: 'Comprobar respuestas', correct: 'Correcto', wrong: 'Inténtalo de nuevo', score: 'Puntuación', retry: 'Reiniciar',
      lang: 'Idioma', showAnswer: 'Ver respuestas', notFound: 'No se encontró el cuestionario.', answerLabel: 'Respuesta',
    },
    pt: {
      student: 'Aluno', name: 'Nome', instr: 'Ouça o áudio e preencha as lacunas.', punct: 'Não é preciso digitar a pontuação.',
      blank: 'Lacuna', hint: 'Ver dica', hintLen: 'Número de letras', hintCho: 'Consoante inicial', progress: 'Progresso',
      check: 'Verificar respostas', correct: 'Correto', wrong: 'Tente novamente', score: 'Pontuação', retry: 'Recomeçar',
      lang: 'Idioma', showAnswer: 'Ver respostas', notFound: 'Questionário não encontrado.', answerLabel: 'Resposta',
    },
  };

  // 음원 관련 문구 (학생 화면)
  const A = {
    ko: { ytStart: '영상의 ▶ 버튼을 눌러 시작하세요. 시작한 뒤에는 아래 버튼도 쓸 수 있어요.', ytNote: '유튜브 영상이에요. 영상은 이 사이트에 저장되지 않아요.', ytFail: '영상을 불러올 수 없어요. 아래 링크로 유튜브에서 열어 주세요.', ytEmbed: '이 영상은 다른 사이트에서 재생할 수 없게 설정돼 있어요. 아래 링크로 유튜브에서 열어 주세요.', ytFile: '파일로 열린 화면에서는 유튜브가 재생되지 않아요. 주소가 http로 시작하는 곳에서 열어 주세요.', ytOpen: '유튜브에서 열기', rec: '추천', ttsWhen: '음원이 없을 때', slower: '더 느리게', faster: '더 빠르게', audioFile: '내 기기 음원 올리기', openLink: '링크 열기', loadLink: '링크 음원 불러오기', tts: '내장 음성으로 듣기',
      ttsNote: '기기에 내장된 음성이라 음질과 발음이 기기마다 달라요.', play: '재생', pause: '일시정지', back5: '5초 뒤로',
      noAudio: '음원을 올리거나 링크를 열어 들어 보세요.', badAudio: '이 음원은 재생할 수 없어요.', audioNote: '음원은 저장되지 않아요. 이 기기에서만 재생돼요.', speed: '속도' },
    en: { ytStart: 'Press ▶ on the video to start. After that, the buttons below work too.', ytNote: 'This is a YouTube video. It is not stored on this site.', ytFail: "Couldn't load the video. Open it on YouTube with the link below.", ytEmbed: 'This video cannot be played on other sites. Open it on YouTube with the link below.', ytFile: 'YouTube does not play on a page opened as a file. Open the site from an address starting with http.', ytOpen: 'Open on YouTube', rec: 'Recommended', ttsWhen: 'When there is no audio', slower: 'Slower', faster: 'Faster', audioFile: 'Upload audio from your device', openLink: 'Open link', loadLink: 'Load audio from link', tts: 'Listen with built-in voice',
      ttsNote: "This uses your device's built-in voice, so sound quality and pronunciation vary by device.", play: 'Play', pause: 'Pause', back5: 'Back 5 seconds',
      noAudio: 'Upload an audio file or open the link to listen.', badAudio: "This audio can't be played.", audioNote: 'Audio is not saved. It plays only on this device.', speed: 'Speed' },
    zh: { ytStart: '请点击视频上的 ▶ 开始播放。开始后下方按钮也可使用。', ytNote: '这是 YouTube 视频，不会保存在本网站。', ytFail: '无法加载视频，请通过下方链接在 YouTube 打开。', ytEmbed: '此视频不允许在其他网站播放，请通过下方链接在 YouTube 打开。', ytFile: '以文件方式打开的页面无法播放 YouTube，请从以 http 开头的地址打开。', ytOpen: '在 YouTube 打开', rec: '推荐', ttsWhen: '没有音频时', slower: '减速', faster: '加速', audioFile: '上传设备中的音频', openLink: '打开链接', loadLink: '从链接加载音频', tts: '用内置语音收听',
      ttsNote: '使用的是设备内置语音，音质和发音因设备而异。', play: '播放', pause: '暂停', back5: '后退5秒',
      noAudio: '请上传音频文件或打开链接来收听。', badAudio: '无法播放此音频。', audioNote: '音频不会被保存，只在此设备上播放。', speed: '速度' },
    vi: { ytStart: 'Nhấn ▶ trên video để bắt đầu. Sau đó có thể dùng các nút bên dưới.', ytNote: 'Đây là video YouTube, không được lưu trên trang này.', ytFail: 'Không thể tải video. Hãy mở trên YouTube bằng liên kết bên dưới.', ytEmbed: 'Video này không cho phát trên trang khác. Hãy mở trên YouTube bằng liên kết bên dưới.', ytFile: 'YouTube không phát được khi mở trang dưới dạng tệp. Hãy mở từ địa chỉ bắt đầu bằng http.', ytOpen: 'Mở trên YouTube', rec: 'Nên dùng', ttsWhen: 'Khi không có âm thanh', slower: 'Chậm hơn', faster: 'Nhanh hơn', audioFile: 'Chọn âm thanh từ thiết bị', openLink: 'Mở liên kết', loadLink: 'Phát âm thanh từ liên kết', tts: 'Nghe bằng giọng đọc tích hợp',
      ttsNote: 'Đây là giọng đọc tích hợp sẵn trong thiết bị nên chất lượng và cách phát âm khác nhau tùy thiết bị.', play: 'Phát', pause: 'Tạm dừng', back5: 'Lùi 5 giây',
      noAudio: 'Hãy tải tệp âm thanh hoặc mở liên kết để nghe.', badAudio: 'Không thể phát âm thanh này.', audioNote: 'Âm thanh không được lưu. Chỉ phát trên thiết bị này.', speed: 'Tốc độ' },
    ja: { ytStart: '動画の ▶ を押して始めてください。始めたあとは下のボタンも使えます。', ytNote: 'YouTube の動画です。このサイトには保存されません。', ytFail: '動画を読み込めません。下のリンクから YouTube で開いてください。', ytEmbed: 'この動画は他のサイトで再生できない設定です。下のリンクから YouTube で開いてください。', ytFile: 'ファイルとして開いたページでは YouTube を再生できません。http で始まるアドレスで開いてください。', ytOpen: 'YouTube で開く', rec: 'おすすめ', ttsWhen: '音声がないとき', slower: '遅く', faster: '速く', audioFile: '端末の音声ファイルをアップロード', openLink: 'リンクを開く', loadLink: 'リンクから音声を読み込む', tts: '内蔵音声で聞く',
      ttsNote: '端末に内蔵された音声を使うため、音質や発音は端末によって異なります。', play: '再生', pause: '一時停止', back5: '5秒戻る',
      noAudio: '音声ファイルをアップロードするか、リンクを開いて聞いてください。', badAudio: 'この音声は再生できません。', audioNote: '音声は保存されません。この端末でのみ再生されます。', speed: '速度' },
    es: { ytStart: 'Pulsa ▶ en el video para empezar. Después también funcionan los botones de abajo.', ytNote: 'Es un video de YouTube. No se guarda en este sitio.', ytFail: 'No se pudo cargar el video. Ábrelo en YouTube con el enlace de abajo.', ytEmbed: 'Este video no se puede reproducir en otros sitios. Ábrelo en YouTube con el enlace de abajo.', ytFile: 'YouTube no se reproduce en una página abierta como archivo. Ábrela desde una dirección que empiece por http.', ytOpen: 'Abrir en YouTube', rec: 'Recomendado', ttsWhen: 'Si no hay audio', slower: 'Más lento', faster: 'Más rápido', audioFile: 'Subir audio desde el dispositivo', openLink: 'Abrir enlace', loadLink: 'Cargar audio desde el enlace', tts: 'Escuchar con voz integrada',
      ttsNote: 'Se usa la voz integrada del dispositivo, por lo que la calidad y la pronunciación varían según el dispositivo.', play: 'Reproducir', pause: 'Pausar', back5: 'Retroceder 5 s',
      noAudio: 'Sube un archivo de audio o abre el enlace para escuchar.', badAudio: 'No se puede reproducir este audio.', audioNote: 'El audio no se guarda. Solo se reproduce en este dispositivo.', speed: 'Velocidad' },
    pt: { ytStart: 'Toque em ▶ no vídeo para começar. Depois, os botões abaixo também funcionam.', ytNote: 'Este é um vídeo do YouTube. Ele não é salvo neste site.', ytFail: 'Não foi possível carregar o vídeo. Abra no YouTube pelo link abaixo.', ytEmbed: 'Este vídeo não pode ser reproduzido em outros sites. Abra no YouTube pelo link abaixo.', ytFile: 'O YouTube não toca em uma página aberta como arquivo. Abra a partir de um endereço que comece com http.', ytOpen: 'Abrir no YouTube', rec: 'Recomendado', ttsWhen: 'Se não houver áudio', slower: 'Mais lento', faster: 'Mais rápido', audioFile: 'Enviar áudio do dispositivo', openLink: 'Abrir link', loadLink: 'Carregar áudio do link', tts: 'Ouvir com a voz integrada',
      ttsNote: 'Usa a voz integrada do dispositivo, então a qualidade e a pronúncia variam conforme o aparelho.', play: 'Reproduzir', pause: 'Pausar', back5: 'Voltar 5 s',
      noAudio: 'Envie um arquivo de áudio ou abra o link para ouvir.', badAudio: 'Não é possível reproduzir este áudio.', audioNote: 'O áudio não é salvo. Toca apenas neste dispositivo.', speed: 'Velocidade' },
  };
  Object.keys(A).forEach((k) => Object.assign(S[k], A[k]));

  const KEY = 'lf.lang';
  function detect() {
    let saved = null;
    try { saved = localStorage.getItem(KEY); } catch (e) { /* 저장 불가 환경 */ }
    if (saved && S[saved]) return saved;
    const nav = (navigator.language || 'ko').slice(0, 2).toLowerCase();
    return S[nav] ? nav : 'ko';
  }
  let cur = detect();

  const api = {
    LANGS,
    get lang() { return cur; },
    set(code) { if (S[code]) { cur = code; try { localStorage.setItem(KEY, code); } catch (e) { /* 무시 */ } } },
    /** 항상 한국어 (교사 화면용) */
    tk(key) { return S.ko[key] || key; },
    t(key) { return (S[cur] && S[cur][key]) || S.ko[key] || key; },
  };
  root.LF = root.LF || {};
  root.LF.i18n = api;
})(window);
