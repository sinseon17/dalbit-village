/* ============================================================
   달빛 운세 마을 · 상단 실시간 접속자 · 누적 방문자 (2026-12-04)
   - track.js 가 남기는 /presence/{세션} 신호(최근 60초)와 /stats/all 방문자 표를 읽어
     마을 화면 위쪽 배지에 "실시간 N명 · 누적 M명" 을 보여 준다.
   - 이 파일은 읽기만 한다(방문 기록은 track.js 담당). 실시간 20초 · 누적 5분마다 갱신.
   - Firebase Realtime Database REST 만 쓰므로 무료 Spark 한도에 안전하다.
   ============================================================ */
(function () {
  "use strict";
  var DB = "https://dalbit-village-default-rtdb.asia-southeast1.firebasedatabase.app";
  var LIVE_MS = 60000;          // 통계 페이지와 같은 기준: 최근 60초 안의 신호 = 지금 접속 중
  var LIVE_EVERY = 20000;       // 실시간 숫자 갱신 주기
  var TOTAL_EVERY = 300000;     // 누적 방문자 확인 주기(5분)
  var TOTAL_KEY = "dbv_total_seen"; // { v: 누적 인원, t: 확인 시각 } — 다시 열 때 바로 보여 준다

  var box = null, elLive = null, elTotal = null, elTotalBlock = null;
  var live = null, total = null;
  var fails = 0, timerLive = null, timerTotal = null, started = false;

  function byId(id) { return document.getElementById(id); }
  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }

  function jget(p) {
    return fetch(DB + p, { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    });
  }

  /* ---- 누적 방문자: 마지막으로 본 값을 브라우저에 기억해 두었다가 바로 보여 준다 ---- */
  function readCache() {
    try {
      var c = JSON.parse(localStorage.getItem(TOTAL_KEY) || "null");
      if (c && typeof c.v === "number") total = c.v;
      if (c && typeof c.t === "number") return Date.now() - c.t;
    } catch (e) { }
    return Infinity;
  }
  function saveCache(v) {
    try { localStorage.setItem(TOTAL_KEY, JSON.stringify({ v: v, t: Date.now() })); } catch (e) { }
  }

  /* ---- 화면 ---- */
  function bump(el) {
    if (!el || !el.classList) return;
    el.classList.remove("bump");
    void el.offsetWidth;            // 애니메이션 다시 재생
    el.classList.add("bump");
    clearTimeout(el._bumpT);
    el._bumpT = setTimeout(function () { el.classList.remove("bump"); }, 540);
  }
  function reveal() {
    if (!box || !box.hidden) return;
    box.hidden = false;
    requestAnimationFrame(function () { box.classList.add("on"); });
  }
  function relabel() {
    if (!box) return;
    var parts = [];
    if (live !== null) parts.push("실시간 접속 " + fmt(live) + "명");
    if (total !== null) parts.push("누적 방문 " + fmt(total) + "명");
    if (parts.length) box.setAttribute("aria-label", parts.join(" · "));
  }
  function putLive(n) {
    if (n === live) return;
    live = n;
    if (elLive) elLive.textContent = fmt(n);
    bump(elLive);
    reveal(); relabel();
  }
  function putTotal(n) {
    var changed = (n !== total);
    total = n;
    if (elTotal) elTotal.textContent = fmt(n);       // 기억해 둔 값이든 새 값이든 그대로 그린다
    if (elTotalBlock) elTotalBlock.hidden = false;   // 누적 숫자를 알게 되면 그때 붙인다
    if (changed) bump(elTotal);
    relabel();
    if (live !== null) reveal();   // 실시간 숫자가 와야 배지를 띄운다(빈 '–' 를 보여 주지 않는다)
  }

  /* ---- Firebase 읽기 ---- */
  function loadLive() {
    if (document.hidden) return;
    jget("/presence.json").then(function (pres) {
      var now = Date.now(), n = 0;
      if (pres && typeof pres === "object") {
        Object.keys(pres).forEach(function (sid) {
          var t = pres[sid] && pres[sid].t;
          if (typeof t === "number" && now - t < LIVE_MS) n++;
        });
      }
      if (n < 1) n = 1;              // 내 창은 지금 이 마을에 있다(신호가 아직 안 닿은 순간)
      fails = 0;
      putLive(n);
    }).catch(function () {
      // 잠깐 끊긴 것과 상관없이 마지막 숫자를 그대로 두고, 계속 실패하면 1분 간격으로 물러난다
      fails++;
      if (fails === 4) {
        clearInterval(timerLive);
        timerLive = setInterval(loadLive, 60000);
      }
    });
  }
  function loadTotal() {
    if (document.hidden) return;
    jget("/stats/all.json?shallow=true").then(function (o) {
      var n = (o && typeof o === "object") ? Object.keys(o).length : 0;
      putTotal(n);
      saveCache(n);
    }).catch(function () { });
  }

  /* ---- 시작 ---- */
  function start() {
    if (started) return;
    started = true;
    box = byId("liveStats");
    elLive = byId("lsLive");
    elTotal = byId("lsTotal");
    elTotalBlock = byId("lsTotalBlock");
    if (!box || !elLive || !elTotal) return;

    readCache();
    if (total !== null) putTotal(total);        // 기억해 둔 누적 숫자를 먼저 보여 준다

    setTimeout(loadLive, 1200);                 // track.js 가 첫 신호를 남길 시간을 조금 준다
    setTimeout(loadTotal, 900);
    timerLive = setInterval(loadLive, LIVE_EVERY);
    timerTotal = setInterval(loadTotal, TOTAL_EVERY);

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) return;
      loadLive();
      if (readCache() > TOTAL_EVERY) loadTotal();
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
