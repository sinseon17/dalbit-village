/* ============================================================
   달빛 운세 · app.js  (v2)
   전부 무료 · 정밀 리포트(사주 2027 월운·작명 3선·궁합 시기)까지 열림 · 3D 상담실 · 기도/명상 정자
   ============================================================ */
(function () {
  "use strict";
  const E = window.DalbitEngine;
  const C = window.Content;
  const N = window.Naming;
  const V = window.DalbitVillage;
  const M = window.DalbitMeditation;
  const BGM = window.DalbitBGM;
  const PM = window.DalbitPremium;
  const CFG = window.DALBIT_CONFIG || {};

  const LS_KEY = "dalbit_fortune_v2";
  const IMG = "assets/img/";

  const defaultState = () => ({
    profile: null,
    usage: {},
    lastSaju: null,
    lastGungap: null,
    mini: { moktak: 0, beads: 0, wishes: [] }
  });
  let S = defaultState();
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) S = Object.assign(defaultState(), JSON.parse(raw));
  } catch (e) { }
  S.usage = S.usage || {};
  S.mini = Object.assign({ moktak: 0, beads: 0, wishes: [] }, S.mini || {});
  if (typeof S.mini.lanterns !== "number") S.mini.lanterns = (S.mini.wishes || []).length || 0;

  function save() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch (e) { }
  }

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const nf = (n) => (n || 0).toLocaleString("ko-KR");

  /* ============================================================
     매일 방문 (연속 방문 일수) — 날짜만 localStorage 에 남긴다
     오늘 처음 오면 1일째, 어제 오고 오늘 오면 2일째.
     ============================================================ */
  const VISIT_KEY = "dalbit_visit";
  function kstYMD(d) {
    const t = new Date((d ? d.getTime() : Date.now()) + 9 * 3600 * 1000);
    return t.getUTCFullYear() + "-" + String(t.getUTCMonth() + 1).padStart(2, "0") +
      "-" + String(t.getUTCDate()).padStart(2, "0");
  }
  function dayGap(fromYMD, toYMD) {
    const a = String(fromYMD).split("-").map(Number);
    const b = String(toYMD).split("-").map(Number);
    if (a.length < 3 || b.length < 3 || !a[0] || !b[0]) return 999;
    return Math.round((Date.UTC(b[0], b[1] - 1, b[2]) - Date.UTC(a[0], a[1] - 1, a[2])) / 86400000);
  }

  const Visit = {
    today: "",
    streak: 1,
    best: 1,
    firstToday: true,
    load() {
      this.today = kstYMD();
      let v = null;
      try { v = JSON.parse(localStorage.getItem(VISIT_KEY) || "null"); } catch (e) { v = null; }
      let streak = 1, best = 1;
      if (v && v.last) {
        const gap = dayGap(v.last, this.today);
        if (gap === 0) streak = Math.max(1, v.streak || 1);
        else if (gap === 1) streak = Math.max(1, (v.streak || 0) + 1);
        else streak = 1;
        best = Math.max(streak, v.best || 1);
        this.firstToday = gap !== 0;
      }
      this.streak = streak;
      this.best = best;
      try { localStorage.setItem(VISIT_KEY, JSON.stringify({ last: this.today, streak: streak, best: best })); } catch (e) { }
      return this;
    },
    label() { return "🔥 " + this.streak + "일째 방문"; }
  };
  Visit.load();

  /* 마을 상단에 붙는 작은 연속 방문 배지 */
  function mountVisitBadge() {
    const left = $(".hud-left");
    if (!left || $("#visitBadge")) return;
    const b = document.createElement("button");
    b.type = "button";
    b.id = "visitBadge";
    b.className = "visit-badge";
    b.setAttribute("aria-label", "연속 방문 " + Visit.streak + "일째 · 오늘의 운세 열기");
    b.innerHTML = '<span class="vb-fire">🔥</span><b>' + Visit.streak + '일째</b><span class="vb-tail">방문</span>';
    b.onclick = () => { if (window.DalbitApp) window.DalbitApp.walkGo("today"); };
    (($("#hudBadges")) || left).appendChild(b);
  }

  function toast(msg, ms) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("on");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove("on"), ms || 2600);
  }

  function ring(score, size, stroke) {
    size = size || 132; stroke = stroke || 10;
    const r = (size - stroke) / 2, c = 2 * Math.PI * r;
    const off = c * (1 - score / 100);
    const gid = "gg" + Math.random().toString(36).slice(2, 7);
    return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="#f6ecdd" stroke-width="${stroke}"/>
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="url(#${gid})" stroke-width="${stroke}"
        stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/>
      <defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#ffd27a"/><stop offset="100%" stop-color="#f0a93c"/>
      </linearGradient></defs></svg>`;
  }

  /* ============================================================
     공통 UI
     ============================================================ */
  let wishMic = null;          // 소원풍등 '말로 쓰기' 인식기 (창을 닫으면 멈춘다)

  /* ---------- 말로 쓰기 (Web Speech) — 꿈풀이·궁합 공용 ----------
     칸에 말한 내용을 받아 적는다. 다른 방으로 옮기거나 화면을 다시 그리면 바로 멈춘다. */
  const STT = {
    cur: null,                 // { rec, btn, input, scope, idle, live, aria, max }
    ok() { return !!(window.SpeechRecognition || window.webkitSpeechRecognition); },
    active(scope) { return !!this.cur && (!scope || this.cur.scope === scope); },
    ui(s, on) {
      const b = s.btn;
      if (!b) return;
      b.classList.toggle("on", !!on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.setAttribute("aria-label", on ? "말로 쓰기 그만두기" : s.aria);
      b.textContent = on ? s.live : s.idle;
    },
    stop(scope, msg) {
      const s = this.cur;
      if (!s || (scope && s.scope !== scope)) return;
      this.cur = null;
      try { s.rec.stop(); } catch (e) { }   // 마지막으로 한 말까지 확정되도록 차분히 멈춘다
      this.ui(s, false);
      if (msg) toast(msg);
    },
    start(cfg) {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      const input = $(cfg.input), btn = $(cfg.btn);
      if (!SR || !input || !btn) return;
      let rec;
      try { rec = new SR(); } catch (e) { toast("이 기기에서는 말로 쓰기를 쓸 수 없어요"); return; }
      const s = {
        rec, btn, input, scope: cfg.scope, max: cfg.max || 0,
        idle: cfg.idle || "🎙️ 말로 쓰기", live: cfg.live || "🎙️ 듣는 중…",
        aria: cfg.aria || "말로 쓰기"
      };
      this.cur = s;
      rec.lang = "ko-KR";
      rec.interimResults = true;
      rec.continuous = true;
      rec.maxAlternatives = 1;
      let done = (input.value || "").trim();   // 이미 적힌 글 뒤에 이어 붙인다
      let said = "";                            // 듣고 있는 중인 말
      const paint = () => {
        let v = (done + (said ? " " + said : "")).trim();
        if (s.max && v.length > s.max) v = v.slice(0, s.max);
        input.value = v;
        input.dispatchEvent(new Event("input"));
      };
      rec.onresult = (e) => {
        let interim = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const r = e.results[i];
          if (r.isFinal) {
            const t = String(r[0].transcript || "").trim();
            if (t) done = (done ? done + " " : "") + t;
          } else {
            interim += r[0].transcript;
          }
        }
        said = interim.trim();
        paint();
      };
      rec.onerror = (e) => {
        const err = e && e.error;
        const map = {
          "not-allowed": "마이크 사용을 허락해 주세요",
          "service-not-allowed": "이 브라우저에서는 말로 쓰기를 쓸 수 없어요",
          "no-speech": "잘 알아듣지 못했어요 · 다시 말씀해 주세요",
          "audio-capture": "마이크를 찾지 못했어요 · 기기 마이크를 확인해 주세요",
          "network": "음성 인식에 닿지 못했어요 · 잠시 뒤 다시 시도해 주세요"
        };
        if (err !== "aborted") toast(map[err] || "음성 입력이 멈췄어요 · 다시 눌러 주세요");
      };
      rec.onend = () => {
        if (this.cur !== s) return;
        this.cur = null;
        this.ui(s, false);
      };
      try { rec.start(); } catch (e) { this.cur = null; this.ui(s, false); toast("말로 쓰기를 시작하지 못했어요"); return; }
      this.ui(s, true);
      toast(cfg.tip || "🎙️ 말씀하시면 그 칸에 받아 적어요", 3000);
    }
  };

  /* 마이크 버튼을 칸에 붙인다 — 미지원 브라우저에서는 버튼을 숨긴다 */
  function setupMic(cfg) {
    const btn = $(cfg.btn), input = $(cfg.input);
    if (!btn || !input) return;
    if (!STT.ok()) { btn.hidden = true; return; }
    btn.hidden = false;
    btn.onclick = () => {
      if (STT.active(cfg.scope)) { STT.stop(cfg.scope); return; }
      STT.stop();                                   // 다른 칸에서 듣던 것은 멈춘다
      STT.start(cfg);
    };
  }
  function openSheet(html) {
    const ov = $("#overlay");
    $("#sheetBody").innerHTML = html;
    ov.classList.add("on");
    resetDeviceScroll();
  }

  function closeSheet() {
    if (wishMic) { try { wishMic.abort(); } catch (e) { } wishMic = null; }
    $("#overlay").classList.remove("on");
    resetDeviceScroll();
  }

  /* ============================================================
     친구 초대 · 결과 PDF 저장 (사주·타로·꿈풀이·작명·궁합 공통)
     ============================================================ */
  const INVITE_URL = "https://sinseon17.github.io/dalbit-village/";
  const INVITE_TITLE = "🌙 달빛 운세 마을";
  const INVITE_TEXT = "무료 사주·2027 운세·타로·작명까지 다 무료예요! 같이 봐요 🌙";

  /* 모바일(안드로이드·아이폰·인앱 브라우저)인지 — PC의 공유 API는
     공유 시트가 없으면 그냥 멈춰 있어 PC에서는 링크 복사로 보낸다 */
  function isMobileShareEnv() {
    const ua = navigator.userAgent || "";
    if (/Android|iPhone|iPad|iPod|Mobile|KAKAOTALK|NAVER\(inapp|Instagram/i.test(ua)) return true;
    return /Macintosh/.test(ua) && (navigator.maxTouchPoints || 0) > 1;   // 아이패드
  }

  /* 모바일은 공유창, PC·미지원 브라우저는 링크 복사 */
  function inviteShare() {
    const data = { title: INVITE_TITLE, text: INVITE_TEXT, url: INVITE_URL };
    if (navigator.share && isMobileShareEnv()) {
      try {
        navigator.share(data).catch((err) => {
          if (err && err.name === "AbortError") return;   // 사용자가 공유창을 그냥 닫음
          copyInviteLink();
        });
        return;
      } catch (e) { /* 공유를 못 쓰는 브라우저 → 복사 */ }
    }
    copyInviteLink();
  }

  function legacyCopyInvite() {
    try {
      const ta = document.createElement("textarea");
      ta.value = INVITE_URL;
      ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0";
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, INVITE_URL.length);
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  function copyInviteLink() {
    const done = () => toast("초대 링크가 복사됐어요! 친구에게 공유해 보세요 🌙", 3400);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(INVITE_URL)
        .then(done)
        .catch(() => (legacyCopyInvite() ? done() : inviteLinkSheet()));
      return;
    }
    if (legacyCopyInvite()) done(); else inviteLinkSheet();
  }

  /* 복사가 막힌 브라우저 — 링크를 직접 골라 복사할 수 있게 보여 준다 */
  function inviteLinkSheet() {
    openSheet(`
      <div class="grabber"></div>
      <div class="eyebrow">친구 초대</div>
      <div class="h-title" style="font-size:21px;margin-top:4px">초대 링크</div>
      <p class="h-sub">아래 링크를 길게 눌러 복사한 뒤, 카카오톡·문자로 보내 주세요.</p>
      <input class="input" id="inviteLinkInput" readonly value="${INVITE_URL}" style="margin-top:12px;font-size:14px">
      <button class="btn" id="btnInviteSelect" type="button" style="margin-top:12px">링크 전체 선택하기</button>
      <button class="btn ghost sm" id="btnInviteClose" type="button" style="margin-top:8px">닫기</button>
    `);
    const inp = $("#inviteLinkInput");
    if (inp) {
      inp.onfocus = () => { try { inp.select(); } catch (e) { } };
      setTimeout(() => { try { inp.focus(); inp.select(); } catch (e) { } }, 90);
    }
    $("#btnInviteSelect").onclick = () => { try { inp.focus(); inp.select(); } catch (e) { } };
    $("#btnInviteClose").onclick = closeSheet;
  }

  /* 결과 화면 공통 버튼 — PDF 저장 + 친구 초대 + 초대 링크 */
  const RESULT_LABEL = { saju: "사주", tarot: "타로", dream: "꿈풀이", naming: "작명", gungap: "궁합" };
  function resultTools(type) {
    const label = RESULT_LABEL[type] || "결과";
    return `
      <div class="tc-tools" data-tools="${type}">
        <button class="btn" type="button" data-print="${type}">📄 ${label} 결과 PDF로 저장하기</button>
        <div class="tc-tools-row">
          <button class="tc-invite" type="button" data-invite="1">💌 친구 초대하기</button>
          <span class="tc-link">초대 링크 <b>${INVITE_URL.replace(/^https?:\/\//, "")}</b></span>
        </div>
      </div>`;
  }

  /* ---------- 결과 PDF(인쇄) ---------- */
  const PRINT_META = {
    saju: { title: "사주 풀이 리포트", who: "四柱八字 · 2027 정미년 정밀 운세" },
    tarot: { title: "타로 리딩 리포트", who: "타로 · 3장 배열" },
    dream: { title: "꿈풀이 리포트", who: "解夢 · 꿈의 상징" },
    naming: { title: "작명 리포트", who: "作名 · 성명학" },
    gungap: { title: "궁합 리포트", who: "宮合 · 두 사람의 흐름" }
  };

  function printWho() {
    const p = S.profile;
    const parts = [];
    if (p && p.name) parts.push(p.name);
    if (p && p.birth) parts.push(fmtBirth(p.birth));
    if (p && p.gender) parts.push(p.gender === "male" ? "남성" : "여성");
    return parts.join(" · ");
  }

  /* 화면에 그려진 결과지를 그대로 복제해 A4 문서로 만든다 (화면과 내용이 어긋나지 않게) */
  function printDocHTML(type) {
    const sheet = $("#screen-" + type + " [data-print-sheet]");
    if (!sheet) return "";
    const meta = PRINT_META[type] || { title: "결과 리포트", who: "" };
    const clone = sheet.cloneNode(true);
    clone.querySelectorAll("button, input, select, textarea, .disclaimer, .tc-tools, .tc-sage, .consult, .tc-toprow, .tc-chev").forEach(n => n.remove());
    clone.querySelectorAll("details").forEach(d => { d.setAttribute("open", ""); });
    /* 화면과 같은 문서에 두 번 들어가므로 id 는 접두사를 붙여 옮긴다
       (게이지 링의 그라디언트처럼 url(#id) 로 서로를 가리키는 것이 있다) */
    const idMap = new Map();
    clone.querySelectorAll("[id]").forEach(n => {
      const old = n.id;
      const nid = "pd-" + old;
      idMap.set(old, nid);
      n.id = nid;
    });
    if (idMap.size) {
      clone.querySelectorAll("*").forEach(n => {
        Array.from(n.attributes).forEach(a => {
          if (a.value && a.value.indexOf("url(") >= 0) {
            let v = a.value;
            idMap.forEach((nv, ov) => {
              v = v.split("url(#" + ov + ")").join("url(#" + nv + ")")
                   .split("url(#" + ov + "\")").join("url(#" + nv + "\")")
                   .split("url('#" + ov + "')").join("url('#" + nv + "')");
            });
            if (v !== a.value) n.setAttribute(a.name, v);
          }
        });
      });
    }
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const stamp = `${now.getFullYear()}.${pad(now.getMonth() + 1)}.${pad(now.getDate())}`;
    return `
      <div class="pd">
        <header class="pd-head">
          <div>
            <div class="pd-brand">🌙 달빛 운세 마을</div>
            <h1 class="pd-title">${esc(meta.title)}</h1>
            <div class="pd-who">${esc(meta.who)}${printWho() ? " · " + esc(printWho()) : ""}</div>
          </div>
          <div class="pd-date">${stamp} 발행<br>sinseon17.github.io/dalbit-village</div>
        </header>
        <div class="pd-body">${clone.innerHTML}</div>
        <footer class="pd-foot">
          <span>🌙 달빛 운세 마을 · 사주 · 타로 · 궁합 · 작명 · 꿈풀이 모두 무료</span>
          <span>참고용 콘텐츠이며 미래를 단정하지 않습니다.</span>
        </footer>
      </div>`;
  }

  let printPrevTitle = "";
  function printResult(type) {
    const doc = $("#printDoc");
    if (!doc) return;
    if (!$("#screen-" + type + " [data-print-sheet]")) { toast("먼저 결과를 봐 주세요"); return; }
    doc.innerHTML = printDocHTML(type);
    if (!doc.firstElementChild) { toast("인쇄할 내용을 찾지 못했어요"); return; }

    /* 인쇄 창에서 'PDF로 저장'을 고르면 파일 이름이 이 제목으로 저장된다 */
    printPrevTitle = document.title;
    const nm = (S.profile && S.profile.name) ? "_" + S.profile.name : "";
    document.title = "달빛운세_" + (RESULT_LABEL[type] || "결과") + nm;
    document.body.classList.add("pd-printing");   // 인쇄용 문서만 종이에 올린다

    const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    toast(mobile
      ? "인쇄 화면에서 ‘PDF로 저장’을 골라 주세요 📄"
      : "인쇄 창에서 ‘PDF로 저장’을 선택하면 파일로 저장돼요 📄", 3800);

    const restore = () => {
      document.title = printPrevTitle || "달빛 운세 마을";
      document.body.classList.remove("pd-printing");
      setTimeout(() => { doc.innerHTML = ""; }, 2500);
    };
    window.addEventListener("afterprint", restore, { once: true });
    setTimeout(() => {
      try { window.print(); } catch (e) {
        restore();
        toast("이 브라우저에서는 인쇄를 열 수 없어요");
      }
    }, mobile ? 520 : 280);
  }

  /* #device 는 overflow:hidden 이지만, 브라우저가 입력칸을 화면에 보여 주려고
     안쪽을 스크롤해 두면 화면 전체가 위로 밀린 채 굳는다. 열고 닫을 때 되돌린다. */
  function resetDeviceScroll() {
    const d = $("#device");
    if (d && d.scrollTop) d.scrollTop = 0;
    if (window.scrollY) window.scrollTo(0, 0);
  }

  function setTab(tab) {
    $$("#dock button").forEach(b => b.classList.toggle("on", b.dataset.tab === tab));
    $$(".room .screen").forEach(s => s.classList.add("hidden"));
    const el = $("#screen-" + tab);
    if (el) { el.classList.remove("hidden"); el.scrollTop = 0; }
    App.current = tab;
  }

  /* 방(바텀시트) 열기 · 닫기 — 3D 마을은 뒤에 그대로 */
  function openRoom(tab) {
    const room = $("#room");
    if (room) { room.classList.add("on"); room.setAttribute("aria-hidden", "false"); }
    resetDeviceScroll();
    const back = $("#hudBack"); if (back) back.hidden = false;
    const card = $("#hudCard"); if (card) card.hidden = true;
    const vb = $("#hudBadges"); if (vb) vb.hidden = true;   // 마을 전용 HUD 는 방 안에서 숨긴다
    const bottom = $("#hudBottom"); if (bottom) bottom.classList.add("hide");
    const mapBtn = $("#btnMap"); if (mapBtn) mapBtn.hidden = true;
    if (window.DalbitVillage) window.DalbitVillage.close();
  }
  function closeRoom() {
    const room = $("#room");
    if (room) { room.classList.remove("on"); room.setAttribute("aria-hidden", "true"); }
    resetDeviceScroll();
    const back = $("#hudBack"); if (back) back.hidden = true;
    const card = $("#hudCard"); if (card) card.hidden = false;
    const vb = $("#hudBadges"); if (vb) vb.hidden = false;
    const bottom = $("#hudBottom"); if (bottom) bottom.classList.remove("hide");
    const mapBtn = $("#btnMap"); if (mapBtn) mapBtn.hidden = false;
  }

  /* 걸어가는 안내 */
  function showWalkHint(text) {
    const h = $("#walkHint"), t = $("#walkHintText");
    if (!h) return;
    if (t) t.textContent = text;
    h.hidden = false;
  }
  /* 받침이 있으면 '으로', 없으면 '로' — "작명소 · 이름풀이로 걸어가는 중" */
  function josaRo(word) {
    const ch = String(word || "").trim().slice(-1);
    const code = ch.charCodeAt(0);
    if (code >= 0xAC00 && code <= 0xD7A3) return ((code - 0xAC00) % 28) ? "으로" : "로";
    return "로";
  }
  function hideWalkHint() {
    const h = $("#walkHint");
    if (h) h.hidden = true;
  }

  function showLoading(title, sub) {
    const v = $("#loading");
    v.querySelector(".t").textContent = title;
    v.querySelector(".s").textContent = sub || "";
    v.classList.add("on");
  }
  function hideLoading() { $("#loading").classList.remove("on"); }

  /* ============================================================
     상담실 (도사님 · 손님)
     ============================================================ */
  const HOSTS = {
    today: { img: "char-dongja.webp", name: "동자승", greet: "어서 오세요~ 오늘의 기운을 함께 볼까요?" },
    saju: { img: "sage-saju.webp", name: "사주 도사님", greet: "어서 오세요~ 이름과 생년월일을 써 주세요!" },
    tarot: { img: "sage-tarot.webp", name: "타로 술사", greet: "마음을 가다듬고 카드 3장을 골라 보세요~" },
    dream: { img: "sage-dream.webp", name: "찻집 주인", greet: "오늘 어떤 꿈을 꾸셨나요?" },
    naming: { img: "sage-naming.webp", name: "작명 선생님", greet: "어떤 이름을 지어 드릴까요?" },
    gungap: { img: "sage-gungap.webp", name: "궁합 선생님", greet: "두 사람의 이야기를 들려주세요~" }
  };
  const NOD_LINE = {
    saju: "음~ 8자를 세워 보았습니다. 잠시만 기다려 주세요!",
    tarot: "카드가 이야기를 시작했어요. 조금만 기다려 주세요~",
    dream: "꿈의 상징을 읽어 보았습니다. 이제 풀어 드릴게요!",
    naming: "획수와 오행을 맞춰 보았어요. 좋은 이름을 골라 드릴게요!",
    gungap: "두 사람의 기운을 맞춰 보았습니다. 이제 알려 드릴게요!"
  };

  function consult(hostKey, bubble, opts) {
    const h = HOSTS[hostKey];
    const o = opts || {};
    return `
      <div class="consult ${o.compact ? "compact" : "enter"}" id="consult">
        <div class="c-floor"></div>
        <div class="consult-bubble">${esc(bubble || h.greet)}</div>
        <div class="consult-role">
          <img src="${IMG}${h.img}" alt="${esc(h.name)}">
          <span class="role-name">${esc(h.name)}</span>
        </div>
        ${""}
      </div>`;
  }

  function talk(hostKey, line) {
    const el = $("#consult");
    if (!el) return;
    el.classList.add("enter");
    el.classList.remove("nod");
    void el.offsetWidth;
    el.classList.add("nod");
    const b = el.querySelector(".consult-bubble");
    if (b) b.textContent = line;
  }

  /* ============================================================
     0) 달빛 운세 마을 (홈)
     ============================================================ */
  function renderVillageHome() {
    const f = C.todayFortune(S.profile, new Date());
    const p = S.profile;

    // 3D 마을: 내 캐릭터 머리 위 이름표 (나 · 김효정)
    if (window.DalbitWorld && window.DalbitWorld.ready) {
      if (p) window.DalbitWorld.setProfile(p);
      else window.DalbitWorld.setMe("");
    }

    // 하단 독의 오늘 점수 배지
    const sc = $("#dockScore");
    if (sc) sc.textContent = f.score;

    // 마을 인원 배지
    updateHudCount();

    // 인사말 (5초 뒤 사라짐)
    const greet = $("#worldGreet");
    if (greet) {
      greet.innerHTML = `<div class="g-date">${f.dateText} · ${f.lunarText} · ${f.ganji}</div>
        <div class="g-hi">${p && p.name ? esc(p.name) + "님, " : ""}오늘도 반가워요 ☀️</div>`;
      greet.classList.remove("on");
      void greet.offsetWidth;
      greet.classList.add("on");
    }

    // 내 캐릭터 머리 위에 오늘의 한마디를 살짝
    setTimeout(() => {
      if (window.DalbitWorld && window.DalbitWorld.ready) window.DalbitWorld.sayMe();
    }, 4200);
  }

  /* 방문객 목록 (정적 웹 시연용) ------------------------------------------------ */
  /* ============================================================
     마을 채널 — 한 채널 20명까지, 가득 차면 다음 빈 채널로 자동 배정
     (지금은 서버가 없는 정적 웹이라 채널별 인원을 연출값으로 둔다.
      실시간 서버를 붙일 때는 Chan.rooms 를 서버 응답으로 바꾸고
      Chan.assign() 만 서버 배정 결과로 교체하면 된다.)
     ============================================================ */
  const CHAN_MAX = 20;
  const CHAN_ROOMS = 6;
  const Chan = {
    CAP: CHAN_MAX,
    KEY: "dalbit_channel",
    cur: 1,
    rooms: {},
    _tries: 0,

    init() {
      for (let n = 1; n <= CHAN_ROOMS; n++) this.rooms[n] = this.sim(n);
      let saved = 0;
      try { saved = +localStorage.getItem(this.KEY) || 0; } catch (e) { saved = 0; }
      this.cur = (saved && this.rooms[saved] != null && this.rooms[saved] < this.CAP)
        ? saved : this.assign();
      this.save();
      this.apply();
      return this;
    },

    /* 연출용 채널 인원 (1 채널은 지금 마을 그대로) */
    sim(n) {
      if (n === 1) return 12;
      const s = (Visit.today || "-") + "#" + n;
      let h = 7;
      for (let i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) % 99991;
      return 3 + (h % 17);            // 3 ~ 19명
    },

    /* 빈 채널 찾기 — 정원이 찬 채널는 걸넌뛴다 */
    assign() {
      for (let n = 1; n <= CHAN_ROOMS; n++) if ((this.rooms[n] || 0) < this.CAP) return n;
      return 1;
    },

    count() { return this.rooms[this.cur] || 1; },
    isFull(n) { return (this.rooms[n] || 0) >= this.CAP; },
    label() { return this.cur + "채널 · " + this.count() + "/" + this.CAP + "명"; },
    save() { try { localStorage.setItem(this.KEY, String(this.cur)); } catch (e) { } },

    apply() {
      const W = window.DalbitWorld;
      if (!W || !W.ready || !W.setCrowd) {
        if ((this._tries = (this._tries || 0) + 1) < 20) setTimeout(() => this.apply(), 300);
      } else {
        W.setCrowd(this.count() - 6);        // 이웃 6 + 안에 있는 사람 5 + 나 = 채널 인원
      }
      this.render();
    },

    render() {
      const b = $("#hudCount");
      if (!b) return;
      b.innerHTML = '<span class="live"></span><b class="ch-no">' + this.cur + '채널</b>' +
        '<span class="ch-sep">·</span><b class="ch-num">' + this.count() + '</b><span class="ch-cap">/'
        + this.CAP + '명</span>';
      b.setAttribute("aria-label", this.label() + " — 채널 바꾸기");
    },

    switchTo(n) {
      n = +n;
      if (!this.rooms[n]) return false;
      if (this.isFull(n)) { toast(n + "채널은 20명이 가득 찼어요 · 다른 채널로 가 주세요"); return false; }
      this.cur = n;
      this.save();
      this.apply();
      toast(n + "채널로 옮겼어요 · " + this.count() + "/" + this.CAP + "명");
      return true;
    }
  };

  function channelSheet() {
    const rows = [];
    for (let n = 1; n <= CHAN_ROOMS; n++) {
      const c = Chan.rooms[n] || 0;
      const full = c >= Chan.CAP;
      const here = n === Chan.cur;
      rows.push(`
        <button class="chan-row${here ? " on" : ""}${full ? " full" : ""}" type="button" data-ch="${n}"${full ? " disabled aria-disabled=\"true\"" : ""}>
          <i class="chan-no">${n}</i>
          <span class="chan-info">
            <b>${n}채널</b>
            <span class="chan-sub">${c}/${Chan.CAP}명 · ${full ? "가득 참" : "여유 있음"}</span>
            <span class="chan-bar"><span style="width:${Math.min(100, (c / Chan.CAP) * 100).toFixed(0)}%"></span></span>
          </span>
          <em>${here ? "지금 여기" : full ? "가득 참" : "입장"}</em>
        </button>`);
    }
    openSheet(`
      <div class="grabber"></div>
      <div class="eyebrow" style="text-align:center">마을 채널</div>
      <div class="h-title" style="font-size:21px;margin-top:3px;text-align:center">채널을 골라 주세요</div>
      <p class="small center" style="margin:6px 0 0">한 채널에 20명까지 함께 머물러요.<br>가득 찬 채널은 건넌뛰고 빈 채널로 안내합니다.</p>
      <div class="chan-list">${rows.join("")}</div>
      <button class="btn ghost sm" id="chanPeople" style="margin-top:12px">👥 이 채널의 사람들 보기</button>
      <button class="btn ghost sm" id="chanClose" style="margin-top:8px">닫기</button>
    `);
    $$(".chan-row", $("#sheetBody")).forEach((b) => {
      b.onclick = () => {
        if (Chan.switchTo(b.dataset.ch)) channelSheet();
      };
    });
    const c = $("#chanClose"); if (c) c.onclick = closeSheet;
    const p = $("#chanPeople"); if (p) p.onclick = visitorSheet;
  }

  function visitorSheet() {
    const info = (window.DalbitWorld && window.DalbitWorld.visitorsInfo)
      ? window.DalbitWorld.visitorsInfo()
      : { count: 1, walking: [], inside: [] };
    const myName = (window.DalbitWorld && window.DalbitWorld.nickname)
      ? window.DalbitWorld.nickname()
      : ((S.profile && S.profile.name) || "나");
    const myGender = (S.profile && S.profile.gender) || "female";
    const rows = [
      `<div class="visitor-row"><span class="av ${myGender === "male" ? "m" : "f"}">🙂</span>
        <div><div class="nm">${esc(myName)} <span class="me-tag pill gold" style="font-size:10px;padding:1px 7px">나</span></div>
        <div class="wh">지금 마을을 걷는 중</div></div></div>`
    ].concat(info.walking.map(w =>
      `<div class="visitor-row"><span class="av ${w.gender === "m" ? "m" : "f"}">${w.gender === "m" ? "🧑" : "👩"}</span>
        <div><div class="nm">${esc(w.name)}</div><div class="wh">${esc(w.where)}</div></div></div>`
    )).concat(info.inside.map(w =>
      `<div class="visitor-row"><span class="av">🏮</span>
        <div><div class="nm">${esc(w.name)}</div><div class="wh">${esc(w.where)}</div></div></div>`
    ));
    openSheet(`
      <div class="grabber"></div>
      <div class="eyebrow" style="text-align:center">마을 사람들</div>
      <div class="h-title" style="font-size:22px;margin-top:4px;text-align:center">${Chan.cur}채널에 <span class="gold">${Chan.count()}명</span></div>
      <p class="small center" style="margin:6px 0 2px">한 채널에 20명까지 함께 머물러요 · 같이 걷는 이웃에게 말을 걸어 보세요.</p>
      <div class="visitor-list">${rows.join("")}</div>
      <button class="btn ghost sm" id="btnVisitorClose" style="margin-top:14px">닫기</button>
    `);
    const btn = $("#btnVisitorClose");
    if (btn) btn.onclick = closeSheet;
  }

  function updateHudCount() {
    if ($("#hudCount")) Chan.render();
  }

  /* ============================================================
     1) 오늘의 운세
     ============================================================ */
  function fmtBirth(b) {
    if (!b) return "";
    const lunar = b.isLunar ? "음력 " : "";
    const t = b.unknownTime ? "시간 모름" : `${String(b.hour).padStart(2, "0")}:${String(b.minute || 0).padStart(2, "0")}`;
    return `${lunar}${b.y}년 ${b.m}월 ${b.d}일 · ${t}`;
  }

  /* 3색 화면 공용 도우미 — 문장을 앞/뒤로 나눠 뒤 문장을 강조한다 */
  function tcSplitBold(t) {
    const s2 = String(t == null ? "" : t).trim();
    const i = s2.indexOf(". ");
    if (i < 0) return esc(s2);
    return `${esc(s2.slice(0, i + 1))} <b>${esc(s2.slice(i + 2))}</b>`;
  }
  function tcFirstSentence(t) {
    const s2 = String(t == null ? "" : t).trim();
    const i = s2.indexOf(". ");
    return i < 0 ? s2 : s2.slice(0, i + 1);
  }
  // 받침에 맞는 조사를 고른다 (을/를, 으로/로 …)
  function tcJosa(word, withBatchim, withoutBatchim) {
    const s2 = String(word == null ? "" : word).trim();
    if (!s2) return withoutBatchim;
    const c = s2.charCodeAt(s2.length - 1);
    if (c < 0xAC00 || c > 0xD7A3) return withoutBatchim;
    return (c - 0xAC00) % 28 ? withBatchim : withoutBatchim;
  }

  function renderToday() {
    const f = C.todayFortune(S.profile, new Date());
    const p = S.profile;
    const el = $("#screen-today");
    el.classList.add("tc-today");
    el.scrollTop = 0;
    const who = p && p.name ? `<span class="tc-name">${esc(p.name)}님</span>, ` : "";
    const filled = Math.max(1, Math.min(5, Math.round(f.score / 20)));
    const DOTS = ["#FF8A6D", "#FFB02E", "#33C6A2", "#FF8A6D", "#FFB02E"];
    const NUMS = ["#D2543A", "#C98516", "#0E8A70", "#D2543A", "#C98516"];

    const profCard = p ? "" : `
      <div class="card gold-edge" style="margin-top:13px">
        <div class="eyebrow">한 번만 등록하면</div>
        <div class="h-title" style="font-size:19px;margin-top:5px">생년월일을 등록하면 오늘의 운세가 정확해져요</div>
        <p class="small" style="margin:6px 0 14px">사주·궁합·타로 해석이 모두 이 정보를 기준으로 계산됩니다. 이름과 생년월일만 있으면 됩니다.</p>
        <button class="btn" id="btnProfile">내 생년월일 등록하기</button>
      </div>`;

    el.innerHTML = `
      <button class="chip plain" id="btnBackVillage">← 달빛 운세 마을</button>
      <div class="tc-hello">
        <div class="t">${who}${esc(f.greeting)}</div>
        <div class="s">${esc(f.dateText)}${f.lunarText ? " · " + esc(f.lunarText) : ""} · <b>${esc(f.ganji)}</b> — 오늘의 기운을 세 줄로 정리했어요</div>
        <div class="visit-line">🔥 ${Visit.streak}일째 방문 중${Visit.firstToday ? " · 오늘 처음 인사드려요" : ""}</div>
      </div>

      <div class="tc-hero">
        <div class="tc-hero-txt">
          <div class="tc-hero-k">오늘의 총운</div>
          <div class="tc-score">${f.score}<i>/100</i></div>
          <div class="tc-stars">${"★".repeat(filled)}${"☆".repeat(5 - filled)}</div>
          <div class="tc-hero-chip">행운 시간 ${esc(f.lucky.time)}</div>
        </div>
        <img class="tc-mascot" src="assets/img/mascot-cat.webp" alt="" draggable="false">
      </div>

      <div class="tc-3 tc-k1">
        <div class="tc-badge">1</div>
        <div class="tc-body2">
          <div class="tc-lab">총운</div>
          <div class="tc-val">${tcSplitBold(f.total)}</div>
        </div>
      </div>

      <div class="tc-3 tc-k2">
        <div class="tc-badge">2</div>
        <div class="tc-body2">
          <div class="tc-lab">행운 포인트</div>
          <div class="tc-chips"><span>${esc(f.lucky.color)}</span><span>숫자 ${esc(f.lucky.number)}</span><span>${esc(f.lucky.time)}</span></div>
        </div>
      </div>

      <div class="tc-3 tc-k3">
        <div class="tc-badge">3</div>
        <div class="tc-body2">
          <div class="tc-lab">오늘 한마디</div>
          <div class="tc-val">${tcSplitBold(f.advice)}</div>
        </div>
      </div>

      <div class="tc-areas">
        <div class="tc-h">영역 한눈에 <em>자세히는 눌러서</em></div>
        <div class="tc-arow">
          ${f.cats.map((c, i) => `
            <div class="tc-apill">
              <div class="d" style="background:${DOTS[i % 5]}"></div>
              <div class="n" style="color:${NUMS[i % 5]}">${c.v}</div>
              <div class="k">${esc(c.name)}</div>
            </div>`).join("")}
        </div>
      </div>

      ${profCard}

      <details class="tc-details">
        <summary>자세히 보기 <small>달빛이 전하는 말 · 행운 상세</small><span class="tc-chev">▾</span></summary>
        <div class="tc-dbody">
          <div class="card">
            <div class="section-title" style="margin-top:0">달빛이 전하는 말</div>
            <p class="small" style="margin:0 0 8px">${esc(f.moneyLine)}</p>
            <p class="small" style="margin:0 0 8px">${esc(f.loveLine)}</p>
            <p class="small" style="margin:0 0 8px">${esc(f.workLine)}</p>
            <p class="small" style="margin:0">${esc(f.healthLine)}</p>
            <p class="advice-quote" style="margin-top:12px">“${esc(f.advice)}”</p>
          </div>
          <div class="card">
            <div class="section-title" style="margin-top:0">오늘의 행운</div>
            <div class="lucky-grid">
              <div class="lucky"><div class="k">행운의 색</div><div class="v">${esc(f.lucky.color)}</div></div>
              <div class="lucky"><div class="k">행운의 숫자</div><div class="v">${esc(f.lucky.number)}</div></div>
              <div class="lucky"><div class="k">좋은 시간</div><div class="v">${esc(f.lucky.time)}</div></div>
              <div class="lucky"><div class="k">좋은 방향</div><div class="v">${esc(f.lucky.direction)}</div></div>
            </div>
            <div class="lucky" style="margin-top:9px"><div class="k">오늘 어울리는 음식</div><div class="v">${esc(f.lucky.food)}</div></div>
          </div>
        </div>
      </details>

      <p class="tc-note">☀️ <b>매일 자정</b>에 새 운세가 열립니다 · 🔥 ${Visit.streak}일째 방문</p>
      <div class="daily-note">
        <span class="dn-ico">🌙</span>내일 오시면 <b>오늘의 운세·타로</b>가 새로 열려요 · <b>행운의 나무</b>는 언제든 물을 줄 수 있어요.
      </div>
      <p class="disclaimer">달빛 운세의 모든 풀이는 전통 명리·성명학 이론을 바탕으로 한 참고용 콘텐츠입니다.<br>의료·투자·법률 판단의 근거로 사용할 수 없습니다.</p>
    `;
    const btn = $("#btnProfile", el);
    if (btn) btn.onclick = profileSheet;
    const back = $("#btnBackVillage", el);
    if (back) back.onclick = () => App.leaveRoom();
  }
  /* ============================================================
     2) 사주팔자
     ============================================================ */
  function birthForm(idPrefix, prefill, opt) {
    const b = prefill || null;
    const o = opt || {};
    const optional = !!o.optional;      // 궁합: 생년월일을 몰라도(이름만으로도) 볼 수 있게
    const now = new Date();
    const years = [];
    for (let y = now.getFullYear(); y >= 1930; y--) years.push(y);
    const sel = (v, cur) => (cur !== null && cur !== undefined && cur !== "" && +cur === +v ? " selected" : "");
    const by = b ? b.y : null, bm = b ? b.m : null, bd = b ? b.d : null;
    const bh = b ? b.hour : null, bmi = b ? b.minute : null;
    const female = !b || b.gender !== "male";
    const lunar = !!(b && b.isLunar);
    const unk = !!(b && b.unknownTime);
    const months = Array.from({ length: 12 }, (_, i) => i + 1);
    const days = Array.from({ length: 31 }, (_, i) => i + 1);
    return `
      <div class="field">
        <label class="label">이름</label>
        <input class="input" id="${idPrefix}-name" placeholder="예: 김하늘" value="${b && b.name ? esc(b.name) : ""}">
      </div>
      <div class="field">
        <label class="label">성별</label>
        <div class="seg" id="${idPrefix}-gender">
          <button type="button" data-v="female" class="${female ? "on" : ""}">여성</button>
          <button type="button" data-v="male" class="${female ? "" : "on"}">남성</button>
        </div>
      </div>
      <div class="field">
        <label class="label">양력 / 음력</label>
        <div class="seg" id="${idPrefix}-cal">
          <button type="button" data-v="solar" class="${lunar ? "" : "on"}">양력</button>
          <button type="button" data-v="lunar" class="${lunar ? "on" : ""}">음력</button>
        </div>
      </div>
      <div class="field">
        <label class="label">생년월일${optional ? ` <span class="tiny" style="font-weight:400">(몰라도 괜찮아요)</span>` : ""}</label>
        <div class="row-3">
          <select class="select" id="${idPrefix}-y" aria-label="태어난 해">${optional ? `<option value="">연도</option>` : ""}${years.map(y => `<option value="${y}"${sel(y, by)}>${y}년</option>`).join("")}</select>
          <select class="select" id="${idPrefix}-m" aria-label="태어난 달">${optional ? `<option value="">월</option>` : ""}${months.map(m => `<option value="${m}"${sel(m, bm)}>${m}월</option>`).join("")}</select>
          <select class="select" id="${idPrefix}-d" aria-label="태어난 날">${optional ? `<option value="">일</option>` : ""}${days.map(d => `<option value="${d}"${sel(d, bd)}>${d}일</option>`).join("")}</select>
        </div>
      </div>
      <div class="field">
        <label class="label">태어난 시간 <span class="tiny">(모르면 아래를 체크)</span></label>
        <div class="row-2">
          <select class="select" id="${idPrefix}-h">${Array.from({ length: 24 }, (_, i) => `<option value="${i}"${sel(i, bh)}>${String(i).padStart(2, "0")}시</option>`).join("")}</select>
          <select class="select" id="${idPrefix}-mi">${[0, 10, 20, 30, 40, 50].map(m => `<option value="${m}"${sel(m, bmi)}>${String(m).padStart(2, "0")}분</option>`).join("")}</select>
        </div>
        <label style="display:flex;align-items:center;gap:10px;margin-top:11px;font-size:14px;color:var(--ink-soft)">
          <input type="checkbox" id="${idPrefix}-unknown" style="width:20px;height:20px;accent-color:#f0a93c"${unk ? " checked" : ""}> 시간을 모릅니다 (시주 제외)
        </label>
      </div>`;
  }

  function bindBirthForm(prefix) {
    $$(`#${prefix}-gender button`).forEach(b => b.onclick = () => {
      $$(`#${prefix}-gender button`).forEach(x => x.classList.remove("on"));
      b.classList.add("on");
    });
    $$(`#${prefix}-cal button`).forEach(b => b.onclick = () => {
      $$(`#${prefix}-cal button`).forEach(x => x.classList.remove("on"));
      b.classList.add("on");
    });
  }
  function readBirthForm(prefix) {
    const name = ($(`#${prefix}-name`) || {}).value || "";
    const gender = ($(`#${prefix}-gender .on`) || {}).dataset ? $(`#${prefix}-gender .on`).dataset.v : "female";
    const isLunar = $(`#${prefix}-cal .on`) && $(`#${prefix}-cal .on`).dataset.v === "lunar";
    const unknownTime = $(`#${prefix}-unknown`) ? $(`#${prefix}-unknown`).checked : false;
    const y = +($(`#${prefix}-y`) || {}).value || 0;
    const m = +($(`#${prefix}-m`) || {}).value || 0;
    const d = +($(`#${prefix}-d`) || {}).value || 0;
    return {
      name: name.trim(), gender, isLunar, unknownTime,
      y, m, d, hasBirth: !!(y && m && d),
      hour: +$(`#${prefix}-h`).value, minute: +$(`#${prefix}-mi`).value
    };
  }

  function sajuResultHTML(s, deep) {
    const basic = C.sajuBasic(s);
    const pillars = [["년주", s.pillars.year], ["월주", s.pillars.month], ["일주", s.pillars.day], ["시주", s.pillars.hour]];
    const godOf = (p, isDay) => {
      if (!p) return "";
      if (isDay) return "일간";
      return C.tenGodOf(p.s, s.pillars.day.s);
    };
    return `
      <div class="card gold-edge">
        <div class="eyebrow">${esc(s.gender === "female" ? "여성" : "남성")} · ${s.unknownTime ? "시간 모름" : E.CHEONGAN_KR[s.pillars.hour.s] + E.GANJI_KR[s.pillars.hour.b] + "시"}</div>
        <div class="h-title" style="font-size:23px;margin-top:5px">${basic.profileTitle}</div>
        <div class="h-sub">${s.solar.y}년 ${s.solar.m}월 ${s.solar.d}일${s.lunar ? ` (음력 ${s.lunar.m}월 ${s.lunar.d}일${s.lunar.leap ? " 윤달" : ""})` : ""}</div>

        <div class="pillar-table" style="margin-top:14px">
          ${pillars.map(([label, p], i) => `
            <div class="pillar">
              <div class="p-label">${label}</div>
              <div class="p-char ${i === 2 ? "big" : ""}">${p ? E.CHEONGAN[p.s] : "—"}</div>
              <div class="p-char ${i === 2 ? "big" : ""}" style="font-size:${i === 2 ? 27 : 24}px">${p ? E.GANJI[p.b] : "—"}</div>
              <div class="p-kr">${p ? E.CHEONGAN_KR[p.s] + E.GANJI_KR[p.b] : "시주 없음"}</div>
              <div class="p-god">${godOf(p, i === 2)}</div>
            </div>`).join("")}
        </div>
        <div class="tiny center" style="margin-top:10px">${s.jeolgi.name} 이후 출생 · ${s.strength} · 대운 ${s.startAge}세 ${s.forward ? "순행" : "역행"}</div>
      </div>

      <div class="card">
        <div class="section-title" style="margin-top:0">오행의 균형</div>
        <div class="elem-bars">
          ${E.ELEMS.map(el => `
            <div class="elem-bar">
              <div class="e-name" style="color:${E.ELEM_COLOR[el]}">${el}</div>
              <div class="track"><div class="fill" style="width:${(s.counts[el] / 8) * 100}%;background:${E.ELEM_COLOR[el]}"></div></div>
              <div class="e-num">${s.counts[el]}</div>
            </div>`).join("")}
        </div>
        <p class="small" style="margin-top:12px">${basic.elemLine} ${C.ELEM_TEXT[basic.minElem].lack}</p>
      </div>

      <div class="card">
        <div class="section-title" style="margin-top:0">일간이 말해주는 나</div>
        <div class="chips" style="margin-bottom:11px">
          ${basic.keywords.map(k => `<span class="pill gold">${k}</span>`).join("")}
        </div>
        <p class="small" style="margin:0">${basic.profileDesc}</p>
        <p class="small" style="margin:9px 0 0">${basic.strengthText}</p>
      </div>

      ${deep ? deepHTML(s) : ""}
    `;
  }

  function deepHTML(s) {
    const d = C.sajuDeep(s);
    return `
      <div class="card" style="margin-top:13px">
        <div class="eyebrow">심층 풀이 · 8개 챕터</div>
        ${d.sections.map(sec => `
          <div style="margin-top:16px">
            <div class="section-title" style="margin:0 0 6px">${sec.icon} ${sec.title}</div>
            ${sec.body.map(p => `<p class="small" style="margin:0 0 8px">${p}</p>`).join("")}
          </div>`).join("")}
      </div>

      <div class="card">
        <div class="section-title" style="margin-top:0">대운의 흐름</div>
        ${d.daewoonText.map(x => `
          <div class="list-row">
            <div>
              <div style="font-family:var(--font-title);font-size:15px">${x.age} <span class="gold">${x.ganji}</span></div>
              <div class="r" style="margin-top:2px">${x.text}</div>
            </div>
            <div class="pill gold">${x.elem}</div>
          </div>`).join("")}
      </div>

      <div class="card tint-mint">
        <div class="eyebrow">달빛의 한마디</div>
        <p class="advice-quote" style="margin-top:8px">${d.advice}</p>
      </div>`;
  }

  function renderSaju() {
    const p = S.profile;
    const el = $("#screen-saju");
    el.classList.add("tc-saju");
    el.scrollTop = 0;
    if (!S.sajuShown || !S.lastSaju) {
      el.innerHTML = `
        ${consult("saju", HOSTS.saju.greet)}
        <div style="margin-top:14px">
          <div class="eyebrow">四柱八字</div>
          <div class="h-title" style="margin-top:4px">사주팔자</div>
          <p class="h-sub">생년월일과 태어난 시간으로 4주 8자를 세우고,<br>타고난 기질과 흐름을 8개 챕터로 풀어 드립니다.</p>
          
        </div>
        <div class="card" style="margin-top:13px">
          ${birthForm("sj", p ? { ...p.birth, name: p.name } : null)}
          <button class="btn" id="btnSaju" style="margin-top:18px">사주 보기</button>
        </div>
        <p class="disclaimer">사주 풀이는 전통 명리학에 기반한 참고 콘텐츠이며, 미래를 단정하지 않습니다.</p>
      `;
      bindBirthForm("sj");
      if (p) {
        $("#sj-name").value = p.name || "";
        $("#sj-y").value = p.birth.y; $("#sj-m").value = p.birth.m; $("#sj-d").value = p.birth.d;
        $("#sj-h").value = p.birth.hour; $("#sj-mi").value = p.birth.minute || 0;
        if (p.birth.isLunar) $$("#sj-cal button").forEach(b => b.classList.toggle("on", b.dataset.v === "lunar"));
        if (p.gender === "male") $$("#sj-gender button").forEach(b => b.classList.toggle("on", b.dataset.v === "male"));
        if (p.birth.unknownTime) $("#sj-unknown").checked = true;
      }
      $("#btnSaju").onclick = () => {
        const b = readBirthForm("sj");
        const s = E.computeSaju(b);
        if (s.error) { toast(s.error); return; }
        talk("saju", NOD_LINE.saju);
        showLoading("만세력을 펴는 중", "절기와 오행을 계산하고 있어요");
        setTimeout(() => {
          hideLoading();
          S.lastSaju = s;
          S.profile = {
            name: b.name || (S.profile && S.profile.name) || "", gender: b.gender,
            birth: { y: b.y, m: b.m, d: b.d, hour: b.hour, minute: b.minute, isLunar: b.isLunar, unknownTime: b.unknownTime }
          };
          save();
          S.sajuShown = true;
          renderSaju();
          toast("사주 풀이가 열렸습니다");
        }, 1300);
      };
      return;
    }

    const s = S.lastSaju;
    const basic = C.sajuBasic(s);
    const deep = C.sajuDeep(s);
    const sec = (kw) => {
      const x = deep.sections.filter(v => v.title.indexOf(kw) >= 0)[0];
      return x && x.body.length ? x.body[0] : "";
    };
    const titleParts = String(basic.profileTitle || "").split(" · ");
    const dmName = E.CHEONGAN_KR[s.dayMaster.stem] + E.ELEM_KR[s.dayMaster.elem];
    const dmHan = E.CHEONGAN[s.dayMaster.stem] + s.dayMaster.elem;
    const dmImg = titleParts[1] || "";
    const ELEM_WORD = { 木: "나무", 火: "불", 土: "흙", 金: "쇠", 水: "물" };
    const BAR_BG = {
      木: "linear-gradient(150deg,#7ADFC4,#33C6A2)",
      火: "linear-gradient(150deg,#FF9C86,#FF7B62)",
      水: "linear-gradient(150deg,#8FD8F0,#5FB8DE)",
      土: "linear-gradient(150deg,#FFD27A,#F5B23C)",
      金: "linear-gradient(150deg,#E7DFD3,#CDC0AE)"
    };
    const hlGod = (t) => esc(t).replace(/^([가-힣]{2}\([^)]*\))/, "<b>$1</b>");
    const pad2 = (n) => String(n).padStart(2, "0");
    const birthTxt = `${s.solar.y}.${pad2(s.solar.m)}.${pad2(s.solar.d)}`
      + (s.lunar ? ` (음 ${s.lunar.m}.${s.lunar.d}${s.lunar.leap ? " 윤달" : ""})` : "") + "생";
    const hourTxt = s.unknownTime ? "시간 모름" : E.CHEONGAN_KR[s.pillars.hour.s] + E.GANJI_KR[s.pillars.hour.b] + "시";
    const advParts = String(deep.advice || "").split(". ");
    const adviceOne = advParts.length > 1 ? advParts.slice(1).join(". ") : (advParts[0] || "");

    el.innerHTML = `
      <div class="print-sheet" data-print-sheet="saju">
      <div class="tc-toprow">
        <div>
          <div class="k">四柱八字</div>
          <div class="t">${esc((s.name || "나") + "의 사주")}</div>
        </div>
        <button class="chip plain" id="btnSajuAgain">다시 보기</button>
      </div>

      ${resultTools("saju")}

      <div class="tc-sage">
        <img src="assets/img/sage-saju.webp" alt="사주 도사님">
        <div class="tc-bubble">8자는 접어두고,<br><b>핵심 세 줄</b>로만 말씀드릴게요.</div>
      </div>

      <div class="tc-ident">
        <div class="k">일간 · ${s.gender === "female" ? "여성" : "남성"} · ${esc(hourTxt)}</div>
        <div class="t">${dmName} · <span>${esc(dmImg)}</span><em>${dmHan}</em></div>
        <div class="s">${birthTxt} · ${ELEM_WORD[basic.maxElem]} 기운이 넉넉한 사주</div>
      </div>

      <div class="tc-oh">
        <div class="h"><b>오행 균형</b><em>가장 강한 기운 · ${basic.maxElem}</em></div>
        <div class="tc-bar">
          ${E.ELEMS.map(x => `<i style="flex:${Math.max(1, s.counts[x])};background:${BAR_BG[x]}">${x} ${s.counts[x]}</i>`).join("")}
        </div>
      </div>

      <div class="tc-3 tc-k1">
        <div class="tc-badge">1</div>
        <div class="tc-body2">
          <div class="tc-lab">성격</div>
          <div class="tc-val"><b>${esc(basic.keywords.slice(0, 2).join(" · "))}</b> — ${esc(tcFirstSentence(basic.profileDesc))}</div>
        </div>
      </div>

      <div class="tc-3 tc-k2">
        <div class="tc-badge">2</div>
        <div class="tc-body2">
          <div class="tc-lab">재물</div>
          <div class="tc-val">${hlGod(tcFirstSentence(sec("재물")))}</div>
        </div>
      </div>

      <div class="tc-3 tc-k3">
        <div class="tc-badge">3</div>
        <div class="tc-body2">
          <div class="tc-lab">인연</div>
          <div class="tc-val">${hlGod(tcFirstSentence(sec("애정")))}</div>
        </div>
      </div>

      <div class="tc-advice">
        <div class="h">도사님 한 줄 조언</div>
        <div class="t">${esc(adviceOne)}</div>
      </div>

      <details class="tc-details">
        <summary>자세히 보기 <small>4주 8자 표 · 대운 · 십성 · 8개 챕터</small><span class="tc-chev">▾</span></summary>
        <div class="tc-dbody">
          ${sajuResultHTML(s, true)}
        </div>
      </details>

      ${PM ? PM.saju(s) : ""}

      <p class="disclaimer">사주 풀이는 전통 명리학에 기반한 참고 콘텐츠이며, 미래를 단정하지 않습니다.</p>
      </div>
    `;
    $("#btnSajuAgain").onclick = () => { S.sajuShown = false; renderSaju(); };
    if (PM) PM.bind(el, "saju", s);
  }

  /* ============================================================
     3) 타로 — 펼쳐진 카드 중에서 사용자가 직접 골라 뒤집는다
     ============================================================ */
  const T = { drawn: [], topic: null, deep: false, spread: [], busy: false };
  const cardArt = (n) => `assets/img/tarot/tarot-${String(n).padStart(2, "0")}.webp`;
  const TAROT_SPREAD_N = 7;
  const TC_DOT = ["#FF7B62", "#FFB02E", "#33C6A2"];
  const TC_INK = ["#C24E34", "#9C6A12", "#0E8A70"];

  // 덱에서 서로 다른 카드 n장을 뽑아 섞는다 (역방향 약 3할)
  function makeSpread(n) {
    const pool = window.TAROT_DECK.slice();
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = pool[i]; pool[i] = pool[j]; pool[j] = t;
    }
    return pool.slice(0, n).map(card => ({ card, reversed: Math.random() > 0.68 }));
  }

  // 뒷면만 보이는 카드
  function tarotBackHTML() {
    return `<div class="tcard"><div class="inner"><div class="face back"></div><div class="face front"></div></div></div>`;
  }

  // 앞면(생성한 타로 일러스트)까지 그린 카드
  function tarotCardHTML(pick, extra) {
    return `<div class="tcard flipped ${extra || ""}">
      <div class="inner">
        <div class="face back"></div>
        <div class="face front"><img class="${pick.reversed ? "rev" : ""}" src="${cardArt(pick.card.n)}" alt="${esc(pick.card.ko)} 타로 카드" draggable="false"></div>
      </div>
    </div>`;
  }

  // 3장 자리 — 아직 비었으면 점선 자리, 고르면 그 카드
  function pickSlotHTML(pick, i) {
    const pos = T.topic.positions[i];
    if (!pick) {
      return `<div class="pick-slot empty" data-k="${i}">
        <div class="ph"><div><b>✧</b>${pos}</div></div>
        <div class="slot-label">${i + 1}번째 자리</div>
      </div>`;
    }
    return `<div class="pick-slot" data-k="${i}">
      ${tarotCardHTML(pick)}
      <div class="slot-label">${pos}</div>
    </div>`;
  }

  // 카드를 뒤집는 소리 (짧은 종이 마찰음)
  let tarotAc = null;
  function tarotFlipSfx() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      tarotAc = tarotAc || new AC();
      if (tarotAc.state === "suspended") tarotAc.resume();
      const ctx = tarotAc, dur = 0.26;
      const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) {
        const p = i / d.length;
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - p, 2.6) * Math.min(1, p * 14);
      }
      const src = ctx.createBufferSource(); src.buffer = buf;
      const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 2100; bp.Q.value = 0.7;
      const g = ctx.createGain(); g.gain.value = 0.09;
      src.connect(bp); bp.connect(g); g.connect(ctx.destination);
      src.start(ctx.currentTime);
    } catch (e) { }
  }

  function renderTarot() {
    const el = $("#screen-tarot");
    el.classList.add("tc-tarot");
    el.scrollTop = 0;

    /* ---- 1. 고민 분야 고르기 ---- */
    if (!T.topic) {
      el.innerHTML = `
        ${consult("tarot", HOSTS.tarot.greet)}
        <div style="margin-top:14px">
          <div class="eyebrow">Tarot · 메이저 아르카나</div>
          <div class="h-title" style="margin-top:4px">오늘의 타로</div>
          <p class="h-sub">지금 가장 궁금한 분야를 고르고,<br>펼쳐진 카드 중에서 세 장을 직접 골라 보세요.</p>
        </div>
        <div class="section-title">고민 분야</div>
        <div class="chips">
          ${window.TAROT_TOPICS.map(t => `<button class="chip" data-topic="${t.id}">${t.icon} ${t.label}</button>`).join("")}
        </div>
        <div class="tarot-stage">
          <div class="tarot-deck">${[0, 1, 2].map(() => tarotBackHTML()).join("")}</div>
        </div>
        <p class="tiny center">분야를 고르면 카드가 펼쳐집니다</p>
        <div class="daily-note">
          <span class="dn-ico">🌙</span>오늘의 카드는 매일 자정에 새로 열려요. 내일 다시 오시면 <b>새 카드 세 장</b>과 <b>새 운세</b>가 기다리고 있어요.
        </div>
      `;
      $$("#screen-tarot .chip[data-topic]").forEach(b => b.onclick = () => {
        T.topic = window.TAROT_TOPICS.find(t => t.id === b.dataset.topic);
        T.drawn = []; T.deep = false; T.spread = makeSpread(TAROT_SPREAD_N); T.busy = false;
        renderTarot();
      });
      return;
    }

    /* ---- 2. 직접 카드 고르기 ---- */
    if (T.drawn.length < 3) {
      if (!T.spread.length) T.spread = makeSpread(TAROT_SPREAD_N);
      const pos = T.topic.positions;
      el.innerHTML = `
        <button class="chip plain" id="btnTarotBack">← 분야 다시 고르기</button>
        <div class="eyebrow" style="margin-top:14px">${T.topic.icon} ${T.topic.label}</div>
        <div class="h-title" style="margin-top:4px;font-size:23px">카드를 직접 골라 주세요</div>
        <p class="h-sub">뒷면 카드 ${T.spread.length}장이 펼쳐져 있어요.<br>마음이 끌리는 카드를 한 장씩 눌러 뒤집어 보세요.</p>

        <div class="tarot-picks" id="picks">
          ${pos.map((p, i) => pickSlotHTML(T.drawn[i], i)).join("")}
        </div>

        <div class="tarot-fan-wrap">
          <div class="tarot-fan" id="deck">
            ${T.spread.map((s, i) => {
              const d = i - (TAROT_SPREAD_N - 1) / 2;
              const used = T.drawn.some(d => d.si === i);
              return `<div class="tcard ${used ? "flipped used" : "pickable"}" data-i="${i}" role="button" tabindex="0" aria-label="${i + 1}번째 카드 뒤집기"
                style="--dx:${d * 42}px;--rot:${d * 3.4}deg;--dy:${d * d * 2.6}px;z-index:${10 - Math.abs(d)}">
                <div class="inner">
                  <div class="face back"></div>
                  <div class="face front"><img class="${s.reversed ? "rev" : ""}" src="${cardArt(s.card.n)}" alt="" draggable="false"></div>
                </div>
              </div>`;
            }).join("")}
          </div>
          <div class="tarot-table"></div>
        </div>

        <p class="tiny center" id="pickHint" style="margin-top:6px">${T.drawn.length ? (3 - T.drawn.length) + "장 더 골라 주세요" : "세 장을 골라 주세요"}</p>
        <button class="chip plain" id="btnShuffle" style="display:block;margin:10px auto 0">카드 섞기</button>
      `;
      $$("#deck .tcard").forEach(c => {
        c.onclick = () => pickFromFan(c);
        c.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pickFromFan(c); } };
      });
      $("#btnTarotBack").onclick = () => { T.topic = null; T.drawn = []; T.spread = []; renderTarot(); };
      $("#btnShuffle").onclick = () => {
        if (T.busy) return;
        T.drawn = []; T.spread = makeSpread(TAROT_SPREAD_N); renderTarot();
        toast("카드를 다시 섞었어요");
      };
      return;
    }

    /* ---- 3. 결과 — 3색 카드 · 키워드 · 한 장 결론 ---- */
    const picks = T.drawn;
    const pos = T.topic.positions;
    const kwOf = (p) => ((p.reversed ? p.card.rev : p.card.up).kw || []);
    const revCount = picks.filter(p => p.reversed).length;
    const nameLine = S.profile && S.profile.name ? `${S.profile.name}님이 고른 카드` : "고른 카드";
    const kwMid = kwOf(picks[1])[0] || picks[1].card.ko;
    const kwLast = kwOf(picks[2])[0] || picks[2].card.ko;

    el.innerHTML = `
      <div class="print-sheet" data-print-sheet="tarot">
      <button class="chip plain" id="btnTarotBack">← 분야 다시 고르기</button>
      <div class="tc-thead">
        <div class="k">${esc(T.topic.label)} · ${picks.length}장 배열</div>
        <div class="t">${esc(nameLine)}</div>
      </div>

      ${resultTools("tarot")}

      <div class="tc-cards3">
        ${picks.map((p, i) => `
          <div class="tc-card3 tc-c${i + 1}">
            <div class="tc-cimg"><img class="${p.reversed ? "rev" : ""}" src="${cardArt(p.card.n)}" alt="${esc(p.card.ko)} 타로 카드" draggable="false"></div>
            <div class="c">${esc(pos[i])} · ${esc(p.card.ko)}</div>
          </div>`).join("")}
      </div>

      <div class="tc-klist">
        ${picks.map((p, i) => {
          const kw = kwOf(p);
          return `<div class="tc-krow">
            <span class="d" style="background:${TC_DOT[i % 3]}"></span>
            <span class="who">${esc(pos[i])}</span>
            <span class="kk" style="color:${TC_INK[i % 3]}">${esc(kw[0] || p.card.ko)}</span>
            <span class="why">${esc(kw.slice(1, 3).join(" · "))}</span>
          </div>`;
        }).join("")}
      </div>

      <div class="tc-upright">${revCount === 0 ? "세 장 모두 정방향 · 흐름이 막히지 않았어요"
        : revCount === picks.length ? "세 장 모두 역방향 · 잠깐 멈추고 정리할 때예요"
          : `${picks.length - revCount}장 정방향 · ${revCount}장 역방향, 흐름에 굴곡이 있어요`}</div>

      <div class="tc-concl">
        <div class="h">한 장으로 말하면</div>
        <div class="t">지금은 <b>${esc(kwMid)}</b>${tcJosa(kwMid, "을", "를")} 지나<br><b>${esc(kwLast)}</b>${tcJosa(kwLast, "으로", "로")} 갑니다.</div>
        <div class="s">${picks[2].reversed
          ? "마지막 카드가 역방향이에요. 결과를 서두르면 어긋날 수 있으니 한 걸음씩 확인하며 가세요."
          : "마지막 카드가 정방향이에요. 지금의 방향을 그대로 밀고 나가도 좋습니다."}</div>
      </div>

      <div class="tc-tip">
        <i>✓</i>
        <p><b>${esc(picks[0].card.ko)}</b> — ${esc(picks[0].card.advice || "")}</p>
      </div>

      <details class="tc-details">
        <summary>자세히 보기 <small>카드별 1차 · 심층 해석</small><span class="tc-chev">▾</span></summary>
        <div class="tc-dbody">
          <div class="card">
            <div class="eyebrow">1차 해석</div>
            ${picks.map((p, i) => {
              const o = p.reversed ? p.card.rev : p.card.up;
              return `<div class="card-read">
                <div class="cr-head">
                  <div class="cr-name">${esc(pos[i])} · ${esc(p.card.ko)}</div>
                  <span class="cr-dir">${p.reversed ? "역방향" : "정방향"}</span>
                </div>
                <p>${o.kw.join(" · ")}</p>
              </div>`;
            }).join("")}
          </div>
          ${deepTarotHTML(picks)}
        </div>
      </details>

      <div class="btn-row">
        <button class="btn dark" id="btnTarotAgain">다시 뽑기</button>
        <button class="btn ghost" id="btnTarotShare">보관하기</button>
      </div>
      <p class="disclaimer">타로는 참고용 오락 콘텐츠입니다. 중요한 결정은 스스로 판단해 주세요.</p>
      </div>
    `;
    $("#btnTarotBack").onclick = () => { T.topic = null; T.drawn = []; T.spread = []; renderTarot(); };
    $("#btnTarotAgain").onclick = () => { T.drawn = []; T.deep = false; T.spread = makeSpread(TAROT_SPREAD_N); renderTarot(); };
    $("#btnTarotShare").onclick = () => toast("이 기기에 결과를 보관했습니다");
  }

  // 팬에서 카드 한 장을 눌렀을 때 — 뒤집고, 자리로 옮긴다
  function pickFromFan(el) {
    const i = +el.dataset.i;
    if (T.busy || T.drawn.length >= 3 || !T.spread[i] || T.drawn.some(d => d.si === i)) return;
    T.busy = true;
    const pick = Object.assign({ si: i }, T.spread[i]);
    el.classList.add("flipped");
    el.classList.remove("pickable");
    tarotFlipSfx();
    setTimeout(() => {
      if (T.drawn.length >= 3) { T.busy = false; return; }
      T.drawn.push(pick);
      const k = T.drawn.length - 1;
      const slot = $(`#picks .pick-slot[data-k="${k}"]`);
      if (slot) {
        slot.classList.remove("empty");
        slot.innerHTML = tarotCardHTML(pick) + `<div class="slot-label">${T.topic.positions[k]}</div>`;
        slot.classList.add("just");
      }
      el.classList.add("used");
      const hint = $("#pickHint");
      if (hint) hint.textContent = T.drawn.length >= 3 ? "세 장을 모두 골랐어요 · 카드를 펼치는 중" : `${3 - T.drawn.length}장 더 골라 주세요`;
      T.busy = false;
      if (T.drawn.length >= 3) {
        S.usage.tarotDraws = (S.usage.tarotDraws || 0) + 1;
        save();
        setTimeout(() => {
          showLoading("카드를 펼치는 중", "달빛이 카드의 의미를 읽고 있어요");
          setTimeout(() => { hideLoading(); T.spread = []; renderTarot(); }, 1100);
        }, 700);
      }
    }, 700);
  }

  function deepTarotHTML(picks) {
    return `
      <div class="card" style="margin-top:13px">
        <div class="eyebrow">심층 해석</div>
        ${picks.map((p, i) => {
          const o = p.reversed ? p.card.rev : p.card.up;
          return `<div style="margin-top:14px">
            <div class="section-title" style="margin:0 0 5px">${T.topic.positions[i]} · ${p.card.ko} ${p.reversed ? "역방향" : "정방향"}</div>
            <p class="small" style="margin:0">${o.text}</p>
          </div>`;
        }).join("")}
        <div class="divider"></div>
        <div class="section-title" style="margin:0 0 6px">세 장이 말하는 것</div>
        <p class="small" style="margin:0 0 9px">${picks[0].card.ko}에서 시작해 ${picks[1].card.ko}를 지나 ${picks[2].card.ko}로 향하는 흐름입니다. ${picks[2].reversed ? "마지막 카드가 역방향이라 결과를 서두르면 어긋날 수 있습니다. 한 걸음씩 확인하며 가세요." : "마지막 카드가 정방향이라 지금의 방향을 밀고 나가도 좋습니다."}</p>
        <p class="advice-quote" style="margin-top:9px">“${picks[0].card.advice}”</p>
      </div>`;
  }

  /* ============================================================
     4) 궁합
     ============================================================ */
  const G = { step: 1 };
  function renderGungap() {
    const el = $("#screen-gungap");
    if (G.step === 1) {
      const last = S.lastGungap || null;
      /* 지난번에 적은 이름·생년월일은 그대로 채워 둔다 (다시 입력이 편하게) */
      const preA = last && last.a ? { ...last.a }
        : (S.profile ? { ...S.profile.birth, name: S.profile.name, gender: S.profile.gender } : null);
      const preB = last && last.b ? { ...last.b } : null;
      const relVal = last && last.rel ? last.rel : "";
      const REL_CHIPS = ["연인", "부부", "부모와 자녀", "친구", "직장 동료"];
      el.innerHTML = `
        ${consult("gungap", HOSTS.gungap.greet)}
        <div style="margin-top:14px">
          <div class="eyebrow">宮合</div>
          <div class="h-title" style="margin-top:4px">궁합</div>
          <p class="h-sub">이름만 적어도, 생년월일까지 넣으면 더 깊이.<br>연인·부부·가족·동업 상대까지.</p>
          
        </div>
        <div class="card" style="margin-top:13px">
          <div class="eyebrow">첫 번째 사람</div>
          <div style="margin-top:9px">${birthForm("ga", preA, { optional: true })}</div>
        </div>
        <div class="card">
          <div class="eyebrow">두 번째 사람</div>
          <div style="margin-top:9px">${birthForm("gb", preB, { optional: true })}</div>
        </div>
        <div class="card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:7px">
            <label class="label" for="gg-rel" style="margin-bottom:0">두 사람의 관계 <span class="tiny" style="font-weight:400">(선택)</span></label>
            <button class="chip plain" id="btnGungapMic" type="button" hidden
              aria-label="말로 두 사람의 관계 쓰기" aria-pressed="false">🎙️ 말로 쓰기</button>
          </div>
          <input class="input" id="gg-rel" maxlength="20" value="${esc(relVal)}"
            placeholder="예) 연인 · 부부 · 친구">
          <div class="chips" style="margin-top:9px">
            ${REL_CHIPS.map(t => `<button class="chip plain" type="button" data-rel="${t}">${t}</button>`).join("")}
          </div>
          <p class="tiny" style="margin:8px 0 0">비워 두어도 괜찮아요. 적어 주시면 그 관계에 맞춰 풀이를 다듬어 드립니다.</p>
        </div>
        <button class="btn" id="btnGungap" style="margin-top:16px">궁합 보기</button>
        <p class="tiny center" style="margin-top:10px">이름만 적으면 이름 궁합, 생년월일을 고르면 사주 궁합까지 함께 봅니다.</p>
        <p class="disclaimer">궁합은 두 사람의 기질과 흐름을 비교한 참고 콘텐츠입니다. 관계를 단정하지 않습니다.</p>
      `;
      bindBirthForm("ga"); bindBirthForm("gb");

      /* 말로 쓰기 — 마이크로 말해 관계 칸에 받아 적는다 (미지원 브라우저는 버튼 숨김) */
      setupMic({
        scope: "gungap", btn: "#btnGungapMic", input: "#gg-rel", max: 20,
        aria: "말로 두 사람의 관계 쓰기", tip: "🎙️ 말씀하시면 관계 칸에 받아 적어요"
      });

      const relIn = $("#gg-rel");
      const relChips = $$("#screen-gungap .chip[data-rel]");
      const syncRelChips = () => relChips.forEach(c => c.classList.toggle("on", c.dataset.rel === relIn.value.trim()));
      relChips.forEach(c => c.onclick = () => {
        const t = c.dataset.rel;
        relIn.value = relIn.value.trim() === t ? "" : t;
        relIn.dispatchEvent(new Event("input"));
        syncRelChips();
      });
      relIn.addEventListener("input", syncRelChips);
      syncRelChips();

      $("#btnGungap").onclick = () => {
        if (STT.active("gungap")) STT.stop("gungap");     // 말하다 만 내용까지 칸에 남긴 뒤 읽는다
        const a = readBirthForm("ga"), b = readBirthForm("gb");
        const relText = (relIn.value || "").trim();
        const canName = !!(a.name && b.name);
        const canBirth = a.hasBirth && b.hasBirth;
        if (!canName && !canBirth) {
          toast(a.name || b.name
            ? "두 사람의 이름을 모두 적거나, 생년월일을 모두 골라 주세요"
            : "두 사람의 이름이나 생년월일을 적어 주세요");
          return;
        }
        talk("gungap", NOD_LINE.gungap);
        showLoading("두 사람의 기운을 맞춰 보는 중", canBirth ? "사주와 이름을 함께 살펴보고 있어요" : "이름의 소리와 획수를 살펴보고 있어요");
        setTimeout(() => {
          hideLoading();
          const res = C.gungap(a, b, { rel: relText });
          if (res.error) { toast(res.error); return; }
          S.lastGungap = { a, b, res, rel: relText };
          S.usage.gungapRuns = (S.usage.gungapRuns || 0) + 1;
          save();
          G.step = 2;
          renderGungap();
        }, canBirth ? 1300 : 900);
      };
      return;
    }

    const { res } = S.lastGungap;
    const mode = res.mode || "both";
    const tag = mode === "both" ? "사주 + 이름" : mode === "saju" ? "사주" : "이름";
    const nmA = res.a.name || "첫 번째 사람", nmB = res.b.name || "두 번째 사람";
    const dayOf = (p) => (p && p.sa && p.sa.pillars && p.sa.pillars.day)
      ? `${E.CHEONGAN_KR[p.sa.pillars.day.s]}${E.GANJI_KR[p.sa.pillars.day.b]}일간` : "이름으로 봄";
    el.innerHTML = `
      <div class="print-sheet" data-print-sheet="gungap">
      <button class="chip plain" id="btnGungapBack">← 다시 입력</button>
      <div class="eyebrow" style="margin-top:14px">宮合 · ${tag}</div>
      ${res.relTitle ? `<div class="chips" style="margin-top:8px"><span class="pill gold">${esc(res.relTitle)}</span></div>` : ""}
      <div class="card gold-edge" style="margin-top:12px">
        <div class="compat-head">
          <div class="compat-person">
            <div class="avatar">${esc((res.a.name || "①").slice(0, 1))}</div>
            <div class="nm">${esc(nmA)}</div>
            <div class="sc">${dayOf(res.a)}</div>
          </div>
          <div class="heart">♥</div>
          <div class="compat-person">
            <div class="avatar">${esc((res.b.name || "②").slice(0, 1))}</div>
            <div class="nm">${esc(nmB)}</div>
            <div class="sc">${dayOf(res.b)}</div>
          </div>
        </div>
        <div class="gauge-ring" style="margin-top:16px">
          ${ring(res.score, 132, 10)}
          <div class="val"><span>${res.score}<small>점</small></span></div>
        </div>
        ${res.elemNote ? `<p class="center small" style="margin:9px 0 0">${esc(res.elemNote)}</p>` : ""}
      </div>

      ${resultTools("gungap")}

      ${res.parts ? `
      <div class="card">
        <div class="section-title" style="margin-top:0">영역별 궁합</div>
        ${res.parts.map(p => `
          <div class="stat-line" style="margin-top:9px">
            <div style="color:var(--ink-soft);font-size:13.5px">${esc(p.name)}</div>
            <div class="track"><div class="fill" style="width:${p.v}%"></div></div>
            <div style="text-align:right;font-size:13.5px">${p.v}</div>
          </div>`).join("")}
      </div>` : ""}

      ${mode !== "name" ? `
      <div class="card">
        <div class="section-title" style="margin-top:0">사주로 보는 궁합</div>
        <p class="small" style="margin:0 0 9px">${esc(res.branchNote)}</p>
        <p class="small" style="margin:0 0 9px">${esc(res.yearNote)}</p>
        <p class="small" style="margin:0">${esc(res.goodText)}</p>
      </div>` : ""}

      ${res.nameG ? `
      <div class="card">
        <div class="section-title" style="margin-top:0">이름 궁합</div>
        <div class="name-card">
          <div class="name-hanja" style="font-size:22px">${esc(res.a.name)}</div>
          <div class="name-meaning">끝소리 기운 ${E.ELEM_KR[N.eumryeong(res.a.name[res.a.name.length - 1])]}</div>
          <div class="name-hanja" style="font-size:22px">${esc(res.b.name)}</div>
        </div>
        <p class="small" style="margin:9px 0 0">${esc(res.nameG.text)}</p>
      </div>` : ""}

      ${res.nameParts ? `
      <div class="card">
        <div class="section-title" style="margin-top:0">이름으로 보는 두 사람</div>
        ${res.nameParts.map((p, i) => `
          <div style="margin-top:${i ? 12 : 4}px">
            <div class="eyebrow" style="font-size:11px">${esc(p.label)}</div>
            <p class="small" style="margin:4px 0 0">${esc(p.text)}</p>
          </div>`).join("")}
      </div>` : ""}

      <div class="card tint-mint">
        <div class="eyebrow">달빛의 조언</div>
        <p class="advice-quote" style="margin-top:8px">${esc(res.advice)}</p>
        ${res.warnText ? `<p class="small" style="margin:10px 0 0">${esc(res.warnText)}</p>` : ""}
        ${res.relNote ? `<p class="small" style="margin:10px 0 0">${esc(res.relNote)}</p>` : ""}
      </div>

      ${mode === "name" && res.nudge ? `
      <div class="card">
        <div class="eyebrow">한 걸음 더</div>
        <p class="small" style="margin:6px 0 0">${esc(res.nudge)}</p>
        <button class="btn ghost sm" id="btnGungapMore" style="margin-top:12px">생년월일 넣고 더 깊이 보기</button>
      </div>` : ""}

      ${PM ? PM.gungap(res) : ""}

      <p class="disclaimer">궁합은 두 사람의 기질과 흐름을 비교한 참고 콘텐츠입니다. 관계를 단정하지 않습니다.</p>
      </div>
    `;
    $("#btnGungapBack").onclick = () => { G.step = 1; renderGungap(); };
    const more = $("#btnGungapMore");
    if (more) more.onclick = () => { G.step = 1; renderGungap(); };
    if (PM) PM.bind(el, "gungap", res);
  }

  /* ============================================================
     5) 작명 · 이름 풀이
     ============================================================ */
  const NM = { tab: "make", result: null, rec: null, birth: null };
  function renderNaming() {
    const el = $("#screen-naming");
    el.innerHTML = `
      ${consult("naming", HOSTS.naming.greet)}
      <div style="margin-top:14px">
        <div class="eyebrow">作名 · 姓名學</div>
        <div class="h-title" style="margin-top:4px">작명 · 이름 풀이</div>
        
      </div>
      <div class="tabs">
        <button class="tab ${NM.tab === "make" ? "on" : ""}" data-tab="make">이름 작명</button>
        <button class="tab ${NM.tab === "check" ? "on" : ""}" data-tab="check">이름 풀이</button>
      </div>
      ${NM.tab === "make" ? namingMakeHTML() : namingCheckHTML()}
      <p class="disclaimer">작명·이름 풀이는 전통 성명학 이론에 따른 참고안입니다. 유파에 따라 달라질 수 있습니다.</p>
    `;
    $$("#screen-naming .tab").forEach(b => b.onclick = () => { NM.tab = b.dataset.tab; renderNaming(); });
    if (NM.tab === "make") bindMake(); else bindCheck();
    if (PM) { const pc = namingPremiumCtx(); if (pc) PM.bind(el, "naming", pc); }
  }

  /* 작명·이름풀이 방의 정밀 리포트 조건 — 지금 화면의 성씨·성별·생년월일을 그대로 넘긴다 */
  function namingPremiumCtx() {
    const surHanja = (sur) => {
      const list = (window.SURNAMES || {})[sur] || [];
      return list.length ? list[0][0] : null;
    };
    if (NM.tab === "make" && NM.rec) {
      const sur = NM.rec.sur || "";
      return {
        sur: sur,
        surnameHanja: NM.rec.surnameHanja || surHanja(sur),
        gender: NM.rec.gender === "male" ? "male" : "female",
        mood: NM.rec.moodKey || "bright",
        birth: NM.birth || (S.profile && S.profile.birth) || null,
        exclude: (NM.rec.list || []).map(c => c.givenKo)
      };
    }
    if (NM.tab === "check" && NM.result) {
      const r = NM.result;
      return {
        sur: r.surname,
        surnameHanja: r.surnameHanja || surHanja(r.surname),
        gender: (S.profile && S.profile.gender) || "female",
        mood: "bright",
        birth: (S.profile && S.profile.birth) || null,
        exclude: [(r.chars || []).map(c => c.ko).join("")]
      };
    }
    return null;
  }

  function namingMakeHTML() {
    const moods = Object.keys(N.MOODS).map(k => `<button class="chip" data-mood="${k}">${N.MOODS[k].label}</button>`).join("");
    if (!NM.rec) {
      const b = NM.birth || {};
      const solar = !b.isLunar;
      const hours = [
        ["", "🕛 모름 (시간 없이)"],
        ["0", "자시 (23~01시)"], ["2", "축시 (01~03시)"], ["4", "인시 (03~05시)"],
        ["6", "묘시 (05~07시)"], ["8", "진시 (07~09시)"], ["10", "사시 (09~11시)"],
        ["12", "오시 (11~13시)"], ["14", "미시 (13~15시)"], ["16", "신시 (15~17시)"],
        ["18", "유시 (17~19시)"], ["20", "술시 (19~21시)"], ["22", "해시 (21~23시)"]
      ];
      return `
        <p class="h-sub" style="margin-top:12px">성씨와 원하는 분위기를 고르면<br>수리 4격과 오행을 통과한 이름을 골라 드립니다.</p>
        <div class="card" style="margin-top:12px">
          <div class="field">
            <label class="label">성씨</label>
            <div class="row-2">
              <input class="input" id="nm-sur" placeholder="예: 김" maxlength="2" value="${S.profile && S.profile.surname ? esc(S.profile.surname) : ""}">
              <select class="select" id="nm-surhanja"></select>
            </div>
          </div>
          <div class="field">
            <label class="label">성별</label>
            <div class="seg" id="nm-gender"><button data-v="female" class="on">여성</button><button data-v="male">남성</button></div>
          </div>
          <div class="field">
            <label class="label">원하는 분위기</label>
            <div class="chips" id="nm-mood">${moods}</div>
          </div>
          <div class="field">
            <label class="label">태어난 날짜 <span class="tiny">(선택 · 모르면 비워 두세요)</span></label>
            <div class="row-3">
              <input class="input" id="nm-by" inputmode="numeric" maxlength="4" placeholder="년 (예: 2020)" value="${esc(b.y || "")}">
              <input class="input" id="nm-bm" inputmode="numeric" maxlength="2" placeholder="월" value="${esc(b.m || "")}">
              <input class="input" id="nm-bd" inputmode="numeric" maxlength="2" placeholder="일" value="${esc(b.d || "")}">
            </div>
            <div class="seg" id="nm-cal" style="margin-top:9px">
              <button data-v="solar" class="${solar ? "on" : ""}">양력</button>
              <button data-v="lunar" class="${solar ? "" : "on"}">음력</button>
            </div>
          </div>
          <div class="field">
            <label class="label">태어난 시간 <span class="tiny">(선택)</span></label>
            <select class="select" id="nm-hour">${hours.map(([v, t]) => `<option value="${v}"${String(b.hour == null ? "" : b.hour) === v ? " selected" : ""}>${t}</option>`).join("")}</select>
            <p class="tiny" style="margin-top:6px">날짜를 넣으면 그 사주에서 모자란 오행을 이름으로 보태 드려요. 모르면 비워 두셔도 그대로 작명합니다.</p>
          </div>
          <button class="btn" id="btnMake" style="margin-top:18px">이름 8개 추천받기</button>
        </div>
        <p class="tiny center" style="margin-top:10px">획수는 원획 기준이며, 실제 감정은 유파에 따라 다를 수 있습니다.</p>`;
    }
    const lackLabel = NM.rec.saju ? NM.rec.saju.lack.map(e => E.ELEM_KR[e]).join("·") : "";
    return `
      <div class="print-sheet" data-print-sheet="naming">
      <div class="row" style="display:flex;justify-content:space-between;align-items:center;margin-top:12px">
        <div>
          <div class="eyebrow">${esc(NM.rec.mood)} ${esc(NM.rec.genderLabel || "")} 이름</div>
          <div class="h-title" style="font-size:20px;margin-top:2px">${esc(NM.rec.sur)}씨에게</div>
        </div>
        <button class="chip plain" id="btnMakeReset">다시</button>
      </div>

      ${resultTools("naming")}
      ${NM.rec.saju
        ? `<div class="saju-note">🌿 사주 오행(${esc(lackLabel)} 기운)을 함께 보완했어요${NM.rec.saju.unknownTime ? " · 시간은 모름으로 보고 삼주로 계산" : ""}</div>`
        : (NM.rec.birthGiven ? `<div class="saju-note soft">넣어 주신 날짜로 사주를 읽지 못해 수리·발음으로만 골랐어요</div>` : "")}
      <div class="free-note" style="margin-top:8px">추천 ${NM.rec.list.length}개</div>
      ${NM.rec.list.map((c, i) => `
        <div class="card" style="margin-top:11px">
          <div class="name-card">
            <div>
              <div class="name-hanja">${c.hanja}</div>
              <div class="name-kr">${esc(c.ko)}</div>
            </div>
            <div class="name-meaning">${esc(c.meaning)}</div>
            <div style="text-align:right">
              <div class="pill ${c.score >= 88 ? "badge-good" : "badge-mid"}">${c.score}점</div>
            </div>
          </div>
          <div class="grid4">
            <div class="g-item"><div class="k">원격</div><div class="v">${c.sagyeok.won.v}수 · ${c.sagyeok.won.s.grade}</div></div>
            <div class="g-item"><div class="k">형격</div><div class="v">${c.sagyeok.hyung.v}수 · ${c.sagyeok.hyung.s.grade}</div></div>
            <div class="g-item"><div class="k">이격</div><div class="v">${c.sagyeok.i.v}수 · ${c.sagyeok.i.s.grade}</div></div>
            <div class="g-item"><div class="k">정격</div><div class="v">${c.sagyeok.jeong.v}수 · ${c.sagyeok.jeong.s.grade}</div></div>
          </div>
          <div class="tiny" style="margin-top:8px">오행 흐름 ${c.elemFlow}${c.sajuHit ? ` · 부족한 ${esc(lackLabel)} 기운 보탬` : ""}${i === 0 ? " · 가장 추천하는 이름" : ""}</div>
        </div>`).join("")}${PM ? PM.naming(namingPremiumCtx()) : ""}
      </div>`;
  }

  function namingCheckHTML() {
    if (!NM.result) {
      return `
        <p class="h-sub" style="margin-top:12px">지금 쓰는 이름이 성명학으로 어떤지<br>수리 4격과 오행으로 풀어 드립니다.</p>
        <div class="card" style="margin-top:12px">
          <div class="field">
            <label class="label">성씨</label>
            <input class="input" id="nc-sur" placeholder="예: 김" maxlength="2">
          </div>
          <div class="field">
            <label class="label">이름 (두 글자)</label>
            <div class="row-2">
              <input class="input" id="nc-g1" placeholder="첫 글자" maxlength="1">
              <input class="input" id="nc-g2" placeholder="둘째 글자" maxlength="1">
            </div>
          </div>
          <div class="field">
            <label class="label">한자 선택 <span class="tiny">(모르면 비워두세요)</span></label>
            <div class="row-2">
              <select class="select" id="nc-h1"><option value="">첫 글자 한자</option></select>
              <select class="select" id="nc-h2"><option value="">둘째 글자 한자</option></select>
            </div>
          </div>
          <button class="btn" id="btnCheck" style="margin-top:18px">이름 풀이 보기</button>
        </div>
        <p class="tiny center" style="margin-top:10px">한자를 고르지 않으면 가장 널리 쓰이는 한자로 풀이합니다.</p>`;
    }
    const r = NM.result;
    return `
      <div class="print-sheet" data-print-sheet="naming">
      <div class="row" style="display:flex;justify-content:space-between;align-items:center;margin-top:12px">
        <div>
          <div class="eyebrow">이름 풀이</div>
          <div class="h-title" style="font-size:20px;margin-top:2px">${esc(r.hanjaFull)} ${r.pure ? "" : `<span class="gold" style="font-size:17px">${esc(r.korean)}</span>`}</div>
          <div class="tiny" style="margin-top:1px">${r.pure ? "순우리말 이름 · 한글 자모 획수로 계산" : "한자 이름"}</div>
        </div>
        <button class="chip plain" id="btnCheckReset">다시</button>
      </div>

      ${resultTools("naming")}

      <div class="card gold-edge" style="margin-top:12px">
        <div style="display:flex;align-items:center;justify-content:space-between">
          <div>
            <div class="eyebrow">종합 평가</div>
            <div class="h-title" style="font-size:23px;margin-top:2px">${r.grade}</div>
          </div>
          <div class="gauge-ring" style="width:92px;height:92px;margin:0">
            ${ring(r.score, 92, 8)}
            <div class="val" style="font-size:22px"><span>${r.score}</span></div>
          </div>
        </div>
        <p class="small" style="margin:9px 0 0">${r.comments.join(" ")}</p>
      </div>
      <div class="card">
        <div class="section-title" style="margin-top:0">수리 4격</div>
        <div class="grid4">
          ${r.sagyeok.map(s => `<div class="g-item">
            <div class="k">${s.key}</div>
            <div class="v">${s.v}수 · ${s.s.name}</div>
            <div class="pill ${["대길", "길"].includes(s.s.grade) ? "badge-good" : s.s.grade === "반길" ? "badge-mid" : "badge-bad"}" style="margin-top:5px;display:inline-block">${s.s.grade}</div>
          </div>`).join("")}
        </div>
        <p class="tiny" style="margin-top:9px">${r.sagyeok.map(s => `${s.key} ${s.v}수 — ${s.s.mean}`).join(" / ")}</p>
      </div>
      <div class="card">
        <div class="section-title" style="margin-top:0">소리와 뜻의 오행</div>
        <p class="small" style="margin:0 0 7px">발음 오행(음령) — ${r.eum.map((e, i) => `${["성", "이름1", "이름2"][i] || ""} ${E.ELEM_KR[e]}(${e})`).join(" · ")}</p>
        <p class="small" style="margin:0 0 7px">한자 자원오행 — ${r.jaywon.map((e) => `${E.ELEM_KR[e]}(${e})`).join(" → ")}</p>
        <p class="small" style="margin:0">${r.meaning.join(" / ")}</p>
      </div>${PM ? PM.naming(namingPremiumCtx()) : ""}
      </div>`;
  }

  /* 작명 입력의 '태어난 날짜·시간'을 상태(NM.birth)에 옮겨 적는다 (비워 두면 null) */
  function syncNamingBirth() {
    const v = (sel) => { const el = $(sel); return el ? String(el.value || "").trim() : ""; };
    const cal = $("#nm-cal .on");
    const hourEl = $("#nm-hour");
    const hv = hourEl ? hourEl.value : "";
    const b = {
      y: v("#nm-by"), m: v("#nm-bm"), d: v("#nm-bd"),
      isLunar: !!(cal && cal.dataset && cal.dataset.v === "lunar"),
      hour: (hv === "") ? null : +hv
    };
    NM.birth = (b.y || b.m || b.d) ? b : null;
    return NM.birth;
  }

  /* 입력된 날짜를 실제 계산에 넣을 수 있는지 확인한다. 없으면 null, 잘못되면 {error} */
  function readNamingBirth() {
    const b = syncNamingBirth();
    if (!b) return null;
    if (!b.y || !b.m || !b.d) return { error: "태어난 날짜는 년·월·일을 모두 넣어 주세요 (모르면 전부 비워 두세요)" };
    const y = +b.y, m = +b.m, d = +b.d;
    if (!(y >= 1930 && y <= 2049) || !(m >= 1 && m <= 12) || !(d >= 1 && d <= 31)) {
      return { error: "태어난 날짜를 확인해 주세요 (1930~2049년)" };
    }
    return { value: { y: y, m: m, d: d, isLunar: !!b.isLunar, hour: b.hour } };
  }

  function bindMake() {
    if (NM.rec) {
      $("#btnMakeReset").onclick = () => { NM.rec = null; renderNaming(); };
      return;
    }
    $$("#nm-mood .chip").forEach(c => c.onclick = () => {
      $$("#nm-mood .chip").forEach(x => x.classList.remove("on"));
      c.classList.add("on");
    });
    $$("#nm-gender button").forEach(b => b.onclick = () => {
      $$("#nm-gender button").forEach(x => x.classList.remove("on"));
      b.classList.add("on");
    });
    /* (선택) 태어난 날짜·시간 — 비워 두면 예전과 똑같이 작명한다 */
    $$("#nm-cal button").forEach(b => b.onclick = () => {
      $$("#nm-cal button").forEach(x => x.classList.remove("on"));
      b.classList.add("on");
      syncNamingBirth();
    });
    ["#nm-by", "#nm-bm", "#nm-bd"].forEach(sel => {
      const el = $(sel);
      if (el) el.addEventListener("input", syncNamingBirth);
    });
    const hourEl = $("#nm-hour");
    if (hourEl) hourEl.addEventListener("change", syncNamingBirth);
    syncNamingBirth();
    const surEl = $("#nm-sur");
    const fill = () => {
      const s = surEl.value.trim();
      const list = window.SURNAMES[s] || [];
      $("#nm-surhanja").innerHTML = list.length
        ? list.map(([h, st]) => `<option value="${h}">${h} (${st}획)</option>`).join("")
        : `<option value="">한자 자동</option>`;
    };
    surEl.addEventListener("input", fill); fill();
    $("#btnMake").onclick = () => {
      const sur = surEl.value.trim();
      const mood = ($("#nm-mood .on") || {}).dataset ? $("#nm-mood .on").dataset.mood : "bright";
      const gender = ($("#nm-gender .on") || {}).dataset ? $("#nm-gender .on").dataset.v : "female";
      if (!sur) { toast("성씨를 적어 주세요"); return; }
      if (!window.SURNAMES[sur]) { toast("성씨를 확인해 주세요 (예: 김, 이, 박)"); return; }
      const birth = readNamingBirth();
      if (birth && birth.error) { toast(birth.error); return; }
      talk("naming", NOD_LINE.naming);
      showLoading("이름을 짓는 중", birth ? "사주 오행과 획수를 맞춰 보고 있어요" : "획수와 오행을 맞춰 보고 있어요");
      setTimeout(() => {
        hideLoading();
        const rec = N.recommend({
          surname: sur, surnameHanja: $("#nm-surhanja").value, gender, mood, count: 8,
          birth: birth ? birth.value : null
        });
        if (rec.error) { toast(rec.error); return; }
        if (!rec.list.length) { toast("조건에 맞는 이름을 찾지 못했어요. 분위기를 바꿔 보세요."); return; }
        rec.sur = sur;
        rec.birthGiven = !!birth;
        /* 정밀 리포트가 쓸 조건 (성씨 한자·분위기 키) */
        rec.surnameHanja = (($("#nm-surhanja") || {}).value)
          || (window.SURNAMES[sur] ? window.SURNAMES[sur][0][0] : null);
        rec.moodKey = mood;
        NM.rec = rec;
        S.usage.namingRuns = (S.usage.namingRuns || 0) + 1;
        S.profile = Object.assign({}, S.profile || {}, { surname: sur });
        save();
        renderNaming();
        toast(rec.saju ? "이름 8개를 골랐어요 · 사주 오행도 함께 봤어요" : "이름 8개를 골라 드렸어요");
      }, 1200);
    };
  }

  function bindCheck() {
    if (NM.result) {
      $("#btnCheckReset").onclick = () => { NM.result = null; renderNaming(); };
      return;
    }
    const g1 = $("#nc-g1"), g2 = $("#nc-g2");
    const h1 = $("#nc-h1"), h2 = $("#nc-h2");
    const fillH = (input, sel) => {
      const ch = input.value.trim();
      const list = window.NAME_HANJA[ch] || [];
      sel.innerHTML = `<option value="">한자 자동</option>` + list.map(([h, st, el, mn]) => `<option value="${h}">${h} (${st}획 · ${mn})</option>`).join("");
    };
    g1.addEventListener("input", () => fillH(g1, h1));
    g2.addEventListener("input", () => fillH(g2, h2));
    $("#btnCheck").onclick = () => {
      const sur = $("#nc-sur").value.trim();
      const a = g1.value.trim(), b = g2.value.trim();
      if (!sur || !a) { toast("성씨와 이름을 적어 주세요"); return; }
      const res = N.analyze({
        surname: sur,
        given: [{ ko: a, hanja: h1.value || null }, ...(b ? [{ ko: b, hanja: h2.value || null }] : [])]
      });
      if (res.error) { toast(res.error); return; }
      NM.result = res;
      S.usage.nameChecks = (S.usage.nameChecks || 0) + 1;
      save();
      renderNaming();
    };
  }

  /* ============================================================
     6) 꿈풀이
     ============================================================ */
  const DR = { result: null, text: "" };
  function stopDreamMic(msg) { STT.stop("dream", msg); }   // 방을 나가거나 화면을 다시 그리면 멈춘다

  function renderDream() {
    stopDreamMic();            // 화면을 다시 그리면 듣던 것은 멈춘다
    const el = $("#screen-dream");
    if (!DR.result) {
      el.innerHTML = `
        ${consult("dream", HOSTS.dream.greet)}
        <div style="margin-top:14px">
          <div class="eyebrow">解夢</div>
          <div class="h-title" style="margin-top:4px">꿈풀이</div>
          <p class="h-sub">간밤에 꾼 꿈을 적어 주세요.<br>상징을 읽어 명쾌하게 풀어 드립니다.</p>
          
        </div>
        <div class="card" style="margin-top:13px">
          <div class="field">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:7px">
              <label class="label" for="dr-text" style="margin-bottom:0">꿈 내용</label>
              <button class="chip plain" id="btnDreamMic" type="button" hidden
                aria-label="말로 꿈 내용 쓰기" aria-pressed="false">🎙️ 말로 쓰기</button>
            </div>
            <textarea class="input" id="dr-text" rows="5" style="min-height:128px;line-height:1.7"
              placeholder="예) 커다란 돼지가 집 안으로 들어와서 안았어요. 기분은 좋았습니다."></textarea>
          </div>
          <div class="chips" style="margin-top:11px">
            ${["돼지 꿈", "이빨 빠지는 꿈", "물에 빠지는 꿈", "뱀 꿈", "하늘을 나는 꿈"].map(t => `<button class="chip plain" data-ex="${t}">${t}</button>`).join("")}
          </div>
          <button class="btn" id="btnDream" style="margin-top:16px">꿈 풀이 보기</button>
        </div>
        <p class="tiny center" style="margin-top:10px">꿈은 미래를 단정하지 않습니다. 마음을 비추는 거울로 읽어 주세요.</p>
        <p class="disclaimer">꿈풀이는 전통 해몽 이론에 기반한 참고 콘텐츠입니다.</p>
      `;
      /* 말로 쓰기 — 마이크로 말하면 꿈 내용 칸에 받아 적는다 (미지원 브라우저는 버튼 숨김) */
      setupMic({
        scope: "dream", btn: "#btnDreamMic", input: "#dr-text",
        aria: "말로 꿈 내용 쓰기", tip: "🎙️ 말씀하시면 꿈 내용 칸에 받아 적어요"
      });
      $$("#screen-dream .chip[data-ex]").forEach(b => b.onclick = () => {
        if (STT.active("dream")) stopDreamMic();
        $("#dr-text").value = b.dataset.ex.replace(" 꿈", "") + " 꿈을 꿨습니다.";
        $$("#screen-dream .chip[data-ex]").forEach(x => x.classList.remove("on"));
        b.classList.add("on");
      });
      $("#btnDream").onclick = () => {
        const text = $("#dr-text").value.trim();
        if (text.length < 2) { toast("꿈 내용을 조금 더 적어 주세요"); return; }
        talk("dream", NOD_LINE.dream);
        showLoading("꿈의 상징을 읽는 중", "달빛 아래에서 해몽하고 있어요");
        setTimeout(() => {
          hideLoading();
          DR.result = C.interpretDream(text);
          DR.text = text;
          S.usage.dreamCount = (S.usage.dreamCount || 0) + 1;
          save();
          renderDream();
        }, 1100);
      };
      return;
    }

    const r = DR.result;
    const tagCls = ["길", "대길"].includes(r.tag) ? "badge-good" : r.tag === "주의" ? "badge-bad" : "badge-mid";
    el.innerHTML = `
      <div class="print-sheet" data-print-sheet="dream">
      <button class="chip plain" id="btnDreamBack">← 다른 꿈 풀기</button>
      ${consult("dream", "꿈이 들려준 이야기예요. 천천히 읽어 보세요.", { compact: true })}
      <div class="card gold-edge" style="margin-top:12px">
        <div style="display:flex;align-items:center;justify-content:space-between">
          <div class="eyebrow">꿈풀이 결과</div>
          <span class="pill ${tagCls}">${r.tag}</span>
        </div>
        <div class="h-title" style="font-size:22px;margin-top:6px">${esc(r.title)}</div>
        <p class="small" style="margin:10px 0 0">${esc(r.text)}</p>
        ${r.text2 ? `<p class="small" style="margin:9px 0 0">${esc(r.text2)}</p>` : ""}
        <div class="chips" style="margin-top:12px">${r.matched.map(m => `<span class="pill gold">${esc(m)}</span>`).join("")}</div>
      </div>

      ${resultTools("dream")}

      <div class="card tint-mint">
        <div class="eyebrow">달빛의 조언</div>
        <p class="advice-quote" style="margin-top:8px">${esc(r.advice)}</p>
      </div>
      <div class="card">
        <div class="list-row"><div>내가 적은 꿈</div><div class="r" style="max-width:60%">${esc(DR.text)}</div></div>
        <div class="list-row"><div>오늘 푼 꿈</div><div class="r">${S.usage.dreamCount || 1}번째</div></div>
      </div>
      <button class="btn ghost" id="btnDreamAgain" style="margin-top:12px">다른 꿈 풀기</button>
      <p class="disclaimer">꿈풀이는 전통 해몽 이론에 기반한 참고 콘텐츠입니다.</p>
      </div>
    `;
    $("#btnDreamBack").onclick = () => { DR.result = null; renderDream(); };
    $("#btnDreamAgain").onclick = () => { DR.result = null; renderDream(); };
  }

  /* ============================================================
     7) 기도 · 명상 정자
     ============================================================ */
  function renderMeditation() {
    const el = $("#screen-meditation");
    el.innerHTML = `
      <button class="chip plain" id="btnMedBack">← 마을로</button>
      <div class="hello" style="padding-top:10px">
        <div class="eyebrow">기도 · 명상 정자</div>
        <h1 style="font-size:23px">잠시 마음을 쉬어 가세요</h1>
      </div>

      <div class="med-room" id="medRoom">
        <div class="med-moon"></div>
        <div class="med-monk"><img src="${IMG}sage-monk.webp" alt="명상하는 스님"></div>
        <div class="med-candle" id="medCandle">
          <div class="flame"></div>
          <div class="body"></div>
          <span class="med-candle-tip" id="medCandleTip">🕯️ 여기 촛불</span>
        </div>
        <div class="med-timer-wrap">
          <div class="med-timer" id="medTime">3:00<small> / 3:00</small></div>
          <div class="breath-text" id="medBreath"><span class="breath-dot"></span>준비되면 명상을 시작해 보세요</div>
        </div>
      </div>

      <button class="med-candle-btn" id="medCandleBtn" type="button" aria-pressed="false" aria-label="소원 촛불 켜기">
        <span class="ico">🕯️</span><b>촛불 켜기</b><i class="spark">✨</i>
      </button>

      <div class="sound-row">
        <button class="snd-btn" data-sound="bowl"><span class="ico">🔔</span>싱잉볼</button>
        <button class="snd-btn" data-sound="moktak"><span class="ico">🥁</span>목탁</button>
        <button class="snd-btn" data-sound="rain"><span class="ico">🌧️</span>빗소리</button>
      </div>

      <div class="voice-row">
        <button class="voice-toggle on" id="medVoiceToggle" type="button" aria-pressed="true" aria-label="호흡 음성 안내 끄기">
          <span class="ico">🗣️</span><span class="lb">호흡 음성 안내</span><i class="sw" aria-hidden="true"></i><span class="st">켜짐</span>
        </button>
      </div>

      <div class="med-len">
        <button data-min="1">1분</button>
        <button data-min="3" class="on">3분</button>
        <button data-min="5">5분</button>
      </div>
      <button class="btn" id="medStart" style="margin-top:12px">명상 시작</button>
      <p class="med-caption">왼쪽 촛불을 눌러도 켜져요 · 소리는 이 기기에서만 들립니다</p>
      <p class="disclaimer">명상은 마음을 가다듬기 위한 참고 콘텐츠이며, 의료적 치료를 대신하지 않습니다.</p>
    `;
    $("#btnMedBack").onclick = () => App.go("village");
    M.mount({
      root: el,
      toast,
      onFinish: () => { }
    });
  }

  /* ============================================================
     시트 (프로필 · 소원풍등 · 설정)
     ============================================================ */
  function profileSheet() {
    const p = S.profile;
    openSheet(`
      <div class="grabber"></div>
      <div class="eyebrow">내 정보</div>
      <div class="h-title" style="font-size:21px;margin-top:4px">생년월일 등록</div>
      <p class="tiny" style="margin-top:5px">한 번만 등록하면 오늘의 운세·사주·궁합이 자동으로 채워집니다.</p>
      <div style="margin-top:13px">${birthForm("pf", p ? { ...p.birth, name: p.name } : null)}</div>
      <button class="btn" id="btnProfileSave" style="margin-top:16px">저장하기</button>
      <button class="btn ghost sm" id="btnProfileClose" style="margin-top:8px">닫기</button>
    `);
    bindBirthForm("pf");
    if (p) {
      $("#pf-name").value = p.name || "";
      $("#pf-y").value = p.birth.y; $("#pf-m").value = p.birth.m; $("#pf-d").value = p.birth.d;
      $("#pf-h").value = p.birth.hour;
      if (p.gender === "male") $$("#pf-gender button").forEach(b => b.classList.toggle("on", b.dataset.v === "male"));
      if (p.birth.isLunar) $$("#pf-cal button").forEach(b => b.classList.toggle("on", b.dataset.v === "lunar"));
      if (p.birth.unknownTime) $("#pf-unknown").checked = true;
    }
    $("#btnProfileClose").onclick = closeSheet;
    $("#btnProfileSave").onclick = () => {
      const b = readBirthForm("pf");
      S.profile = Object.assign({}, S.profile || {}, {
        name: b.name, gender: b.gender,
        birth: { y: b.y, m: b.m, d: b.d, hour: b.hour, minute: b.minute, isLunar: b.isLunar, unknownTime: b.unknownTime }
      });
      save(); closeSheet();
      if (window.DalbitWorld && window.DalbitWorld.ready) window.DalbitWorld.setProfile(S.profile);
      if (App.current === "today") renderToday();
      if (App.current === "village") renderVillageHome();
      toast("저장했습니다");
    };
  }

  function spawnLantern(text) {
    // 3D 마을 위로 소원풍등이 떠오른다 — 내가 쓴 소원 글씨가 적힌 큰 등불 딱 하나만
    if (window.DalbitWorld && window.DalbitWorld.ready) window.DalbitWorld.wishLanterns(1, text);
  }

  /* 소원풍등은 연못가 '소원풍등'에서 띄운다.
     마을에 있으면 캐릭터가 그 자리까지 걸어간 뒤 창이 열리고(가까우면 바로),
     다른 화면에서는 곧바로 창을 연다. */
  let wishGoing = false;
  function openWishSpot() {
    const W = window.DalbitWorld;
    if (App.current !== "village" || !W || !W.ready) { wishSheet(); return; }
    if (wishGoing) return;
    let walked = false;
    const go = W.walkToWish(() => {
      wishGoing = false;
      hideWalkHint();
      wishSheet();
    });
    walked = (go === "walk");
    if (walked) {
      wishGoing = true;
      showWalkHint("🏮 연못가 소원풍등으로 걸어가는 중…");
    }
  }

  /* 사람들이 가장 많이 비는 소원 — 한 번 누르면 소원 칸에 바로 들어간다
     l = 단추에 보이는 짧은 말, t = 소원 칸에 들어가는 문장 */
  const WISH_PRESETS = [
    { l: "🌿 가족 모두 건강", t: "🌿 가족 모두 건강하게 해 주세요" },
    { l: "💰 재물운 상승", t: "💰 재물운이 활짝 열리게 해 주세요" },
    { l: "🍀 하는 일 술술", t: "🍀 하는 일이 술술 풀리게 해 주세요" },
    { l: "💕 좋은 인연", t: "💕 좋은 인연을 만나게 해 주세요" },
    { l: "🎓 시험·합격 기원", t: "🎓 시험·합격의 기쁨을 누리게 해 주세요" },
    { l: "🧘 마음의 평안", t: "🧘 마음이 늘 평안하기를" }
  ];

  /* 연못 동전 — 연못가로 걸어가서 동전을 던지고, 물걸이 번진 뒤 오늘의 행운 카드가 뜬다 */
  let pondGoing = false;
  function openPondSpot() {
    const W = window.DalbitWorld;
    const V = window.DalbitVillage;
    const luck = () => {
      S.mini.pond = (S.mini.pond || 0) + 1;
      save();
      if (window.DalbitSound) window.DalbitSound.tone(560, 0.5, 0.09, "triangle");
      if (V && V.playPond) V.playPond();
    };
    if (App.current !== "village" || !W || !W.ready) { luck(); return; }
    if (pondGoing) return;
    const go = W.walkToPond(() => {
      pondGoing = false;
      hideWalkHint();
      if (window.DalbitSound) window.DalbitSound.tone(520, 0.18, 0.07, "square");
      W.tossCoin(() => setTimeout(luck, 240));
    });
    if (go === "walk") {
      pondGoing = true;
      showWalkHint("🪙 동전 던지는 곳으로 걸어가는 중…");
    }
  }

  function wishSheet() {
    openSheet(`
      <div class="grabber"></div>
      <div class="eyebrow" style="text-align:center">소원풍등</div>
      <div class="h-title" style="font-size:21px;margin-top:4px;text-align:center">소원을 등불에 새겨 보세요</div>

      <div class="wish-preview">
        <div class="wl">
          <div class="wl-body"><span class="wl-text empty" id="wlText">소원을 적으면 여기에 새겨져요</span></div>
          <div class="wl-bottom"></div>
        </div>
      </div>

      <div class="eyebrow" style="margin-top:2px">자주 비는 소원 · 누르면 바로 들어가요</div>
      <div class="wish-chips" id="wishChips">
        ${WISH_PRESETS.map((w, i) => `<button class="wish-chip" type="button" data-i="${i}">${w.l}</button>`).join("")}
      </div>

      <div class="field" style="margin-top:10px">
        <div class="wish-input-wrap">
          <textarea class="input" id="wishText" rows="3" maxlength="60" style="min-height:88px;line-height:1.7;padding-right:54px"
            placeholder="예) 가족 모두 건강하고, 아이들이 하는 일이 잘 되게 해 주세요."></textarea>
          <button class="wish-mic" id="btnWishMic" type="button" aria-label="말로 소원 쓰기">🎙️</button>
        </div>
      </div>
      <button class="btn" id="btnWish" style="margin-top:12px">등불에 새겨 띄우기</button>
      <button class="btn ghost sm" id="btnWishClose" style="margin-top:8px">닫기</button>
      ${S.mini.wishes.length ? `<div class="divider"></div><div class="eyebrow">지난 소원</div>` +
        S.mini.wishes.slice(0, 3).map(w => `<div class="list-row"><div style="font-size:13.5px">${esc(w.text)}</div><div class="r">${w.at}</div></div>`).join("") : ""}
    `);

    const ta = $("#wishText");
    const label = $("#wlText");
    const chips = $$("#wishChips .wish-chip");
    ta.addEventListener("input", () => {
      const v = ta.value.trim();
      label.textContent = v || "소원을 적으면 여기에 새겨져요";
      label.classList.toggle("empty", !v);
      chips.forEach(c => c.classList.toggle("on", WISH_PRESETS[+c.dataset.i].t === v));
    });

    /* 인기 소원 원터치 — 소원 칸과 등불 미리보기에 바로 들어간다 */
    chips.forEach(ch => {
      ch.onclick = () => {
        const t = WISH_PRESETS[+ch.dataset.i].t;
        ta.value = (ta.value.trim() === t) ? "" : t;
        ta.dispatchEvent(new Event("input"));
        if (window.DalbitSound) window.DalbitSound.tone(720, 0.16, 0.06, "sine");
      };
    });

    /* 말로 쓰기 — 마이크로 말하면 소원 칸에 받아 적는다 */
    const mic = $("#btnWishMic");
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      if (mic) mic.hidden = true;
    } else if (mic) {
      mic.onclick = () => {
        if (wishMic) { try { wishMic.stop(); } catch (e) { } return; }
        let rec;
        try { rec = new SR(); } catch (e) { toast("이 기기에서는 말로 쓰기를 쓸 수 없어요"); return; }
        wishMic = rec;
        rec.lang = "ko-KR";
        rec.interimResults = false;
        rec.continuous = false;
        rec.maxAlternatives = 1;
        mic.classList.add("on");
        mic.textContent = "⏹";
        mic.setAttribute("aria-label", "말로 쓰기 그만두기");
        toast("🎙️ 말씀하시면 소원 칸에 받아 적어요");
        rec.onresult = (e) => {
          let said = "";
          for (let i = 0; i < e.results.length; i++) said += e.results[i][0].transcript + " ";
          said = said.trim();
          if (!said) return;
          const cur = ta.value.trim();
          ta.value = (cur ? cur + " " : "") + said;
          if (ta.value.length > 60) ta.value = ta.value.slice(0, 60);
          ta.dispatchEvent(new Event("input"));
        };
        rec.onerror = (e) => {
          const err = e && e.error;
          if (err === "not-allowed" || err === "service-not-allowed") toast("마이크 사용을 허락해 주세요");
          else if (err !== "aborted" && err !== "no-speech") toast("잘 알아듣지 못했어요 · 다시 말씀해 주세요");
        };
        rec.onend = () => {
          wishMic = null;
          mic.classList.remove("on");
          mic.textContent = "🎙️";
          mic.setAttribute("aria-label", "말로 소원 쓰기");
        };
        try { rec.start(); } catch (e) { rec.onend(); toast("말로 쓰기를 시작하지 못했어요"); }
      };
    }

    $("#btnWishClose").onclick = closeSheet;
    $("#btnWish").onclick = () => {
      const text = ta.value.trim();
      if (text.length < 2) { toast("소원을 조금 더 적어 주세요"); return; }
      S.mini.wishes.unshift({ text: text.slice(0, 60), at: new Date().toLocaleDateString("ko-KR") });
      S.mini.wishes = S.mini.wishes.slice(0, 20);
      S.mini.lanterns = (S.mini.lanterns || 0) + 1;   // 하늘로 띄운 소원풍등 수
      save();
      closeSheet();
      spawnLantern(text.slice(0, 60));
      if (window.DalbitSound) {
        window.DalbitSound.tone(660, 1.2, 0.09, "sine");
        setTimeout(() => window.DalbitSound.tone(880, 1.6, 0.05, "sine"), 260);
      }
      toast("소원풍등을 하늘로 띄웠습니다 · 소원이 이루어지길");
    };
  }

  /* 첫 입장 온보딩 — 이름·생년월일·성별을 받아 나이대 캐릭터를 정한다 */
  function welcomeSheet() {
    openSheet(`
      <div class="grabber"></div>
      <div class="wl-hero">🌙</div>
      <div class="eyebrow" style="text-align:center">달빛 운세 마을</div>
      <div class="h-title" style="text-align:center;font-size:23px;margin-top:4px">마을에 오신 걸 환영해요</div>
      <p class="small center" style="margin:7px 0 0">이름과 생년월일을 알려 주시면<br>나이대에 맞는 3D 클레이 캐릭터가 마을을 함께 걸어요.</p>
      <div class="welcome-form" style="margin-top:14px">${birthForm("ob", null)}</div>
      <button class="btn" id="btnWelcomeGo" style="margin-top:16px">마을로 들어가기</button>
      <button class="btn ghost sm" id="btnWelcomeLater" style="margin-top:8px">나중에 할게요</button>
      <p class="fine center">입력한 정보는 이 기기에만 저장되며, 오늘의 운세·사주·궁합의 기본값으로 쓰입니다.</p>
    `);
    bindBirthForm("ob");
    const go = $("#btnWelcomeGo");
    const later = $("#btnWelcomeLater");
    if (later) later.onclick = () => { closeSheet(); toast("언제든 설정에서 이름과 생년월일을 넣을 수 있어요"); };
    if (go) go.onclick = () => {
      const b = readBirthForm("ob");
      if (!b.name) { toast("이름을 적어 주세요"); return; }
      if (!b.y || !b.m || !b.d) { toast("생년월일을 골라 주세요"); return; }
      S.profile = {
        name: b.name, gender: b.gender,
        birth: { y: b.y, m: b.m, d: b.d, hour: 12, minute: 0, isLunar: b.isLunar, unknownTime: true }
      };
      save();
      closeSheet();
      if (window.DalbitWorld && window.DalbitWorld.ready) window.DalbitWorld.setProfile(S.profile);
      renderVillageHome();
      toast(`${b.name}님, 환영합니다! 마을에서 만나요`, 3200);
    };
  }

  function ageWord(b) {
    const now = new Date();
    let age = now.getFullYear() - b.y;
    if (now.getMonth() + 1 < b.m || (now.getMonth() + 1 === b.m && now.getDate() < b.d)) age--;
    const g = Math.max(10, Math.min(60, Math.floor(Math.max(age, 10) / 10) * 10));
    return g + "대";
  }

  function settingsSheet() {
    openSheet(`
      <div class="grabber"></div>
      <div class="eyebrow">설정</div>
      <div class="h-title" style="font-size:21px;margin-top:4px">내 이용 정보</div>
      <div class="card" style="margin-top:12px">
        <div class="list-row"><div>이름</div><div class="r">${S.profile ? esc(S.profile.name || "미등록") : "미등록"}</div></div>
        <div class="list-row"><div>생년월일</div><div class="r">${S.profile ? esc(fmtBirth(S.profile.birth)) : "미등록"}</div></div>
        <div class="list-row"><div>타로 뽑기</div><div class="r">${S.usage.tarotDraws || 0}회</div></div>
        <div class="list-row"><div>궁합</div><div class="r">${S.usage.gungapRuns || 0}회</div></div>
        <div class="list-row"><div>꿈풀이</div><div class="r">${S.usage.dreamCount || 0}회</div></div>
        <div class="list-row"><div>마당 놀이</div><div class="r">복주머니 ${S.mini.bag || 0} · 엽전 점 ${S.mini.coin || 0} · 소원풍등 ${S.mini.lanterns || 0} · 연못 동전 ${S.mini.pond || 0}</div></div>
      </div>
      <div class="card">
        <div class="list-row"><div>💌 친구 초대하기</div><div class="r link" id="lnkInvite">링크 보내기</div></div>
        <div class="list-row"><div>초대 링크</div><div class="r set-invite-url">sinseon17.github.io/dalbit-village</div></div>
      </div>
      <div class="card">
        <div class="list-row"><div>배경음</div><div class="r link" id="lnkSound">${BGM && BGM.isMuted() ? "꺼짐 · 켜기" : "켜짐 · 끄기"}</div></div>
        <div class="list-row"><div>개인정보처리방침</div><div class="r link" id="lnkPrivacy">보기</div></div>
        <div class="list-row"><div>버전</div><div class="r">${CFG.APP_VERSION || "2.0.0"}</div></div>
        <div class="list-row"><div>만든 곳</div><div class="r">달빛 스튜디오</div></div>
      </div>
      <button class="btn ghost sm" id="btnSetClose" style="margin-top:12px">닫기</button>
      <p class="fine">모든 풀이는 참고용 콘텐츠이며, 의료·투자·법률 판단의 근거가 될 수 없습니다.</p>
    `);
    $("#btnSetClose").onclick = closeSheet;
    $("#lnkPrivacy").onclick = () => { window.location.href = "privacy_policy.html"; };
    $("#lnkInvite").onclick = () => inviteShare();
    $("#lnkSound").onclick = () => {
      const m = BGM.toggleMute();
      syncSoundBtn();
      $("#lnkSound").textContent = m ? "꺼짐 · 켜기" : "켜짐 · 끄기";
      toast(m ? "배경음을 껐습니다 🔇" : "배경음을 켰습니다 🔊");
    };
  }

  /* ============================================================
     라우팅
     ============================================================ */
  /* 배경음은 마을에서만 — 방(오늘의 운세·사주·타로·궁합·작명·꿈풀이·명상 정자)에
     들어가면 새소리를 포함한 자동 배경음이 모두 멈추고, 방 안에서는
     사용자가 직접 누른 효과음·음성만 울린다. */
  function bgmFor(tab) {
    return tab === "village" ? "village" : null;
  }

  function syncSoundBtn() {
    const b = $("#btnSound");
    if (!b) return;
    const m = BGM.isMuted();
    b.textContent = m ? "🔇" : "🔊";
    b.classList.toggle("off", m);
    b.setAttribute("aria-label", m ? "배경음 켜기" : "배경음 끄기");
  }

  let walking = false;

  const App = {
    current: "village",
    /* 마을에서 부스를 고르면, 내 캐릭터가 3D 오솔길을 걸어 그 건물 앞까지 간 뒤 방이 열린다 */
    walkGo(tab) {
      const W = window.DalbitWorld;
      if (this.current !== "village" || walking || !W || !W.ready || !HOSTS_TAB.has(tab)) {
        this.go(tab);
        return;
      }
      const b = (W.BOOTHS || []).find(x => x.id === tab);
      if (!b) { this.go(tab); return; }
      if (W.overview) { W.toggleOverview(false); syncMapBtn(); }
      walking = true;
      showWalkHint(`${b.icon} ${b.name}${josaRo(b.name)} 걸어가는 중…`);
      W.walkTo(tab, () => {
        walking = false;
        hideWalkHint();
        this.go(tab);
      });
    },
    /* 방에서 마을로 — 캐릭터가 건물에서 나와 광장으로 걸어온다 */
    leaveRoom() {
      if (this.current === "village") return;
      this.go("village");
      const W = window.DalbitWorld;
      if (W && W.ready) W.leave();
    },
    go(tab) {
      STT.stop();                            // 방을 옮기면 듣던 마이크는 바로 멈춘다
      if (tab === "naming-check") { NM.tab = "check"; NM.result = null; tab = "naming"; }
      const leavingMed = $("#screen-meditation") && !$("#screen-meditation").classList.contains("hidden");
      if (leavingMed && tab !== "meditation") M.unmount($("#screen-meditation"));

      if (tab === "village") {
        $$(".room .screen").forEach(s => s.classList.add("hidden"));
        $$("#dock button").forEach(b => b.classList.toggle("on", false));
        App.current = "village";
        closeRoom();
        renderVillageHome();
        if (BGM) BGM.setMode("village");
        return;
      }

      setTab(tab);
      openRoom(tab);
      if (BGM) BGM.setMode(bgmFor(tab));
      if (tab === "today") renderToday();
      if (tab === "saju") renderSaju();
      if (tab === "tarot") renderTarot();
      if (tab === "gungap") { G.step = 1; renderGungap(); }
      if (tab === "naming") renderNaming();
      if (tab === "dream") { DR.result = null; renderDream(); }
      if (tab === "meditation") renderMeditation();
    },
    profileSheet,
    welcomeSheet,
    settingsSheet,
    wishSheet,
    visitorSheet,
    openSheet,
    closeSheet,
    toast,
    inviteShare,
    printResult
  };
  const HOSTS_TAB = new Set(["today", "saju", "tarot", "gungap", "naming", "dream", "meditation"]);
  window.DalbitApp = App;

  document.addEventListener("click", (e) => {
    const printEl = e.target.closest("[data-print]");
    if (printEl) { printResult(printEl.dataset.print); return; }
    const inviteEl = e.target.closest("[data-invite]");
    if (inviteEl) { inviteShare(); return; }
    const goEl = e.target.closest("[data-go]");
    if (goEl) {
      const t = goEl.dataset.go;
      if (t === "naming-check") { NM.tab = "check"; NM.result = null; App.go("naming"); return; }
      App.go(t);
      return;
    }
    const tabBtn = e.target.closest("#dock button");
    if (tabBtn) {
      const t = tabBtn.dataset.tab;
      if (t === "naming") NM.tab = "make";
      App.walkGo(t);
    }
  });

  /* ---------- 마을 보기(전체 지도 / 내 캐릭터) ---------- */
  function syncMapBtn() {
    const b = $("#btnMap");
    if (!b) return;
    const on = !!(window.DalbitWorld && window.DalbitWorld.overview);
    b.classList.toggle("on", on);
    b.innerHTML = on ? "<span>🧍</span>내 캐릭터" : "<span>🗺️</span>전체 지도";
    b.setAttribute("aria-label", on ? "내 캐릭터 따라가기" : "마을 전체 지도 보기");
    b.setAttribute("aria-pressed", on ? "true" : "false");
  }

  /* 마을 화면 오른쪽 위에 붙는 전체 지도 토글 버튼 */
  function mountMapBtn() {
    if ($("#btnMap")) return;
    const host = $(".hud-right") || $("#world");
    if (!host) return;
    const b = document.createElement("button");
    b.id = "btnMap";
    b.type = "button";
    b.className = "map-btn";
    b.onclick = () => {
      const W = window.DalbitWorld;
      if (!W || !W.ready) { toast("3D 마을을 불러오는 중이에요"); return; }
      if (App.current !== "village") return;
      const on = W.toggleOverview();
      syncMapBtn();
      toast(on ? "마을 전체를 한눈에 보고 있어요 · 부스를 눌러 보세요" : "내 캐릭터를 따라갑니다");
    };
    if (host.classList && host.classList.contains("hud-right")) host.insertBefore(b, host.firstChild);
    else host.appendChild(b);
    syncMapBtn();
  }

  /* ---------- 마당 놀이 4종 ---------- */
  function bindYard() {
    const f = () => C.todayFortune(S.profile, new Date());
    $$(".yard-btn").forEach(btn => {
      btn.onclick = () => {
        const act = btn.dataset.play;
        btn.animate([{ transform: "scale(1)" }, { transform: "scale(.9)" }, { transform: "scale(1)" }], { duration: 260, easing: "ease-out" });
        if (act === "bag") {
          S.mini.bag = (S.mini.bag || 0) + 1; save();
          if (window.DalbitSound) window.DalbitSound.tone(660, 0.5, 0.1, "triangle");
          V.playBag(f());
        }
        if (act === "coin") {
          S.mini.coin = (S.mini.coin || 0) + 1; save();
          if (window.DalbitSound) window.DalbitSound.tone(520, 0.25, 0.1, "square");
          V.playCoin();
        }
        if (act === "wish") {
          openWishSpot();
        }
        if (act === "pond") {
          openPondSpot();
        }
      };
    });
  }

  const settingsBtn = $("#btnSettings");
  if (settingsBtn) settingsBtn.onclick = settingsSheet;

  const soundBtn = $("#btnSound");
  if (soundBtn) soundBtn.onclick = () => {
    const m = BGM.toggleMute();
    syncSoundBtn();
    toast(m ? "배경음을 껐습니다 🔇" : "배경음을 켰습니다 🔊");
  };
  syncSoundBtn();

  const backBtn = $("#hudBack");
  if (backBtn) backBtn.onclick = () => App.leaveRoom();

  const countBtn = $("#hudCount");
  if (countBtn) countBtn.onclick = channelSheet;

  const mapBtn = $("#btnMap");
  if (mapBtn) mapBtn.onclick = () => {
    const W = window.DalbitWorld;
    if (!W || !W.ready) { toast("3D 마을을 불러오는 중이에요"); return; }
    const on = W.toggleOverview();
    syncMapBtn();
    toast(on ? "마을 전체를 한눈에 보고 있어요 · 부스를 눌러 보세요" : "내 캐릭터를 따라갑니다");
  };
  mountMapBtn();

  $("#overlay").addEventListener("click", (e) => { if (e.target.id === "overlay") closeSheet(); });

  /* ---------- 3D 마을 시작 ---------- */
  function bootWorld() {
    const W = window.DalbitWorld;
    if (!W) {
      toast("3D 마을을 불러오지 못했어요 · 아래 메뉴로 이용해 주세요", 3200);
      return;
    }
    W.mount($("#world"), {
      onEnter: (id) => App.walkGo(id),
      onWish: () => openWishSpot(),
      onPond: () => openPondSpot(),
      onFail: () => toast("이 기기에서는 3D 마을을 켤 수 없어요 · 아래 메뉴로 이용해 주세요", 3600)
    });
    if (W.ready) {
      renderVillageHome();
      syncMapBtn();
    }
    document.addEventListener("visibilitychange", () => {
      if (!W.ready) return;
      if (document.hidden) W.pause(); else W.resume();
    });
  }

  $$(".room .screen").forEach(s => s.classList.add("hidden"));
  closeRoom();
  syncSoundBtn();
  if (BGM) BGM.setMode("village");
  bindYard();
  renderVillageHome();
  bootWorld();
  Chan.init();
  mountVisitBadge();

  /* ---------- 예전 직행 링크 대응 ----------
     https://sinseon17.github.io/dalbit-village/#apply   (또는 ?tab=apply·?page=apply)
     같은 예전 주소로 들어와도 신청·결제 화면은 없어졌으므로,
     주소를 지우고 3D 마을(전부 무료) 화면을 그대로 보여 준다. */
  function wantedTab() {
    const h = String(location.hash || "").replace(/^#\/?/, "").split("?")[0].toLowerCase();
    let q = "";
    try { q = String(new URLSearchParams(location.search || "").get("tab") || new URLSearchParams(location.search || "").get("page") || "").toLowerCase(); } catch (e) { q = ""; }
    const t = h || q;
    return (t === "apply" || t === "saju-apply" || t === "sajuapply") ? "apply" : "";
  }
  let saidAllFree = false;
  function openFromUrl() {
    if (wantedTab() !== "apply") return;
    try { history.replaceState(null, "", location.pathname); } catch (e) { location.hash = ""; }
    if (App.current !== "village") App.go("village");
    if (!saidAllFree) { saidAllFree = true; toast("달빛 운세 마을은 전부 무료예요 · 아래 메뉴에서 바로 보세요", 3400); }
  }
  window.addEventListener("hashchange", openFromUrl);
  openFromUrl();
})();
