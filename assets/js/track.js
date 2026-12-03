/* ============================================================
   달빛 운세 마을 · 방문 통계 수집 (2026-12-04)
   - 실시간 접속자 : 창을 열어 둔 동안 20초마다 신호(/presence/{세션})를 남기고,
                     창을 닫으면 그 신호를 지운다. 통계 페이지는 최근 60초 안의 신호만 센다.
   - 오늘 / 총 누적 : 브라우저마다 한 번만 남기는 방문자 표(/stats/daily/{날짜}/{방문자}, /stats/all/{방문자}).
                     (KST 자정 기준, 시크릿창·저장소 삭제 시 새 방문자로 잡힘)
   - Firebase Realtime Database 의 REST 주소만 쓴다(웹소켓 연결 없음 → 무료 Spark 한도에 안전).
   ============================================================ */
(function () {
  "use strict";
  var DB = "https://dalbit-village-default-rtdb.asia-southeast1.firebasedatabase.app";

  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function rnd(n) {
    var s = "", c = "abcdefghijklmnopqrstuvwxyz0123456789";
    for (var i = 0; i < n; i++) s += c.charAt(Math.floor(Math.random() * c.length));
    return s;
  }
  // 한국 시간(KST) 기준 날짜 YYYY-MM-DD
  function kstDay() { return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10); }
  function put(path, body) {
    try {
      return fetch(DB + path, {
        method: "PUT",
        body: body,
        keepalive: true,
        headers: { "Content-Type": "application/json" }
      }).catch(function () {});
    } catch (e) {}
  }
  function del(path) {
    try {
      return fetch(DB + path, { method: "DELETE", keepalive: true }).catch(function () {});
    } catch (e) {}
  }

  // 1) 이 브라우저의 방문자 ID (한 번 만들고 계속 쓴다)
  var vid = get("dbv_vid");
  if (!vid) { vid = rnd(10); set("dbv_vid", vid); }

  // 2) 오늘·누적 방문자 표 (하루에 한 번, 브라우저당 한 번)
  function markVisitor() {
    var day = kstDay();
    if (get("dbv_day") !== day) {
      put("/stats/daily/" + day + "/" + vid + ".json", "1").then(function () { set("dbv_day", day); });
    }
    if (!get("dbv_all")) {
      put("/stats/all/" + vid + ".json", "1").then(function () { set("dbv_all", "1"); });
    }
  }
  markVisitor();

  // 3) 실시간 접속 신호
  var sid = rnd(12);
  var node = "/presence/" + sid + ".json";
  function beat() {
    markVisitor();                       // 자정을 넘겨도 새 날짜로 다시 표시
    put(node, JSON.stringify({ t: Date.now() }));
  }
  beat();
  var timer = setInterval(beat, 20000);

  // 4) 창을 닫거나 다른 페이지로 옮겨 가면 신호 삭제
  var gone = false;
  function bye() {
    if (gone) return;
    gone = true;
    clearInterval(timer);
    del(node);
  }
  window.addEventListener("pagehide", bye);
  window.addEventListener("beforeunload", bye);
})();
