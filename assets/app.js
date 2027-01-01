/* =========================================================
   뷰티인 청주점 기출문제 — 정적 SPA (프레임워크 없음)
   데이터: data/{skin,hair,nail,makeup}.json
   저장: localStorage (beautyInExam.v1) · 월별 입장 잠금 (beautyInExam.unlockMonth)
   ========================================================= */
(function () {
  'use strict';

  /* ---------- 월별 입장 잠금 (매달 1일: 아래 두 줄만 교체) ---------- */
  const EXAM_PASS_MONTH = '2027-01';
  const EXAM_PASS_HASH = '2913ed7d4c8d889226fc287a5b2f0f8c60b7d553e031ca77036f2062d8d35373'; // sha256('3329')
  var UNLOCK_KEY = 'beautyInExam.unlockMonth';

  var LS_KEY = 'beautyInExam.v1';
  var CIRC = ['①', '②', '③', '④'];
  var SUBJECTS = [
    { id: 'skin', name: '피부', exam: '미용사(피부) 필기', ico: '피' },
    { id: 'hair', name: '헤어', exam: '미용사(헤어) 필기', ico: '헤' },
    { id: 'nail', name: '네일', exam: '미용사(네일) 필기', ico: '네' },
    { id: 'makeup', name: '메이크업', exam: '미용사(메이크업) 필기', ico: '메' }
  ];

  var SVG_OPEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
  var ICONS = {
    back: SVG_OPEN + '<path d="M15 5l-7 7 7 7"/></svg>',
    book: SVG_OPEN + '<path d="M12 6.5C10.3 5 8 4.5 4.5 4.5v13c3.5 0 5.8.5 7.5 2 1.7-1.5 4-2 7.5-2v-13c-3.5 0-5.8.5-7.5 2z"/><path d="M12 6.5v13"/></svg>',
    timer: SVG_OPEN + '<circle cx="12" cy="13" r="7.5"/><path d="M12 9.5V13l2.5 2M9.5 2.5h5"/></svg>',
    rotate: SVG_OPEN + '<path d="M4 12a8 8 0 0113.6-5.7L20 8.5"/><path d="M20 4v4.5h-4.5"/><path d="M20 12a8 8 0 01-13.6 5.7L4 15.5"/><path d="M4 20v-4.5h4.5"/></svg>',
    starFill: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3.6l2.55 5.25 5.75.82-4.15 4.05 1 5.73L12 16.72 6.85 19.45l1-5.73L3.7 9.67l5.75-.82z"/></svg>',
    grid: SVG_OPEN + '<rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/></svg>',
    check: SVG_OPEN + '<path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
  };

  /* ---------- 유틸 ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function circ(n) { return CIRC[n - 1] || ''; }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function fmtTime(sec) { sec = Math.max(0, Math.floor(sec)); return pad2(Math.floor(sec / 60)) + ':' + pad2(sec % 60); }
  function fmtDate(ts) { var d = new Date(ts); return d.getFullYear() + '.' + pad2(d.getMonth() + 1) + '.' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function fmtDateShort(ts) { var d = new Date(ts); return pad2(d.getMonth() + 1) + '.' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function fmtDur(sec) { sec = Math.max(0, Math.round(sec)); var m = Math.floor(sec / 60), s = sec % 60; return m > 0 ? m + '분 ' + s + '초' : s + '초'; }
  function fmtScore(v) { return String(Math.round(v * 10) / 10); }
  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
    return arr;
  }

  /* ---------- 저장소 ---------- */
  function freshStore() { return { v: 1, subjects: {}, session: { study: null, mock: null } }; }
  function loadStore() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (raw) {
        var s = JSON.parse(raw);
        if (s && s.v === 1) {
          s.subjects = s.subjects || {};
          s.session = s.session || {};
          if (s.session.study === undefined) s.session.study = null;
          if (s.session.mock === undefined) s.session.mock = null;
          return s;
        }
      }
    } catch (e) { /* 손상된 저장값은 초기화 */ }
    return freshStore();
  }
  var STORE = loadStore();
  function save() { try { localStorage.setItem(LS_KEY, JSON.stringify(STORE)); } catch (e) { /* 저장 불가(사생활 보호 모드 등) */ } }
  function S(sid) {
    if (!STORE.subjects[sid]) STORE.subjects[sid] = { stats: {}, wrong: {}, bookmarks: [], prefs: {}, mockHistory: [], lastMock: null };
    var x = STORE.subjects[sid];
    x.stats = x.stats || {}; x.wrong = x.wrong || {}; x.bookmarks = x.bookmarks || [];
    x.prefs = x.prefs || {}; x.mockHistory = x.mockHistory || [];
    if (x.lastMock === undefined) x.lastMock = null;
    return x;
  }

  /* ---------- 데이터 ---------- */
  var DATA = {};
  var currentRoute = { name: 'home' };
  var modalState = null;
  var timerInt = null;
  var showAllReview = false;
  var toastT = null;

  function prepareSubject(def, json) {
    var meta = (json && json.meta) || {};
    var rawQs = (json && Array.isArray(json.questions)) ? json.questions : [];
    var qs = rawQs.filter(function (q) {
      return q && q.id != null && Array.isArray(q.choices) && q.choices.length === 4 && q.answer >= 1 && q.answer <= 4 && q.question && q.subject;
    });
    var qmap = new Map();
    qs.forEach(function (q) { qmap.set(q.id, q); });
    var present = [];
    qs.forEach(function (q) { if (present.indexOf(q.subject) < 0) present.push(q.subject); });
    var subjects = present;
    if (Array.isArray(meta.subjects) && meta.subjects.length) {
      subjects = meta.subjects.filter(function (s) { return present.indexOf(s) >= 0; });
      present.forEach(function (s) { if (subjects.indexOf(s) < 0) subjects.push(s); });
    }
    var counts = {};
    subjects.forEach(function (s) { counts[s] = 0; });
    qs.forEach(function (q) { counts[q.subject] = (counts[q.subject] || 0) + 1; });
    return { def: def, meta: meta, questions: qs, qmap: qmap, subjects: subjects, counts: counts, available: qs.length > 0 };
  }

  function subjStats(sid) {
    var D = DATA[sid], st = S(sid).stats;
    var solved = 0, attempts = 0, correct = 0;
    var bySub = {};
    D.subjects.forEach(function (sub) { bySub[sub] = { total: D.counts[sub] || 0, solved: 0, attempts: 0, correct: 0 }; });
    for (var i = 0; i < D.questions.length; i++) {
      var q = D.questions[i], e = st[q.id], b = bySub[q.subject];
      if (!b) continue;
      if (e && e.a > 0) { solved++; attempts += e.a; correct += e.c; b.solved++; b.attempts += e.a; b.correct += e.c; }
    }
    var SS = S(sid);
    return {
      total: D.questions.length, solved: solved, attempts: attempts, correct: correct,
      rate: attempts ? Math.round(correct / attempts * 100) : 0,
      wrong: Object.keys(SS.wrong).length, bookmarks: SS.bookmarks.length, bySub: bySub
    };
  }

  function recordAnswer(sid, qid, chosen) {
    var D = DATA[sid], q = D.qmap.get(qid);
    var ok = chosen === q.answer;
    var SS = S(sid);
    var e = SS.stats[qid] || (SS.stats[qid] = { a: 0, c: 0, last: false });
    e.a++; if (ok) e.c++; e.last = ok; e.at = Date.now();
    if (!ok) SS.wrong[qid] = { chosen: chosen, at: Date.now() };
    save();
    return ok;
  }

  function sessionCounts(D, s) {
    var correct = 0, wrong = 0, answered = 0;
    for (var i = 0; i < s.ids.length; i++) {
      var qid = s.ids[i], a = s.answers[qid];
      if (a) { answered++; var q = D.qmap.get(qid); if (q && a === q.answer) correct++; else wrong++; }
    }
    return { correct: correct, wrong: wrong, answered: answered, total: s.ids.length };
  }

  /* ---------- 라우팅 ---------- */
  function parseRoute() {
    var raw = location.hash.replace(/^#\/?/, '');
    var parts = raw.split('?');
    var seg = parts[0].split('/').filter(Boolean).map(function (x) { try { return decodeURIComponent(x); } catch (e) { return x; } });
    var query = new URLSearchParams(parts[1] || '');
    if (!seg.length) return { name: 'home' };
    var sid = seg[0];
    if (!DATA[sid]) return { name: 'home' };
    var sec = seg[1] || 'subject';
    if (['subject', 'study', 'mock', 'result', 'wrong'].indexOf(sec) < 0) return { name: 'subject', sid: sid };
    return { name: sec, sid: sid, query: query };
  }

  function go(href) {
    if (!href) return;
    if (location.hash === href) renderView();
    else location.hash = href;
  }

  function clearTimer() { if (timerInt) { clearInterval(timerInt); timerInt = null; } }

  /* ---------- 렌더 ---------- */
  function renderView(opts) {
    opts = opts || {};
    clearTimer();
    if (modalState) closeModal();
    var route = parseRoute();
    currentRoute = route;
    document.body.dataset.route = route.name;
    var backBtn = $('#back-btn');
    if (backBtn) backBtn.hidden = (route.name === 'home');

    var html = '';
    var sid = route.sid;
    if (route.name === 'home') html = homeHTML();
    else if (route.name === 'subject') html = subjectHTML(sid);
    else if (route.name === 'study') html = studyRouteHTML(sid);
    else if (route.name === 'mock') {
      html = mockRouteHTML(sid);
      if (html == null) return; // 자동 제출로 라우트 이동 중
    }
    else if (route.name === 'result') html = resultHTML(sid);
    else if (route.name === 'wrong') html = wrongHTML(sid, route.query && route.query.get('tab') === 'bookmark' ? 'bookmark' : 'wrong');

    var y = window.scrollY;
    $('#view').innerHTML = html;
    window.scrollTo(0, opts.keepScroll ? y : 0);

    if (route.name === 'mock' && STORE.session.mock && !STORE.session.mock.pausedAt) {
      tickMock();
      timerInt = setInterval(tickMock, 250);
    }
  }

  /* ---------- 홈 ---------- */
  function homeHTML() {
    var activeDefs = SUBJECTS.filter(function (d) { return DATA[d.id] && DATA[d.id].available; });
    var active = activeDefs.map(function (d) { return d.id; });
    var bank = 0, solved = 0, attempts = 0, correct = 0, wrong = 0, books = 0;
    active.forEach(function (id) {
      var st = subjStats(id);
      bank += st.total; solved += st.solved; attempts += st.attempts; correct += st.correct; wrong += st.wrong; books += st.bookmarks;
    });
    var rate = attempts ? Math.round(correct / attempts * 100) : 0;
    var pct = bank ? Math.round(solved / bank * 100) : 0;
    var heroDesc;
    if (activeDefs.length) {
      var counts = activeDefs.map(function (d) { return subjStats(d.id).total; });
      var names = activeDefs.map(function (d) { return d.name; });
      var sameCount = counts.every(function (n) { return n === counts[0]; });
      if (sameCount && activeDefs.length > 1) {
        heroDesc = names.join('·') + ' 각 ' + counts[0].toLocaleString() + '문제 기출';
      } else if (sameCount) {
        heroDesc = names[0] + ' ' + counts[0].toLocaleString() + '문제 기출';
      } else {
        heroDesc = activeDefs.map(function (d, i) { return d.name + ' ' + counts[i].toLocaleString() + '제'; }).join(' · ') + ' 기출';
      }
    } else {
      heroDesc = '문제은행 준비 중';
    }
    heroDesc += ' — 즉시 채점 · 해설 · 오답노트';
    var lastMock = null;
    active.forEach(function (id) {
      var m = S(id).lastMock;
      if (m && (!lastMock || m.at > lastMock.at)) lastMock = Object.assign({ sid: id }, m);
    });
    var mockCell = lastMock
      ? '<b class="' + (lastMock.passed ? 'ok' : 'ng') + '">' + fmtScore(lastMock.score) + '점 ' + (lastMock.passed ? '합격' : '불합격') + '</b>'
      : '<b class="zero">—</b>';

    var cards = SUBJECTS.map(function (def) {
      var D = DATA[def.id];
      if (!D) return '';
      var target = (D.meta && D.meta.targetCount) || 1000;
      if (!D.available) {
        return '<button class="subj-card is-soon" type="button" data-act="open-subject" data-id="' + def.id + '" aria-disabled="true">' +
          '<span class="sc-top"><span class="sc-ico">' + def.ico + '</span><span class="sc-badge soon">준비 중</span></span>' +
          '<span class="sc-name">' + esc(def.name) + '</span>' +
          '<span class="sc-exam">' + esc(def.exam) + '</span>' +
          '<span class="sc-count"><b>0</b> / ' + target.toLocaleString() + '문항</span>' +
          '<span class="bar sm sc-bar"><i style="width:0%"></i></span>' +
          '<span class="sc-meta">문제은행 준비 중</span>' +
          '</button>';
      }
      var st = subjStats(def.id);
      var p = st.total ? Math.round(st.solved / st.total * 100) : 0;
      var meta = st.solved > 0 ? ('정답률 ' + st.rate + '% · 오답 ' + st.wrong) : '아직 안 푼 문제';
      return '<button class="subj-card" type="button" data-act="open-subject" data-id="' + def.id + '">' +
        '<span class="sc-top"><span class="sc-ico">' + def.ico + '</span><span class="sc-badge ok">학습 가능</span></span>' +
        '<span class="sc-name">' + esc(def.name) + '</span>' +
        '<span class="sc-exam">' + esc(def.exam) + '</span>' +
        '<span class="sc-count"><b>' + st.total.toLocaleString() + '</b> / ' + target.toLocaleString() + '문항</span>' +
        '<span class="bar sm sc-bar"><i style="width:' + p + '%"></i></span>' +
        '<span class="sc-meta">' + meta + '</span>' +
        '</button>';
    }).join('');

    return '' +
      '<section class="hero card">' +
        '<div class="hero-eyebrow">미용사 국가기술자격 필기</div>' +
        '<h1 class="hero-title">뷰티인 청주점 기출문제</h1>' +
        '<p class="hero-sub">뷰티인미용학원 청주캠퍼스점 · 2027 출제기준 기반 실전 문제은행</p>' +
        '<p class="hero-desc">' + esc(heroDesc) + '</p>' +
      '</section>' +

      '<section class="section">' +
        '<div class="sec-head"><h2>학습 현황</h2><span class="sec-note">이 기기에 자동 저장</span></div>' +
        '<div class="card">' +
          '<div class="pc-top">' +
            '<div><div class="pc-label">전체 학습 진행률</div>' +
            '<div class="pc-num">' + solved.toLocaleString() + '<small>/ ' + bank.toLocaleString() + '문항</small></div></div>' +
            '<div class="pc-ring" style="--p:' + pct + '"><b>' + pct + '%</b></div>' +
          '</div>' +
          '<div class="bar pc-bar"><i style="width:' + pct + '%"></i></div>' +
          '<div class="pc-grid">' +
            '<div class="pc-cell"><span>정답률</span><b class="' + (attempts ? '' : 'zero') + '">' + (attempts ? rate + '%' : '—') + '</b></div>' +
            '<div class="pc-cell"><span>오답</span><b class="' + (wrong ? 'ng' : 'zero') + '">' + (wrong ? wrong + '문항' : '—') + '</b></div>' +
            '<div class="pc-cell"><span>북마크</span><b class="' + (books ? '' : 'zero') + '">' + (books ? books + '문항' : '—') + '</b></div>' +
            '<div class="pc-cell"><span>모의고사</span>' + mockCell + '</div>' +
          '</div>' +
        '</div>' +
      '</section>' +

      '<section class="section">' +
        '<div class="sec-head"><h2>과목 선택</h2><span class="sec-note">피부·헤어·네일·메이크업</span></div>' +
        '<div class="subj-grid">' + cards + '</div>' +
      '</section>';
  }

  /* ---------- 과목 허브 ---------- */
  function soonHTML(sid) {
    var D = DATA[sid], def = D.def;
    return '<div class="narrow"><div class="card soon-card">' +
      '<div class="soon-ico">' + def.ico + '</div>' +
      '<h1>' + esc(def.name) + ' 기출문제</h1>' +
      '<div class="pill-row" style="justify-content:center"><span class="pill gold">준비 중</span></div>' +
      '<p>' + esc((D.meta && D.meta.note) || '문제은행을 준비 중입니다.') + '</p>' +
      '<button class="btn ghost" type="button" data-act="go" data-href="#/">홈으로 돌아가기</button>' +
      '</div></div>';
  }

  function subjectHTML(sid) {
    var D = DATA[sid], M = D.meta;
    if (!D.available) return soonHTML(sid);
    var st = subjStats(sid), SS = S(sid);
    var pct = st.total ? Math.round(st.solved / st.total * 100) : 0;
    var mock = M.mock || {};
    var mockMin = mock.minutes || 60, mockCount = mock.count || 60;
    var studySess = (STORE.session.study && STORE.session.study.sid === sid && !STORE.session.study.done) ? STORE.session.study : null;
    var mockSess = (STORE.session.mock && STORE.session.mock.sid === sid) ? STORE.session.mock : null;
    var mockRemainSec = mockSess ? Math.max(0, Math.ceil((mockSess.endAt - (mockSess.pausedAt || Date.now())) / 1000)) : 0;

    var subjRows = D.subjects.map(function (sub) {
      var b = st.bySub[sub];
      var bp = b.total ? Math.round(b.solved / b.total * 100) : 0;
      var br = b.attempts ? Math.round(b.correct / b.attempts * 100) : 0;
      var num = b.solved ? ('푼 문제 <b>' + b.solved + '</b>/' + b.total.toLocaleString() + ' · 정답률 <b>' + br + '%</b>') : ('<b>' + b.total.toLocaleString() + '</b>문항');
      return '<div class="srow">' +
        '<div class="srow-top"><span class="srow-name">' + esc(sub) + '</span><span class="srow-num">' + num + '</span></div>' +
        '<div class="bar sm"><i style="width:' + bp + '%"></i></div>' +
        '</div>';
    }).join('');

    var historyRows = SS.mockHistory.slice(0, 3).map(function (h) {
      return '<div class="mh-row">' +
        '<span class="mh-date">' + fmtDateShort(h.at) + '</span>' +
        '<span class="mh-score">' + fmtScore(h.score) + '점</span>' +
        '<span class="mh-badge pill ' + (h.passed ? 'ok' : 'ng') + '">' + (h.passed ? '합격' : '불합격') + '</span>' +
        '</div>';
    }).join('');

    var historySection = SS.mockHistory.length ?
      '<section class="section">' +
        '<div class="sec-head"><h2>최근 모의고사</h2><span class="sec-note">합격 기준 ' + (mock.passScore || 60) + '점</span></div>' +
        '<div class="card">' + historyRows +
          (SS.lastMock ? '<div class="card-foot"><button class="link-btn" type="button" data-act="go" data-href="#/' + sid + '/result">최근 결과 자세히 보기 →</button></div>' : '') +
        '</div>' +
      '</section>' : '';

    return '<div class="narrow">' +
      '<section class="card sub-hero">' +
        '<div class="pill-row"><span class="pill gold">' + esc(M.examName || D.def.exam) + '</span><span class="pill">2027 출제기준 반영</span></div>' +
        '<h1>' + esc(M.title || (D.def.name + ' 실전 예상·변형 문제')) + '</h1>' +
        '<p class="sh-meta">객관식 4지택일 · ' + st.total.toLocaleString() + '문항 · ' + D.subjects.length + '개 주요항목</p>' +
        '<div class="sh-progress">' +
          '<div class="sh-progress-top"><span>학습 진행률</span><span><b>' + st.solved + '</b> / ' + st.total.toLocaleString() + '문항 · 정답률 <b>' + (st.attempts ? st.rate + '%' : '—') + '</b></span></div>' +
          '<div class="bar"><i style="width:' + pct + '%"></i></div>' +
        '</div>' +
      '</section>' +

      '<section class="section">' +
        '<div class="sec-head"><h2>학습 모드</h2><span class="sec-note">기록은 이 기기에 저장</span></div>' +
        '<div class="mode-grid">' +
          '<button class="mode" type="button" data-act="go" data-href="#/' + sid + '/study">' +
            '<span class="mode-ico">' + ICONS.book + '</span>' +
            '<span class="mode-title">과목별 풀기</span>' +
            '<span class="mode-desc">' + (studySess ? ('이어서 풀기 · ' + (studySess.idx + 1) + '번째 문항') : '과목·난이도 고르기 · 즉시 채점·해설') + '</span>' +
            '<span class="mode-foot' + (studySess ? ' busy' : '') + '">' + (studySess ? '이어서 풀기 →' : st.total.toLocaleString() + '문항 →') + '</span>' +
          '</button>' +
          '<button class="mode" type="button" data-act="go" data-href="#/' + sid + '/mock">' +
            (mockSess ? '<span class="mode-badge">응시 중</span>' : '') +
            '<span class="mode-ico">' + ICONS.timer + '</span>' +
            '<span class="mode-title">실전 모의고사</span>' +
            '<span class="mode-desc">' + (mockSess ? ('응시 중 · 남은 시간 ' + fmtTime(mockRemainSec)) : '실제 비율 60문항 · 60분 타이머') + '</span>' +
            '<span class="mode-foot' + (mockSess ? ' busy' : '') + '">' + (mockSess ? '이어서 응시 →' : mockCount + '문항 · ' + mockMin + '분 →') + '</span>' +
          '</button>' +
          '<button class="mode" type="button" data-act="go" data-href="#/' + sid + '/wrong">' +
            '<span class="mode-ico alt">' + ICONS.rotate + '</span>' +
            '<span class="mode-title">오답노트</span>' +
            '<span class="mode-desc">틀린 문제 자동 저장 · 다시 풀고 빼기</span>' +
            '<span class="mode-foot">오답 ' + st.wrong + '문항 →</span>' +
          '</button>' +
          '<button class="mode" type="button" data-act="go" data-href="#/' + sid + '/wrong?tab=bookmark">' +
            '<span class="mode-ico alt">' + ICONS.starFill + '</span>' +
            '<span class="mode-title">북마크</span>' +
            '<span class="mode-desc">★ 표시한 문제만 모아 보기</span>' +
            '<span class="mode-foot">' + st.bookmarks + '문항 →</span>' +
          '</button>' +
        '</div>' +
      '</section>' +

      '<section class="section">' +
        '<div class="sec-head"><h2>과목별 현황</h2><span class="sec-note">' + st.solved + '문항 풀이</span></div>' +
        '<div class="card stat-list">' + subjRows + '</div>' +
      '</section>' +

      historySection +

      '<div class="reset-zone"><button class="btn-text-danger" type="button" data-act="reset-open">학습 기록 초기화</button></div>' +
      '</div>';
  }

  /* ---------- 과목별 풀기: 설정 ---------- */
  function normFilter(D, p) {
    var subject = p.subject || '', diff = p.diff || '', order = p.order === 'random' ? 'random' : 'seq';
    if (subject && D.subjects.indexOf(subject) < 0) subject = '';
    if (diff && !D.questions.some(function (q) { return q.difficulty === diff; })) diff = '';
    return { subject: subject, diff: diff, order: order };
  }
  function filterIds(D, f) {
    var arr = D.questions.filter(function (q) {
      return (!f.subject || q.subject === f.subject) && (!f.diff || q.difficulty === f.diff);
    });
    if (f.order === 'random') arr = shuffle(arr.slice());
    return arr.map(function (q) { return q.id; });
  }
  function filterLabel(f) {
    return (f.subject || '전체 과목') + ' · ' + (f.diff ? '난이도 ' + f.diff : '전체 난이도') + ' · ' + (f.order === 'random' ? '랜덤' : '순서대로');
  }

  function studySetupHTML(sid) {
    var D = DATA[sid];
    var f = normFilter(D, S(sid).prefs || {});
    function countFor(sf, df) {
      return D.questions.filter(function (q) { return (!sf || q.subject === sf) && (!df || q.difficulty === df); }).length;
    }
    var diffs = [];
    D.questions.forEach(function (q) { if (diffs.indexOf(q.difficulty) < 0) diffs.push(q.difficulty); });

    var subjChips = [''].concat(D.subjects).map(function (s) {
      var n = countFor(s, f.diff);
      return '<button class="chip-opt' + (f.subject === s ? ' active' : '') + '" type="button" data-act="set-filter" data-k="subject" data-v="' + esc(s) + '">' + esc(s || '전체') + '<span class="chip-n">' + n.toLocaleString() + '</span></button>';
    }).join('');

    var diffChips = [''].concat(diffs).map(function (d) {
      var n = countFor(f.subject, d);
      return '<button class="chip-opt' + (f.diff === d ? ' active' : '') + '" type="button" data-act="set-filter" data-k="diff" data-v="' + esc(d) + '">' + esc(d ? '난이도 ' + d : '전체') + '<span class="chip-n">' + n.toLocaleString() + '</span></button>';
    }).join('');

    var orderChips = [['seq', '순서대로'], ['random', '랜덤 섞기']].map(function (o) {
      return '<button class="chip-opt' + (f.order === o[0] ? ' active' : '') + '" type="button" data-act="set-filter" data-k="order" data-v="' + o[0] + '">' + o[1] + '</button>';
    }).join('');

    var total = countFor(f.subject, f.diff);

    return '<div class="narrow">' +
      '<div class="qhead" style="margin-bottom:10px">' +
        '<button class="icon-btn" type="button" data-act="go" data-href="#/' + sid + '" aria-label="뒤로">' + ICONS.back + '</button>' +
        '<div class="qhead-title" style="font-size:18px">과목별 풀기</div>' +
      '</div>' +
      '<p class="setup-tip">과목과 난이도를 고르면 그 범위에서 한 문제씩 풀 수 있어요. 보기를 누르면 바로 채점되고 해설·오답 포인트가 열립니다.</p>' +
      '<div class="card setup-card"><div class="field-label">과목 <small>' + esc(D.meta.examName || D.def.exam) + '</small></div><div class="chips">' + subjChips + '</div></div>' +
      '<div class="card setup-card"><div class="field-label">난이도</div><div class="chips">' + diffChips + '</div></div>' +
      '<div class="card setup-card"><div class="field-label">출제 순서</div><div class="chips">' + orderChips + '</div></div>' +
      '<div class="setup-summary">선택한 범위 <b>' + total.toLocaleString() + '문항</b></div>' +
      '<button class="btn primary block" type="button" data-act="study-start"' + (total ? '' : ' disabled') + '>' + total.toLocaleString() + '문항 시작하기</button>' +
      '</div>';
  }

  function startStudyFromPrefs(sid) {
    var D = DATA[sid];
    var f = normFilter(D, S(sid).prefs || {});
    var ids = filterIds(D, f);
    if (!ids.length) { toast('조건에 맞는 문제가 없어요.'); return; }
    STORE.session.study = { sid: sid, mode: 'study', ids: ids, idx: 0, answers: {}, filter: f, label: filterLabel(f), startedAt: Date.now(), done: false };
    save();
    go('#/' + sid + '/study');
  }

  function startWrongSession(sid) {
    var SS = S(sid);
    var ids = Object.keys(SS.wrong).map(Number).sort(function (a, b) { return a - b; });
    if (!ids.length) { toast('오답노트가 비어 있어요.'); return; }
    STORE.session.study = { sid: sid, mode: 'wrong', ids: ids, idx: 0, answers: {}, label: '오답노트 다시 풀기', startedAt: Date.now(), done: false };
    save();
    go('#/' + sid + '/study');
  }

  function startBookmarkSession(sid) {
    var SS = S(sid);
    var ids = SS.bookmarks.slice();
    if (!ids.length) { toast('북마크한 문제가 없어요.'); return; }
    STORE.session.study = { sid: sid, mode: 'bookmark', ids: ids, idx: 0, answers: {}, label: '북마크 풀기', startedAt: Date.now(), done: false };
    save();
    go('#/' + sid + '/study');
  }

  function restartStudy(sid) {
    var s = STORE.session.study;
    if (!s) return;
    if (s.mode === 'wrong') { startWrongSession(sid); return; }
    if (s.mode === 'bookmark') { startBookmarkSession(sid); return; }
    startStudyFromPrefs(sid);
  }

  /* ---------- 과목별 풀기: 문제 화면 ---------- */
  function trapDetailsHTML(q) {
    return '<details class="trap">' +
      '<summary><span>오답 포인트 (함정)</span><span class="trap-hint"><span class="when-closed">펼쳐 보기</span><span class="when-open">접기</span><span class="chev">▾</span></span></summary>' +
      '<p>' + esc(q.trap) + '</p>' +
      '</details>';
  }

  function studyRouteHTML(sid) {
    var D = DATA[sid];
    if (!D.available) return soonHTML(sid);
    var s = STORE.session.study;
    if (!s || s.sid !== sid) return studySetupHTML(sid);
    if (s.done) return studyDoneHTML(sid, s);
    return studyQuizHTML(sid, s);
  }

  function studyQuizHTML(sid, s) {
    var D = DATA[sid];
    var qid = s.ids[s.idx];
    var q = D.qmap.get(qid);
    if (!q) return studyDoneHTML(sid, s);
    var total = s.ids.length;
    var chosen = s.answers[qid] || 0;
    var answered = chosen > 0;
    var ok = answered && chosen === q.answer;
    var SS = S(sid);
    var inWrong = Object.prototype.hasOwnProperty.call(SS.wrong, String(qid));
    var bookmarked = SS.bookmarks.indexOf(qid) >= 0;
    var stats = sessionCounts(D, s);
    var modeTitle = s.mode === 'wrong' ? '오답노트 다시 풀기' : (s.mode === 'bookmark' ? '북마크 풀기' : '과목별 풀기');
    var pct = total ? Math.round((s.idx + 1) / total * 100) : 0;

    var choices = q.choices.map(function (c, i) {
      var n = i + 1, cls = 'choice';
      if (answered) { if (n === q.answer) cls += ' is-correct'; else if (n === chosen) cls += ' is-wrong'; else cls += ' is-dim'; }
      return '<button class="' + cls + '" type="button" data-act="choose" data-i="' + n + '"' + (answered ? ' disabled' : '') + '>' +
        '<span class="cmark">' + CIRC[i] + '</span><span class="ctext">' + esc(c) + '</span></button>';
    }).join('');

    var result = '';
    if (answered) {
      result = '<div class="verdict ' + (ok ? 'ok' : 'ng') + '" role="status">' +
          '<div class="verdict-row">' +
            '<span class="verdict-badge">' + (ok ? '정답' : '오답') + '</span>' +
            '<span class="verdict-msg">' + (ok ? '맞혔어요!' : '아쉬워요, 정답을 확인하세요') + '</span>' +
            '<span class="verdict-ans">정답 ' + circ(q.answer) + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="explain">' +
          '<h3>해설</h3>' +
          '<p>' + esc(q.explanation) + '</p>' +
          trapDetailsHTML(q) +
          (ok && inWrong ? '<button class="btn okline block" type="button" data-act="remove-wrong" data-qid="' + q.id + '">오답노트에서 빼기</button>' : '') +
        '</div>';
    }

    return '<div class="quiz">' +
      '<div class="qhead">' +
        '<button class="icon-btn" type="button" data-act="study-leave" aria-label="과목 홈으로 나가기">' + ICONS.back + '</button>' +
        '<div class="qhead-title">' + modeTitle + ' <span style="color:var(--ink-3);font-weight:600">· ' + esc(s.label || '') + '</span></div>' +
        '<button class="icon-btn" type="button" data-act="jump-open" aria-label="문항 번호 점프">' + ICONS.grid + '</button>' +
      '</div>' +
      '<div class="qprogress">' +
        '<span class="qp-main">' + (s.idx + 1) + ' / ' + total + '</span>' +
        '<div class="bar sm"><i style="width:' + pct + '%"></i></div>' +
        '<span class="qp-right">정답 <span class="ok-t">' + stats.correct + '</span> · 오답 <span class="ng-t">' + stats.wrong + '</span></span>' +
      '</div>' +
      '<article class="qcard">' +
        '<div class="qmeta">' +
          '<span class="tag tag-subj">' + esc(q.subject) + '</span>' +
          '<span class="tag tag-diff">난이도 ' + esc(q.difficulty) + '</span>' +
          (q.topic ? '<span class="tag tag-ghost">' + esc(q.topic) + '</span>' : '') +
          '<span class="qno">은행 #' + q.id + '</span>' +
          '<button class="star-btn' + (bookmarked ? ' on' : '') + '" type="button" data-act="toggle-bookmark" aria-label="북마크" aria-pressed="' + (bookmarked ? 'true' : 'false') + '">★</button>' +
        '</div>' +
        '<h2 class="qtext">' + esc(q.question) + '</h2>' +
        '<div class="choices">' + choices + '</div>' +
        result +
      '</article>' +
      '<div class="quiz-foot"><div class="quiz-foot-in">' +
        '<button class="btn ghost qf-prev" type="button" data-act="study-prev"' + (s.idx === 0 ? ' disabled' : '') + '>이전</button>' +
        '<button class="btn primary qf-next" type="button" data-act="study-next"' + (answered ? '' : ' disabled') + '>' + (s.idx === total - 1 ? '학습 결과 보기' : '다음 문제 →') + '</button>' +
      '</div></div>' +
      '</div>';
  }

  function studyDoneHTML(sid, s) {
    var D = DATA[sid];
    var c = sessionCounts(D, s);
    var rate = c.answered ? Math.round(c.correct / c.answered * 100) : 0;
    return '<div class="narrow"><div class="card done-card">' +
      '<div class="done-ico">' + ICONS.check + '</div>' +
      '<h1>학습 완료!</h1>' +
      '<p class="done-sub">' + esc(s.label || '') + ' · ' + c.total + '문항</p>' +
      '<div class="done-stats">' +
        '<div><span>정답</span><b class="c-ok">' + c.correct + '</b></div>' +
        '<div><span>오답</span><b class="c-ng">' + c.wrong + '</b></div>' +
        '<div><span>정답률</span><b>' + rate + '%</b></div>' +
      '</div>' +
      '<div class="done-actions">' +
        '<button class="btn primary block" type="button" data-act="study-again">같은 범위 다시 풀기</button>' +
        '<button class="btn soft block" type="button" data-act="go" data-href="#/' + sid + '/wrong">오답노트 보기 (' + Object.keys(S(sid).wrong).length + '문항)</button>' +
        '<button class="btn ghost block" type="button" data-act="study-exit">과목 홈으로</button>' +
      '</div>' +
      '</div></div>';
  }

  /* ---------- 실전 모의고사 ---------- */
  function mockRemain(endAt) { return Math.max(0, Math.ceil((endAt - Date.now()) / 1000)); }

  function buildMockIds(D) {
    var mock = D.meta.mock || {};
    var count = Math.min(mock.count || 60, D.questions.length);
    var groups = {};
    D.questions.forEach(function (q) { (groups[q.subject] || (groups[q.subject] = [])).push(q.id); });
    var present = Object.keys(groups);
    var alloc = {};
    var quota = mock.subjectQuota;
    if (quota && Object.keys(quota).length) {
      var qTotal = present.reduce(function (a, s) { return a + (quota[s] || 0); }, 0);
      if (qTotal > 0) {
        var raw = {}, sum = 0;
        present.forEach(function (s) { raw[s] = (quota[s] || 0) * count / qTotal; alloc[s] = Math.min(groups[s].length, Math.floor(raw[s])); sum += alloc[s]; });
        var rest = count - sum;
        var order = present.slice().sort(function (a, b) { return (raw[b] - alloc[b]) - (raw[a] - alloc[a]); });
        for (var k = 0; k < order.length && rest > 0; k++) {
          var s = order[k];
          if (alloc[s] < groups[s].length) { alloc[s]++; rest--; }
        }
      }
    }
    var ids = [];
    present.forEach(function (s) {
      var n = alloc[s] || 0;
      if (n > 0) ids = ids.concat(shuffle(groups[s].slice()).slice(0, n));
    });
    if (ids.length < count) {
      var used = new Set(ids);
      var restPool = shuffle(D.questions.map(function (q) { return q.id; }).filter(function (id) { return !used.has(id); }));
      ids = ids.concat(restPool.slice(0, count - ids.length));
    }
    return shuffle(ids.slice(0, count));
  }

  function startMock(sid) {
    var D = DATA[sid];
    if (!D || !D.available) return;
    var mock = D.meta.mock || {};
    var minutes = mock.minutes || 60;
    var ids = buildMockIds(D);
    if (!ids.length) { toast('출제할 문제가 없어요.'); return; }
    var now = Date.now();
    STORE.session.mock = { sid: sid, ids: ids, answers: {}, idx: 0, startedAt: now, endAt: now + minutes * 60000, pausedAt: null, pauseAccum: 0 };
    showAllReview = false;
    save();
    go('#/' + sid + '/mock');
  }

  function mockRouteHTML(sid) {
    var D = DATA[sid];
    if (!D.available) return soonHTML(sid);
    var s = STORE.session.mock;
    if (s) {
      if (s.sid !== sid) { STORE.session.mock = null; save(); return mockIntroHTML(sid); }
      if (s.pausedAt) { // 새로고침 등으로 일시정지 상태로 돌아오면 그 자리에서 이어서
        var delta = Date.now() - s.pausedAt;
        s.endAt += delta; s.pauseAccum = (s.pauseAccum || 0) + delta; s.pausedAt = null; save();
      }
      if (mockRemain(s.endAt) <= 0) { submitMock(true); return null; }
      return mockExamHTML(sid, s);
    }
    return mockIntroHTML(sid);
  }

  function mockIntroHTML(sid) {
    var D = DATA[sid];
    var mock = D.meta.mock || {};
    var count = mock.count || 60, minutes = mock.minutes || 60, passScore = mock.passScore || 60;
    var passCount = mock.passCount || Math.ceil(count * passScore / 100);
    var quota = mock.subjectQuota || {};
    var quotaChips = Object.keys(quota).map(function (k) { return '<span class="quota-chip">' + esc(k) + ' ' + quota[k] + '</span>'; }).join('');
    var last = S(sid).lastMock;

    return '<div class="narrow">' +
      '<div class="qhead" style="margin-bottom:10px">' +
        '<button class="icon-btn" type="button" data-act="go" data-href="#/' + sid + '" aria-label="뒤로">' + ICONS.back + '</button>' +
        '<div class="qhead-title" style="font-size:18px">실전 모의고사</div>' +
      '</div>' +
      '<section class="card">' +
        '<div class="rules">' +
          '<div class="rule"><span class="rule-ico">1</span><div><b>출제</b> — 실제 시험 비율로 ' + count + '문항을 랜덤 출제합니다.' + (quotaChips ? '<div class="quota-line">' + quotaChips + '</div>' : '') + '</div></div>' +
          '<div class="rule"><span class="rule-ico">2</span><div><b>시간</b> — ' + minutes + '분 타이머. 일시정지할 수 있고, 시간이 끝나면 자동 제출됩니다.</div></div>' +
          '<div class="rule"><span class="rule-ico">3</span><div><b>합격 기준</b> — 100점 만점 ' + passScore + '점 이상, ' + count + '문항 중 ' + passCount + '문항 이상 정답.</div></div>' +
          '<div class="rule"><span class="rule-ico">4</span><div><b>채점</b> — 시험 중에는 정답을 알려주지 않습니다. 제출하면 과목별 정답률과 틀린 문제 해설을 보여 드려요.</div></div>' +
          '<div class="rule"><span class="rule-ico">5</span><div><b>오답노트</b> — 틀린 문항과 미응답 문항은 오답노트에 자동 저장됩니다.</div></div>' +
        '</div>' +
      '</section>' +
      '<div style="margin-top:16px"><button class="btn primary block" type="button" data-act="mock-start">모의고사 시작하기</button></div>' +
      (last ? '<section class="section">' +
        '<div class="sec-head"><h2>최근 응시 결과</h2><span class="sec-note">' + esc(fmtDate(last.at)) + '</span></div>' +
        '<div class="card"><div class="mh-row">' +
          '<span class="mh-score" style="font-size:19px">' + fmtScore(last.score) + '점</span>' +
          '<span class="pill ' + (last.passed ? 'ok' : 'ng') + '">' + (last.passed ? '합격' : '불합격') + '</span>' +
          '<span class="mh-date" style="width:auto;margin-left:auto">' + last.correct + '/' + last.total + '문항</span>' +
          '<button class="mh-btn" type="button" data-act="go" data-href="#/' + sid + '/result">결과 보기</button>' +
        '</div></div>' +
      '</section>' : '') +
      '</div>';
  }

  function mockExamHTML(sid, s) {
    var D = DATA[sid];
    var qid = s.ids[s.idx];
    var q = D.qmap.get(qid);
    if (!q) return mockIntroHTML(sid);
    var total = s.ids.length;
    var my = s.answers[qid] || 0;
    var answeredCount = Object.keys(s.answers).filter(function (k) { return s.answers[k]; }).length;
    var rem = mockRemain(s.endAt);
    var pct = total ? Math.round((s.idx + 1) / total * 100) : 0;
    var lastQ = s.idx === total - 1;

    var choices = q.choices.map(function (c, i) {
      var n = i + 1;
      return '<button class="choice' + (my === n ? ' is-selected' : '') + '" type="button" data-act="choose" data-i="' + n + '">' +
        '<span class="cmark">' + CIRC[i] + '</span><span class="ctext">' + esc(c) + '</span></button>';
    }).join('');

    return '<div class="quiz mock">' +
      '<div class="qhead">' +
        '<button class="icon-btn" type="button" data-act="mock-exit" aria-label="모의고사 나가기">' + ICONS.back + '</button>' +
        '<div class="qhead-title">실전 모의고사 <span style="color:var(--ink-3);font-weight:600">· ' + esc(D.meta.examName || D.def.exam) + '</span></div>' +
      '</div>' +
      '<div class="mock-status">' +
        '<div class="timer-wrap"><span class="timer-label">남은 시간</span><span class="timer' + (rem <= 300 ? ' low' : '') + '" id="mock-timer">' + fmtTime(rem) + '</span></div>' +
        '<button class="btn ghost sm" type="button" data-act="mock-pause">일시정지</button>' +
        '<button class="btn gold sm" type="button" data-act="mock-submit">제출</button>' +
      '</div>' +
      '<div class="qprogress">' +
        '<span class="qp-main">' + (s.idx + 1) + ' / ' + total + '</span>' +
        '<div class="bar sm"><i style="width:' + pct + '%"></i></div>' +
        '<span class="qp-right">답안 <b>' + answeredCount + '</b> / ' + total + '</span>' +
      '</div>' +
      '<article class="qcard">' +
        '<div class="qmeta">' +
          '<span class="tag tag-subj">' + esc(q.subject) + '</span>' +
          '<span class="tag tag-diff">난이도 ' + esc(q.difficulty) + '</span>' +
          (q.topic ? '<span class="tag tag-ghost">' + esc(q.topic) + '</span>' : '') +
        '</div>' +
        '<h2 class="qtext">' + esc(q.question) + '</h2>' +
        '<div class="choices">' + choices + '</div>' +
      '</article>' +
      '<div class="quiz-foot"><div class="quiz-foot-in">' +
        '<button class="btn ghost qf-prev" type="button" data-act="mock-prev"' + (s.idx === 0 ? ' disabled' : '') + '>이전</button>' +
        '<button class="btn soft qf-mid" type="button" data-act="jump-open">답안지 <b>' + answeredCount + '/' + total + '</b></button>' +
        (lastQ
          ? '<button class="btn primary qf-next" type="button" data-act="mock-submit">제출하기</button>'
          : '<button class="btn primary qf-next" type="button" data-act="mock-next">다음 →</button>') +
      '</div></div>' +
      '</div>';
  }

  function tickMock() {
    var s = STORE.session.mock;
    if (!s || s.pausedAt) return;
    var rem = mockRemain(s.endAt);
    var el = document.getElementById('mock-timer');
    if (el) { el.textContent = fmtTime(rem); el.classList.toggle('low', rem <= 300); }
    if (rem <= 0) { clearTimer(); submitMock(true); }
  }

  function pauseMock() {
    var s = STORE.session.mock;
    if (!s || s.pausedAt) return;
    s.pausedAt = Date.now();
    save();
    clearTimer();
    openModal(
      '<div class="modal-eyebrow">일시정지</div>' +
      '<div class="pause-time">' + fmtTime(mockRemain(s.endAt)) + '</div>' +
      '<p style="text-align:center">타이머가 멈췄어요. 아래 버튼을 누르면 이어서 응시합니다.</p>' +
      '<div class="modal-actions" style="margin-top:16px"><button class="btn primary block" type="button" data-act="mock-resume">계속 응시하기</button></div>',
      {
        onClose: function () {
          var cur = STORE.session.mock;
          if (cur && cur.pausedAt) {
            var delta = Date.now() - cur.pausedAt;
            cur.endAt += delta;
            cur.pauseAccum = (cur.pauseAccum || 0) + delta;
            cur.pausedAt = null;
            save();
          }
        }
      }
    );
  }

  function openSubmitModal() {
    var s = STORE.session.mock;
    if (!s || s.pausedAt) return;
    var total = s.ids.length;
    var answered = Object.keys(s.answers).filter(function (k) { return s.answers[k]; }).length;
    var blank = total - answered;
    openModal(
      '<div class="modal-eyebrow">제출 확인</div>' +
      '<h3>모의고사를 제출할까요?</h3>' +
      '<p>' + (blank ? (total + '문항 중 ' + answered + '문항에 답했어요. 미응답 ' + blank + '문항은 오답 처리됩니다.') : '모든 문항에 답했어요. 제출하면 바로 채점됩니다.') + '</p>' +
      '<div class="modal-actions">' +
        '<button class="btn ghost" type="button" data-act="modal-close">취소</button>' +
        '<button class="btn primary" type="button" data-act="confirm-mock-submit">제출하기</button>' +
      '</div>'
    );
  }

  function askMockExit() {
    var s = STORE.session.mock;
    if (!s) { go('#/' + currentRoute.sid); return; }
    openModal(
      '<div class="modal-eyebrow">모의고사 나가기</div>' +
      '<h3>모의고사를 잠시 나갈까요?</h3>' +
      '<p>나가도 시험 시간은 계속 흘러요. 응시 중인 답안은 저장되어 있어 다시 들어오면 이어서 풀 수 있어요.</p>' +
      '<div class="modal-actions">' +
        '<button class="btn ghost" type="button" data-act="modal-close">계속 응시</button>' +
        '<button class="btn primary" type="button" data-act="confirm-mock-exit">나가기</button>' +
      '</div>'
    );
  }

  function submitMock(auto) {
    var s = STORE.session.mock;
    if (!s) return;
    var sid = s.sid, D = DATA[sid], SS = S(sid);
    var mock = D.meta.mock || {};
    var passScore = mock.passScore || 60;
    var now = Date.now();
    var limitMs = (mock.minutes || 60) * 60000;
    var pausedNow = s.pausedAt ? (now - s.pausedAt) : 0;
    var usedMs = Math.max(0, Math.min(limitMs, now - s.startedAt - (s.pauseAccum || 0) - pausedNow));
    var total = s.ids.length;
    var correct = 0;
    for (var i = 0; i < s.ids.length; i++) {
      var qid = s.ids[i], q = D.qmap.get(qid);
      if (!q) continue;
      var my = s.answers[qid] || 0;
      var ok = my === q.answer;
      if (ok) correct++;
      var e = SS.stats[qid] || (SS.stats[qid] = { a: 0, c: 0, last: false });
      e.a++; if (ok) e.c++; e.last = ok; e.at = now;
      if (!ok) SS.wrong[qid] = { chosen: my, at: now };
    }
    var score = total ? Math.round(correct / total * 1000) / 10 : 0;
    var passed = score >= passScore;
    var res = { at: now, total: total, correct: correct, score: score, passed: passed, passScore: passScore, durationSec: Math.round(usedMs / 1000), ids: s.ids.slice(), answers: Object.assign({}, s.answers), auto: !!auto };
    SS.lastMock = res;
    SS.mockHistory.unshift({ at: now, score: score, correct: correct, total: total, passed: passed });
    SS.mockHistory = SS.mockHistory.slice(0, 10);
    STORE.session.mock = null;
    showAllReview = false;
    save();
    var target = '#/' + sid + '/result';
    if (location.hash === target) renderView(); else location.hash = target;
  }

  /* ---------- 결과 ---------- */
  function reviewCardHTML(d) {
    var q = d.q, my = d.my;
    var choices = q.choices.map(function (c, i) {
      var n = i + 1, cls = 'choice';
      if (n === q.answer) cls += ' is-correct';
      else if (n === my) cls += ' is-wrong';
      else cls += ' is-dim';
      return '<div class="' + cls + '"><span class="cmark">' + CIRC[i] + '</span><span class="ctext">' + esc(c) + '</span></div>';
    }).join('');
    return '<article class="review-card">' +
      '<div class="rc-top">' +
        '<span class="rc-no">문항 ' + d.i + '</span>' +
        '<span class="tag tag-subj">' + esc(q.subject) + '</span>' +
        '<span class="tag tag-diff">난이도 ' + esc(q.difficulty) + '</span>' +
        '<span class="rc-ans">' +
          (my ? '<span class="mine">내 답 ' + circ(my) + '</span>' : '<span class="mine blank">미응답</span>') +
          '<span class="arrow">→</span><span class="right">정답 ' + circ(q.answer) + '</span>' +
        '</span>' +
      '</div>' +
      '<p class="rc-qtext">' + esc(q.question) + '</p>' +
      '<div class="choices review">' + choices + '</div>' +
      '<div class="explain">' +
        '<h3>해설</h3>' +
        '<p>' + esc(q.explanation) + '</p>' +
        trapDetailsHTML(q) +
      '</div>' +
      '</article>';
  }

  function resultHTML(sid) {
    var D = DATA[sid];
    if (!D.available) return soonHTML(sid);
    var r = S(sid).lastMock;
    if (!r) {
      return '<div class="narrow"><div class="card empty">' +
        '<div class="empty-ico">' + ICONS.timer + '</div>' +
        '<h2>아직 모의고사 결과가 없어요</h2>' +
        '<p>실전 모의고사에 응시하면 여기에 결과가 표시됩니다.</p>' +
        '<button class="btn primary" type="button" data-act="go" data-href="#/' + sid + '/mock">모의고사 보러 가기</button>' +
        '</div></div>';
    }
    var mock = D.meta.mock || {};
    var minutes = mock.minutes || 60;
    var per = {};
    D.subjects.forEach(function (s) { per[s] = { total: 0, correct: 0 }; });
    var details = [];
    r.ids.forEach(function (qid, i) {
      var q = D.qmap.get(qid);
      if (!q) return;
      var my = r.answers[qid] || 0;
      var ok = my === q.answer;
      var p = per[q.subject] || (per[q.subject] = { total: 0, correct: 0 });
      p.total++; if (ok) p.correct++;
      details.push({ i: i + 1, qid: qid, q: q, my: my, ok: ok });
    });
    var total = details.length;
    var wrongCount = details.filter(function (d) { return !d.ok; }).length;
    var correct = total - wrongCount;
    var score = r.score != null ? r.score : (total ? Math.round(correct / total * 1000) / 10 : 0);
    var passScore = r.passScore || mock.passScore || 60;
    var passed = r.passed != null ? r.passed : score >= passScore;
    var passCount = mock.passCount || Math.ceil(total * passScore / 100);

    var subjRows = D.subjects.filter(function (s) { return per[s] && per[s].total > 0; }).map(function (s) {
      var p = per[s];
      var pr = Math.round(p.correct / p.total * 100);
      return '<div class="srow">' +
        '<div class="srow-top"><span class="srow-name">' + esc(s) + '</span><span class="srow-num"><b>' + p.correct + '</b>/' + p.total + ' · <b class="' + (pr >= 60 ? 'ok-t' : 'ng-t') + '">' + pr + '%</b></span></div>' +
        '<div class="bar sm ' + (pr >= 60 ? 'ok' : 'ng') + '"><i style="width:' + pr + '%"></i></div>' +
        '</div>';
    }).join('');

    var reviewItems = details.filter(function (d) { return showAllReview ? true : !d.ok; });
    var reviewHTML = reviewItems.map(reviewCardHTML).join('');

    return '<div class="narrow">' +
      '<div class="qhead" style="margin-bottom:10px">' +
        '<button class="icon-btn" type="button" data-act="go" data-href="#/' + sid + '" aria-label="뒤로">' + ICONS.back + '</button>' +
        '<div class="qhead-title" style="font-size:18px">모의고사 결과</div>' +
      '</div>' +

      '<section class="card result-hero ' + (passed ? 'pass' : 'fail') + '">' +
        '<span class="rh-badge">' + (passed ? '합격' : '불합격') + '</span>' +
        '<div class="rh-score">' + fmtScore(score) + '<small>점</small></div>' +
        '<div class="rh-line">' + total + '문항 중 ' + correct + '문항 정답 <span>· 합격 기준 ' + passScore + '점 (' + passCount + '문항)</span></div>' +
        '<div class="rh-meta">' + esc(fmtDate(r.at)) + ' · 응시 시간 ' + fmtDur(r.durationSec || 0) + ' / 제한 ' + minutes + '분' + (r.auto ? ' · 시간 종료로 자동 제출' : '') + '</div>' +
      '</section>' +

      '<section class="section">' +
        '<div class="card score-card">' +
          '<div class="sec-head"><h2>과목별 점수표</h2><span class="sec-note">정답 / 문항 · 정답률</span></div>' +
          '<div class="stat-list" style="padding:0">' + subjRows + '</div>' +
        '</div>' +
      '</section>' +

      '<div class="result-actions">' +
        '<button class="btn primary" type="button" data-act="mock-restart">다시 응시하기</button>' +
        '<button class="btn soft" type="button" data-act="go" data-href="#/' + sid + '/wrong">오답노트 (' + Object.keys(S(sid).wrong).length + ')</button>' +
        '<button class="btn ghost" type="button" data-act="go" data-href="#/' + sid + '">과목 홈</button>' +
      '</div>' +

      '<div class="review-head" id="review"><h2>틀린 문제 해설 모아보기</h2><span>' + wrongCount + '문항' + (wrongCount ? ' · 오답노트에 자동 저장' : '') + '</span></div>' +
      (reviewItems.length ? reviewHTML : '<div class="card all-clear">틀린 문항이 없어요. 모든 문항을 맞혔습니다.</div>') +
      (wrongCount > 0 && correct > 0 ? '<div class="show-all-wrap"><button class="btn ghost sm" type="button" data-act="mock-toggle-all">' + (showAllReview ? '틀린 문제만 보기' : '맞힌 ' + correct + '문항 해설도 보기') + '</button></div>' : '') +
      '</div>';
  }

  /* ---------- 오답노트 · 북마크 ---------- */
  function listCardHTML(q, opts) {
    var mine = opts.mine || 0;
    var choices = q.choices.map(function (c, i) {
      var n = i + 1, cls = 'choice';
      if (n === q.answer) cls += ' is-correct';
      else if (n === mine) cls += ' is-wrong';
      else cls += ' is-dim';
      return '<div class="' + cls + '"><span class="cmark">' + CIRC[i] + '</span><span class="ctext">' + esc(c) + '</span></div>';
    }).join('');
    var ansLine;
    if (opts.mode === 'wrong' || mine) {
      ansLine = (mine ? '<span class="mine">내 답 ' + circ(mine) + '</span>' : '<span class="mine blank">미응답</span>') +
        '<span class="arrow">→</span><span class="right">정답 ' + circ(q.answer) + '</span>';
    } else {
      ansLine = '<span class="right">정답 ' + circ(q.answer) + '</span>';
    }
    return '<article class="list-card" data-qid="' + q.id + '">' +
      '<button class="lc-head" type="button" data-act="toggle-detail" aria-expanded="false">' +
        '<span class="lc-top">' +
          '<span class="tag tag-subj">' + esc(q.subject) + '</span>' +
          '<span class="tag tag-diff">난이도 ' + esc(q.difficulty) + '</span>' +
          '<span class="lc-no">은행 #' + q.id + '</span>' +
        '</span>' +
        '<span class="lc-q">' + esc(q.question) + '</span>' +
        '<span class="lc-ans">' + ansLine + '<span class="lc-lo">해설 보기</span></span>' +
      '</button>' +
      '<div class="lc-body" hidden>' +
        '<div class="choices review">' + choices + '</div>' +
        '<div class="explain">' +
          '<h3>해설</h3>' +
          '<p>' + esc(q.explanation) + '</p>' +
          trapDetailsHTML(q) +
        '</div>' +
        '<div class="lc-actions">' +
          (opts.mode === 'wrong'
            ? '<button class="btn okline sm" type="button" data-act="remove-wrong" data-qid="' + q.id + '">오답에서 빼기</button>'
            : '<button class="btn ghost sm" type="button" data-act="bookmark-remove" data-qid="' + q.id + '">북마크 해제</button>') +
        '</div>' +
      '</div>' +
      '</article>';
  }

  function emptyHTML(ico, title, text, sid) {
    return '<div class="card empty">' +
      '<div class="empty-ico">' + ICONS[ico] + '</div>' +
      '<h2>' + esc(title) + '</h2>' +
      '<p>' + esc(text) + '</p>' +
      '<button class="btn primary" type="button" data-act="go" data-href="#/' + sid + '/study">문제 풀러 가기</button>' +
      '</div>';
  }

  function wrongHTML(sid, tab) {
    var D = DATA[sid], SS = S(sid);
    if (!D.available) return soonHTML(sid);
    var wrongIds = Object.keys(SS.wrong).map(Number).sort(function (a, b) { return (SS.wrong[b].at || 0) - (SS.wrong[a].at || 0); });
    var bookIds = SS.bookmarks.slice();
    var nW = wrongIds.length, nB = bookIds.length;

    var body = '';
    if (tab === 'bookmark') {
      if (!nB) body = emptyHTML('starFill', '북마크한 문제가 없어요', '문제 오른쪽의 ★를 누르면 여기에 모여요.', sid);
      else {
        body = '<div class="wn-actions"><button class="btn primary" type="button" data-act="bookmark-start">북마크 ' + nB + '문항 풀기</button></div>' +
          bookIds.map(function (qid) { var q = D.qmap.get(qid); if (!q) return ''; return listCardHTML(q, { mode: 'bookmark', mine: SS.wrong[qid] ? SS.wrong[qid].chosen : 0 }); }).join('');
      }
    } else {
      if (!nW) body = emptyHTML('rotate', '오답노트가 비어 있어요', '문제를 풀다 틀리면 여기에 자동으로 모여요.', sid);
      else {
        body = '<div class="wn-actions"><button class="btn primary" type="button" data-act="wrong-start">오답 ' + nW + '문항 다시 풀기</button></div>' +
          wrongIds.map(function (qid) { var q = D.qmap.get(qid); if (!q) return ''; return listCardHTML(q, { mode: 'wrong', mine: (SS.wrong[qid] && SS.wrong[qid].chosen) || 0 }); }).join('');
      }
    }

    return '<div class="narrow">' +
      '<div class="qhead" style="margin-bottom:10px">' +
        '<button class="icon-btn" type="button" data-act="go" data-href="#/' + sid + '" aria-label="뒤로">' + ICONS.back + '</button>' +
        '<div class="qhead-title" style="font-size:18px">오답노트 · 북마크</div>' +
      '</div>' +
      '<div class="tabs" role="tablist">' +
        '<button class="tab' + (tab === 'wrong' ? ' active' : '') + '" type="button" role="tab" data-act="go" data-href="#/' + sid + '/wrong">오답노트 <span class="tab-n">' + nW + '</span></button>' +
        '<button class="tab' + (tab === 'bookmark' ? ' active' : '') + '" type="button" role="tab" data-act="go" data-href="#/' + sid + '/wrong?tab=bookmark">북마크 <span class="tab-n">' + nB + '</span></button>' +
      '</div>' +
      body +
      '</div>';
  }

  /* ---------- 모달 · 토스트 ---------- */
  function openModal(html, opts) {
    var root = $('#modal-root');
    root.hidden = false;
    root.innerHTML = '<div class="modal-backdrop" data-act="modal-backdrop"><div class="modal" role="dialog" aria-modal="true">' + html + '</div></div>';
    modalState = opts || {};
    document.body.classList.add('modal-open');
  }
  function closeModal() {
    var st = modalState;
    modalState = null;
    var root = $('#modal-root');
    if (root) { root.hidden = true; root.innerHTML = ''; }
    document.body.classList.remove('modal-open');
    if (st && typeof st.onClose === 'function') st.onClose();
  }
  function toast(msg) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }

  function openJumpModal() {
    var route = currentRoute, sid = route.sid, D = DATA[sid];
    if (route.name === 'study') {
      var s = STORE.session.study;
      if (!s || s.done) return;
      var cells = s.ids.map(function (qid, i) {
        var q = D.qmap.get(qid), a = s.answers[qid] || 0, cls = 'jcell';
        if (a) cls += (a === q.answer ? ' ok' : ' ng');
        if (i === s.idx) cls += ' cur';
        return '<button class="' + cls + '" type="button" data-act="jump-go" data-i="' + i + '">' + (i + 1) + '</button>';
      }).join('');
      openModal(
        '<div class="modal-head"><h3>문항 번호</h3><button class="modal-close" type="button" data-act="modal-close" aria-label="닫기">✕</button></div>' +
        '<div class="jump-legend"><span class="legend"><i class="ok"></i>맞힌 문제</span><span class="legend"><i class="ng"></i>틀린 문제</span><span class="legend"><i></i>아직 안 푼 문제</span></div>' +
        '<div class="jump-grid">' + cells + '</div>' +
        '<div class="jump-foot"><button class="btn-text-danger" type="button" data-act="jump-abandon">학습 그만하기</button></div>'
      );
    } else if (route.name === 'mock') {
      var m = STORE.session.mock;
      if (!m || m.pausedAt) return;
      var mcells = m.ids.map(function (qid, i) {
        var a = m.answers[qid] || 0, cls = 'jcell';
        if (a) cls += ' filled';
        if (i === m.idx) cls += ' cur';
        return '<button class="' + cls + '" type="button" data-act="jump-go" data-i="' + i + '">' + (i + 1) + '</button>';
      }).join('');
      openModal(
        '<div class="modal-head"><h3>답안지</h3><button class="modal-close" type="button" data-act="modal-close" aria-label="닫기">✕</button></div>' +
        '<div class="jump-legend"><span class="legend"><i class="filled"></i>답한 문제</span><span class="legend"><i></i>안 푼 문제</span></div>' +
        '<div class="jump-grid">' + mcells + '</div>'
      );
    }
  }

  function openResetModal(sid) {
    var D = DATA[sid];
    openModal(
      '<div class="modal-eyebrow">기록 초기화</div>' +
      '<h3>' + esc(D.def.name) + ' 학습 기록을 모두 지울까요?</h3>' +
      '<p>푼 문제, 정답률, 오답노트, 북마크, 모의고사 결과가 이 기기에서 삭제됩니다. 되돌릴 수 없어요.</p>' +
      '<div class="modal-actions">' +
        '<button class="btn ghost" type="button" data-act="modal-close">취소</button>' +
        '<button class="btn danger" type="button" data-act="confirm-reset">초기화</button>' +
      '</div>'
    );
  }

  /* ---------- 동작 ---------- */
  function revealVerdict() {
    var v = document.querySelector('.verdict');
    if (!v) return;
    var r = v.getBoundingClientRect();
    if (r.bottom > window.innerHeight - 90) {
      var top = Math.max(0, r.top + window.scrollY - 64);
      window.scrollTo({ top: top, behavior: 'smooth' });
    }
  }

  function currentQuestionId() {
    if (currentRoute.name === 'study' && STORE.session.study) { var s = STORE.session.study; return s.ids[s.idx]; }
    if (currentRoute.name === 'mock' && STORE.session.mock) { var m = STORE.session.mock; return m.ids[m.idx]; }
    return null;
  }

  function chooseOption(n) {
    var route = currentRoute, sid = route.sid, D = DATA[sid];
    if (route.name === 'study') {
      var s = STORE.session.study;
      if (!s || s.done) return;
      var qid = s.ids[s.idx];
      if (s.answers[qid]) return;
      s.answers[qid] = n;
      recordAnswer(sid, qid, n);
      save();
      renderView({ keepScroll: true });
      requestAnimationFrame(revealVerdict);
    } else if (route.name === 'mock') {
      var m = STORE.session.mock;
      if (!m || m.pausedAt) return;
      var mqid = m.ids[m.idx];
      if (m.answers[mqid] === n) return;
      m.answers[mqid] = n;
      save();
      renderView({ keepScroll: true });
    }
  }

  function nextStudy() {
    var s = STORE.session.study;
    if (!s || s.done) return;
    if (!s.answers[s.ids[s.idx]]) return;
    if (s.idx >= s.ids.length - 1) {
      s.idx = s.ids.length; s.done = true; s.finishedAt = Date.now();
      save(); renderView(); return;
    }
    s.idx++; save(); renderView();
  }
  function prevStudy() {
    var s = STORE.session.study;
    if (!s || s.done) return;
    if (s.idx > 0) { s.idx--; save(); renderView(); }
  }
  function mockNext() {
    var m = STORE.session.mock;
    if (!m || m.pausedAt) return;
    if (m.idx < m.ids.length - 1) { m.idx++; save(); renderView(); }
  }
  function mockPrev() {
    var m = STORE.session.mock;
    if (!m || m.pausedAt) return;
    if (m.idx > 0) { m.idx--; save(); renderView(); }
  }

  function toggleDetail(el) {
    var card = el.closest('.list-card');
    if (!card) return;
    var body = card.querySelector('.lc-body');
    if (!body) return;
    var opening = body.hidden;
    body.hidden = !opening;
    card.classList.toggle('open', opening);
    el.setAttribute('aria-expanded', opening ? 'true' : 'false');
    var lo = el.querySelector('.lc-lo');
    if (lo) lo.textContent = opening ? '해설 접기' : '해설 보기';
  }

  function onClick(e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    var act = el.dataset.act;
    var sid = currentRoute.sid;

    if (act === 'modal-backdrop') { if (e.target === el) closeModal(); return; }

    switch (act) {
      case 'open-subject': {
        var id = el.dataset.id, DD = DATA[id];
        if (!DD) return;
        if (!DD.available) { toast(DD.def.name + ' 기출문제는 아직 준비 중이에요.'); return; }
        go('#/' + id);
        return;
      }
      case 'go': go(el.dataset.href); return;
      case 'set-filter': {
        var p = S(sid).prefs;
        p[el.dataset.k] = el.dataset.v;
        save();
        renderView({ keepScroll: true });
        return;
      }
      case 'study-start': startStudyFromPrefs(sid); return;
      case 'study-again': restartStudy(sid); return;
      case 'study-leave': go('#/' + sid); return;
      case 'study-exit': STORE.session.study = null; save(); go('#/' + sid); return;
      case 'choose': chooseOption(Number(el.dataset.i)); return;
      case 'study-prev': prevStudy(); return;
      case 'study-next': nextStudy(); return;
      case 'toggle-bookmark': {
        var qid = Number(el.dataset.qid || currentQuestionId());
        if (!qid) return;
        var SS = S(sid), i = SS.bookmarks.indexOf(qid);
        if (i >= 0) { SS.bookmarks.splice(i, 1); toast('북마크를 해제했어요.'); }
        else { SS.bookmarks.push(qid); toast('북마크에 저장했어요.'); }
        save(); renderView({ keepScroll: true });
        return;
      }
      case 'remove-wrong': {
        var rqid = Number(el.dataset.qid || currentQuestionId());
        if (!rqid) return;
        delete S(sid).wrong[rqid];
        save(); toast('오답노트에서 뺐어요.'); renderView({ keepScroll: true });
        return;
      }
      case 'bookmark-remove': {
        var bqid = Number(el.dataset.qid);
        var SB = S(sid);
        SB.bookmarks = SB.bookmarks.filter(function (x) { return x !== bqid; });
        save(); toast('북마크를 해제했어요.'); renderView({ keepScroll: true });
        return;
      }
      case 'jump-open': openJumpModal(); return;
      case 'jump-go': {
        var j = Number(el.dataset.i);
        closeModal();
        var st = STORE.session.study, mk = STORE.session.mock;
        if (currentRoute.name === 'study' && st) { st.idx = Math.max(0, Math.min(st.ids.length - 1, j)); save(); renderView(); }
        else if (currentRoute.name === 'mock' && mk) { mk.idx = Math.max(0, Math.min(mk.ids.length - 1, j)); save(); renderView(); }
        return;
      }
      case 'jump-abandon':
        openModal(
          '<div class="modal-eyebrow">학습 그만하기</div>' +
          '<h3>진행 중인 학습을 그만둘까요?</h3>' +
          '<p>지금까지 채점한 기록은 저장되지만, 이번 학습 순서는 사라져요.</p>' +
          '<div class="modal-actions">' +
            '<button class="btn ghost" type="button" data-act="modal-close">계속 풀기</button>' +
            '<button class="btn danger" type="button" data-act="confirm-study-abandon">그만하기</button>' +
          '</div>'
        );
        return;
      case 'confirm-study-abandon': STORE.session.study = null; save(); closeModal(); go('#/' + sid); return;
      case 'modal-close': closeModal(); return;
      case 'mock-start': startMock(sid); return;
      case 'mock-restart': startMock(sid); return;
      case 'mock-prev': mockPrev(); return;
      case 'mock-next': mockNext(); return;
      case 'mock-pause': pauseMock(); return;
      case 'mock-resume': closeModal(); renderView({ keepScroll: true }); return;
      case 'mock-submit': openSubmitModal(); return;
      case 'confirm-mock-submit': closeModal(); submitMock(false); return;
      case 'mock-exit': askMockExit(); return;
      case 'confirm-mock-exit': closeModal(); go('#/' + sid); return;
      case 'mock-toggle-all': showAllReview = !showAllReview; renderView({ keepScroll: true }); return;
      case 'wrong-start': startWrongSession(sid); return;
      case 'bookmark-start': startBookmarkSession(sid); return;
      case 'reset-open': openResetModal(sid); return;
      case 'confirm-reset': {
        delete STORE.subjects[sid];
        if (STORE.session.study && STORE.session.study.sid === sid) STORE.session.study = null;
        if (STORE.session.mock && STORE.session.mock.sid === sid) STORE.session.mock = null;
        save(); closeModal(); renderView(); toast('학습 기록을 초기화했어요.');
        return;
      }
      case 'toggle-detail': toggleDetail(el); return;
    }
  }

  function onKey(e) {
    if (e.key === 'Escape' && modalState) { closeModal(); return; }
    if (modalState) return;
    var tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    var route = currentRoute;
    if (route.name === 'study') {
      var s = STORE.session.study;
      if (!s || s.done) return;
      if (e.key === 'ArrowRight') { if (s.answers[s.ids[s.idx]]) nextStudy(); }
      else if (e.key === 'ArrowLeft') prevStudy();
      else if (['1', '2', '3', '4'].indexOf(e.key) >= 0) chooseOption(Number(e.key));
    } else if (route.name === 'mock') {
      var m = STORE.session.mock;
      if (!m || m.pausedAt) return;
      if (e.key === 'ArrowRight') mockNext();
      else if (e.key === 'ArrowLeft') mockPrev();
      else if (['1', '2', '3', '4'].indexOf(e.key) >= 0) chooseOption(Number(e.key));
    }
  }

  var tStart = null;
  function bindSwipe() {
    var view = $('#view');
    view.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) return;
      var t = e.touches[0];
      tStart = { x: t.clientX, y: t.clientY, t: Date.now() };
    }, { passive: true });
    view.addEventListener('touchend', function (e) {
      if (!tStart) return;
      var t = e.changedTouches[0];
      var dx = t.clientX - tStart.x, dy = t.clientY - tStart.y, dt = Date.now() - tStart.t;
      tStart = null;
      if (dt > 700 || Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.7) return;
      if (modalState) return;
      if (dx < 0) swipeNext(); else swipePrev();
    }, { passive: true });
  }
  function swipeNext() {
    if (currentRoute.name === 'study') {
      var s = STORE.session.study;
      if (!s || s.done) return;
      if (s.answers[s.ids[s.idx]]) nextStudy();
      else toast('보기를 고르면 다음 문제로 넘어가요.');
    } else if (currentRoute.name === 'mock') mockNext();
  }
  function swipePrev() {
    if (currentRoute.name === 'study') prevStudy();
    else if (currentRoute.name === 'mock') mockPrev();
  }

  function bindEvents() {
    window.addEventListener('hashchange', function () { renderView(); });
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    bindSwipe();
    var backBtn = $('#back-btn');
    if (backBtn) backBtn.addEventListener('click', function () {
      var r = currentRoute;
      if (r.name === 'home') return;
      if (r.name === 'mock' && STORE.session.mock) { askMockExit(); return; }
      if (r.name === 'study' || r.name === 'result' || r.name === 'wrong') { go('#/' + r.sid); return; }
      go('#/');
    });
  }

  /* ---------- 월별 입장 잠금 ---------- */
  function readUnlockMonth() {
    try { return localStorage.getItem(UNLOCK_KEY); } catch (e) { return null; }
  }
  function markUnlocked() {
    try { localStorage.setItem(UNLOCK_KEY, EXAM_PASS_MONTH); } catch (e) { /* 저장 불가 환경 */ }
  }
  function bytesToHex(buf) {
    var b = new Uint8Array(buf), out = '';
    for (var i = 0; i < b.length; i++) out += ('0' + b[i].toString(16)).slice(-2);
    return out;
  }
  /* 순수 JS SHA-256 (Web Crypto를 못 쓰는 비보안 로컬 HTTP 환경 폴백) */
  function sha256HexFallback(str) {
    function rr(x, n) { return (x >>> n) | (x << (32 - n)); }
    var K = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];
    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var msg = [];
    for (var i = 0; i < str.length; i++) msg.push(str.charCodeAt(i) & 0xff);
    var bitLen = msg.length * 8;
    msg.push(0x80);
    while (msg.length % 64 !== 56) msg.push(0);
    msg.push(0, 0, 0, 0);
    msg.push((bitLen >>> 24) & 0xff, (bitLen >>> 16) & 0xff, (bitLen >>> 8) & 0xff, bitLen & 0xff);
    var W = new Array(64);
    for (var off = 0; off < msg.length; off += 64) {
      for (var t = 0; t < 16; t++) W[t] = (msg[off + t * 4] << 24) | (msg[off + t * 4 + 1] << 16) | (msg[off + t * 4 + 2] << 8) | msg[off + t * 4 + 3];
      for (t = 16; t < 64; t++) {
        var s0 = rr(W[t - 15], 7) ^ rr(W[t - 15], 18) ^ (W[t - 15] >>> 3);
        var s1 = rr(W[t - 2], 17) ^ rr(W[t - 2], 19) ^ (W[t - 2] >>> 10);
        W[t] = (W[t - 16] + s0 + W[t - 7] + s1) | 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (t = 0; t < 64; t++) {
        var S1 = rr(e, 6) ^ rr(e, 11) ^ rr(e, 25);
        var ch = (e & f) ^ (~e & g);
        var t1 = (h + S1 + ch + K[t] + W[t]) | 0;
        var S0 = rr(a, 2) ^ rr(a, 13) ^ rr(a, 22);
        var maj = (a & b) ^ (a & c) ^ (b & c);
        var t2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    return H.map(function (v) { return ('00000000' + (v >>> 0).toString(16)).slice(-8); }).join('');
  }
  function examPassMatches(code) {
    code = String(code == null ? '' : code);
    if (!/^\d{4}$/.test(code)) return Promise.resolve(false);
    if (window.crypto && window.crypto.subtle && window.crypto.subtle.digest && window.TextEncoder) {
      return window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(code)).then(function (buf) {
        return bytesToHex(buf) === EXAM_PASS_HASH;
      }).catch(function () {
        return sha256HexFallback(code) === EXAM_PASS_HASH;
      });
    }
    return Promise.resolve(sha256HexFallback(code) === EXAM_PASS_HASH);
  }

  function showGate() {
    var gate = $('#exam-gate');
    if (!gate) return;
    var card = $('.gate-card', gate);
    var form = $('#gate-form');
    var input = $('#gate-input');
    var err = $('#gate-err');
    var btn = $('#gate-btn');
    var busy = false;

    document.body.classList.add('locked');
    gate.classList.add('show');

    function clearErr() {
      err.textContent = '';
      input.classList.remove('is-err');
    }
    function fail() {
      err.textContent = '번호가 맞지 않습니다. 학원 공지에서 이번 달 입장번호를 확인해 주세요.';
      input.classList.add('is-err');
      card.classList.remove('shake');
      void card.offsetWidth;
      card.classList.add('shake');
      input.value = '';
      input.focus();
    }
    function submit() {
      if (busy) return;
      var code = String(input.value || '').replace(/\D/g, '').slice(0, 4);
      if (code.length !== 4) {
        err.textContent = '입장번호 4자리를 입력해 주세요.';
        input.classList.add('is-err');
        input.focus();
        return;
      }
      busy = true;
      btn.disabled = true;
      examPassMatches(code).then(function (ok) {
        busy = false;
        btn.disabled = false;
        if (ok) {
          clearErr();
          input.value = '';
          markUnlocked();
          unlockApp();
        } else {
          fail();
        }
      });
    }
    input.addEventListener('input', function () {
      var digits = String(input.value || '').replace(/\D/g, '').slice(0, 4);
      if (input.value !== digits) input.value = digits;
      clearErr();
      if (digits.length === 4) submit();
    });
    if (form) form.addEventListener('submit', function (e) { e.preventDefault(); submit(); });
    else if (btn) btn.addEventListener('click', submit);
    setTimeout(function () { try { input.focus(); } catch (e) {} }, 60);
  }

  function unlockApp() {
    var gate = $('#exam-gate');
    if (gate) { gate.classList.remove('show'); gate.setAttribute('hidden', ''); }
    document.body.classList.remove('locked');
    var shell = document.querySelectorAll('[data-app]');
    for (var i = 0; i < shell.length; i++) shell[i].removeAttribute('hidden');
    startApp();
  }

  /* ---------- 시작 ---------- */
  var appStarted = false;
  function loadAll() {
    return Promise.all(SUBJECTS.map(function (def) {
      return fetch('data/' + def.id + '.json', { cache: 'no-cache' })
        .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
        .catch(function (err) {
          console.warn('[data] ' + def.id + '.json 로드 실패:', err.message);
          return { meta: { id: def.id, name: def.name, examName: def.exam, targetCount: 1000, note: '문제 데이터를 불러오지 못했습니다. 잠시 후 다시 열어 주세요.' }, questions: [] };
        });
    }));
  }

  function startApp() {
    if (appStarted) return;
    appStarted = true;
    if (!window.fetch) { document.getElementById('view').innerHTML = '<div class="narrow"><div class="card empty"><h2>브라우저를 업데이트해 주세요</h2></div></div>'; return; }
    loadAll().then(function (results) {
      SUBJECTS.forEach(function (def, i) { DATA[def.id] = prepareSubject(def, results[i]); });
      bindEvents();
      renderView();
    });
  }

  function init() {
    if (readUnlockMonth() === EXAM_PASS_MONTH) unlockApp();
    else showGate();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
