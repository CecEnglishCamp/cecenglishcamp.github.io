/* CEC Tutor 수업 정보 전달 (각 수업 페이지 </head> 앞에서 로드)
 * - 기존 페이지의 복사 기능은 그대로 둔다. 페이지 코드가 복사한 글(clipboard.writeText)만 메모리에 잠시 들고 있다가,
 *   같은 페이지에서 /tutor/go.html?camp=X 를 여는 순간에만 그 캠프(X)와 1회용 번호(h)로 묶어 localStorage에 넘긴다.
 *   go.html은 주소의 h와 저장된 h가 같을 때만 쓰고, 읽은 즉시 삭제한다(같은 캠프의 다른 수업 정보 혼입 방지).
 * - 1차 거르기: 교재 폴더(APPROVED) 밖의 페이지는 넘기지 않는다. 최종 승인은 go.html이 한다
 *   (승인 교재 페이지 목록 approved-lessons.js에 있는 페이지 + 승인 항목(단계·교재·핵심 문장·단어)만 사용).
 * - 학생이 입력칸에 쓴 글, 브라우저에 저장된 이름·이메일 등 사용자 정보가 들어간 복사본은 넘기지 않는다.
 * - 사용자가 직접 선택·복사(Ctrl+C)한 내용은 가로채지 않는다.
 */
(function () {
  var KEY = 'cecTutorHandoff';
  // 운영 스위치(기본 꺼짐). false면 복사한 글을 들고 있지도, 저장하지도 않는다. 남은 전달 데이터는 지운다.
  // 페이지 자체의 복사 기능은 그대로 동작한다. true는 tutor-config.js의 autoLesson과 함께, 별도 승인 후에만.
  var AUTO_LESSON = false;
  if (!AUTO_LESSON) {
    try { localStorage.removeItem(KEY); } catch (e) {}
    window.CEC_TUTOR_LINK = { key: KEY, record: function () {}, campOf: function () { return null; }, off: true };
    return;
  }
  var PENDING_MS = 10000;      // 복사 후 이 시간 안에 튜터를 열 때만 넘긴다
  var MAX_CHARS = 20000;
  var APPROVED = /^\/(camp-a|camp-b|camp-c|camp-c2|mom-teacher|space-camp|young-days|lavender-course|speaking)\//i;
  var IDENT_KEY = /name|user|nick|email|mail|phone|tel|child|kid|student|member|profile|account|parent|school/i;
  var pending = null;

  function clearStored() { try { localStorage.removeItem(KEY); } catch (e) {} }

  function campOf(url) {
    try {
      var u = new URL(String(url), location.href);
      if (u.origin !== location.origin || !/^\/tutor\/(go\.html)?$/.test(u.pathname)) return null;
      var m = /[?&]camp=([abc])/i.exec(u.search);
      return m ? m[1].toLowerCase() : null;
    } catch (e) { return null; }
  }

  // 페이지 입력칸(학생이 쓴 글)의 내용이 복사본에 들어 있으면 true
  function hasLearnerText(text) {
    try {
      var els = document.querySelectorAll('textarea, input:not([type]), input[type=text], input[type=search], input[type=email], input[type=tel], [contenteditable=""], [contenteditable=true]');
      for (var i = 0; i < els.length; i++) {
        var el = els[i], v;
        if (el.isContentEditable && el.tagName !== 'TEXTAREA' && el.tagName !== 'INPUT') v = el.innerText || '';
        else { if (el.readOnly || el.disabled || el.value === el.defaultValue) continue; v = el.value; }
        v = String(v).trim();
        if (v.length >= 3 && text.indexOf(v) !== -1) return true;
      }
    } catch (e) { return true; }
    return false;
  }

  // 브라우저 저장소의 사용자 정보(이름·이메일 등 키 아래의 값, '@'가 든 값)가 복사본에 들어 있으면 true
  function hasStoredIdentity(text) {
    var hit = false;
    function walk(v, key, depth) {
      if (hit || depth > 6 || v == null) return;
      if (typeof v === 'string') {
        var s = v.trim();
        if (s.length >= 2 && (IDENT_KEY.test(key) || s.indexOf('@') !== -1) && text.indexOf(s) !== -1) hit = true;
        return;
      }
      if (typeof v === 'object') { for (var k in v) if (Object.prototype.hasOwnProperty.call(v, k)) walk(v[k], key + '.' + k, depth + 1); }
    }
    try {
      [window.localStorage, window.sessionStorage].forEach(function (st) {
        if (!st) return;
        for (var i = 0; i < st.length; i++) {
          var k = st.key(i); if (k === KEY) continue;
          var raw = st.getItem(k), val = raw;
          try { val = JSON.parse(raw); } catch (e) {}
          walk(val, k, 0);
        }
      });
    } catch (e) { return true; }
    return hit;
  }

  function nonce() {
    var a = new Uint8Array(8);
    try { crypto.getRandomValues(a); } catch (e) { for (var i = 0; i < 8; i++) a[i] = Math.floor(Math.random() * 256); }
    return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }

  // 여는 순간 호출. 넘길 것이 있으면 1회용 번호를 돌려주고, 없으면 남은 데이터를 지우고 null
  function bind(camp) {
    var p = pending; pending = null;
    if (!p || Date.now() - p.t > PENDING_MS || p.blocked) { clearStored(); return null; }
    var n = nonce();
    try { localStorage.setItem(KEY, JSON.stringify({ camp: camp, n: n, t: Date.now(), p: p.path, text: p.text })); } catch (e) { return null; }
    return n;
  }

  function withNonce(url, n) {
    var s = String(url), i = s.indexOf('#');
    var base = i === -1 ? s : s.slice(0, i), hash = i === -1 ? '' : s.slice(i);
    return base + (base.indexOf('?') === -1 ? '?' : '&') + 'h=' + n + hash;
  }

  function record(text) {
    if (typeof text !== 'string' || !text.trim()) return;
    var blocked = !APPROVED.test(location.pathname) || hasLearnerText(text) || hasStoredIdentity(text);
    pending = blocked ? { blocked: true, t: Date.now() } : { text: text.slice(0, MAX_CHARS), path: location.pathname, t: Date.now() };
  }

  try {
    var c = navigator.clipboard;
    if (c && typeof c.writeText === 'function' && !c.__cecTutorWrapped) {
      var origWrite = c.writeText.bind(c);
      c.writeText = function (t) { record(t); return origWrite(t); };
      c.__cecTutorWrapped = true;
    }
  } catch (e) {}

  try {
    if (!window.__cecTutorOpenWrapped) {
      var origOpen = window.open;
      window.open = function (url) {
        var args = Array.prototype.slice.call(arguments);
        var k = campOf(url);
        if (k) { var n = bind(k); if (n) args[0] = withNonce(url, n); }
        return origOpen.apply(window, args);
      };
      window.__cecTutorOpenWrapped = true;
    }
  } catch (e) {}

  // 링크로 여는 경우: 왼쪽 클릭(Ctrl·Shift 포함)은 click, 가운데 클릭은 auxclick.
  // 이벤트 처리 중에만 href에 1회용 번호를 붙이고, 브라우저가 이동을 시작한 뒤 원래 href로 되돌린다.
  // 오른쪽 메뉴의 '새 탭에서 열기'는 가로챌 수 없어 번호가 없다 → go.html은 수업 정보 없이 열리고 수동 복사 안내를 보여 준다.
  function onLink(ev) {
    try {
      if (ev.type === 'auxclick' && ev.button !== 1) return;
      var a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
      if (!a) return;
      var href = a.getAttribute('href'), k = campOf(href);
      if (!k) return;
      var n = bind(k);
      if (n) { a.setAttribute('href', withNonce(href, n)); setTimeout(function () { a.setAttribute('href', href); }, 0); }
    } catch (e) {}
  }
  document.addEventListener('click', onLink, true);
  document.addEventListener('auxclick', onLink, true);

  window.CEC_TUTOR_LINK = { key: KEY, record: record, campOf: campOf };
})();
