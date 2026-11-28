/* ============================================================
   달빛 운세 · lucky-tree.js  —  🌳 행운의 나무
   ─ 마을 마당 한쪽에 행운의 나무를 심고, 물을 줄 때마다 물방울이
     한 칸씩 차올라 5칸을 채우면 한 단계씩 쑥 자란다.
   ─ 1일차 작은 묘목(약 50cm) → 2일차 약 1m → 3일차 사람 키(약 1.6m)
     → 4일차 기둥이 굵어지고 잎이 풍성 → 5일차 푸른 잎 가득한
     나무에 황금 동전 열매가 주렁주렁 열린 완전체.
   ─ 완전체에서 ‘황금 동전 수확’을 하면 새 나무를 심어 다시 1단계부터.
   ─ 다른 작업(app.js·world2d.js·index.html)과 부딪히지 않도록
     이 파일 하나 + lucky-tree.css 로만 동작하고, 지도 오브젝트와
     마당 놀이 버튼은 실행 중에 스스로 붙인다.
   ============================================================ */
(function (global) {
  "use strict";

  const KEY = "dalbit.luckytree.v2";
  const KEY_OLD = "dalbit.luckytree.v1";
  const IMG = "assets/img/tree/";
  const DROPS = 5;                 /* 물방울 5칸 = 한 단계 */

  /* 지도 위 나무가 서는 자리 (village-bg-clay.jpg 좌표)
     — 사용자가 지정한 ‘오른쪽 편 핑크색 나무’ 자리(나무 밑동 1300,690)에 맞춰 심는다. */
  const SPOT = { x: 1300, y: 676 };
  /* 지도 위 나무 크기 — 5단계 모두 같은 화단 크기로 서고 나무만 자란다 */
  const SPOT_W = 142;

  /* 단계 이미지는 모두 같은 화단 폭으로 잘 맞춰 두어, 같은 자리에 세우면
     화단은 그대로이고 나무의 키·기둥 굵기만 자라는 것으로 보인다. */
  const STAGES = [
    { n: 1, name: "작은 묘목 (약 50cm)",              img: "stage1.webp",
      line: "무릎 높이의 작은 묘목이 뿌리를 내렸어요" },
    { n: 2, name: "쑥쑥 자라는 나무 (약 1m)",         img: "stage2.webp",
      line: "어제보다 50cm 더 자라 허리 높이가 됐어요" },
    { n: 3, name: "사람 키만큼 자란 나무 (약 1.6m)",   img: "stage3.webp",
      line: "사람 키만큼 훌쩍 자랐어요 · 기둥은 아직 가늘어요" },
    { n: 4, name: "기둥이 굵어지고 잎이 풍성한 나무",  img: "stage4.webp",
      line: "기둥이 굵고 튼튼해지고 잎이 풍성해졌어요" },
    { n: 5, name: "황금 동전 열매 만개 행운나무",      img: "stage5.webp",
      line: "황금 동전 열매가 주렁주렁 열렸어요" }
  ];

  /* 나무에 거는 행운·소원 글귀 (5단계) */
  const WISHES = [
    "하는 일마다 황금빛 결실이 맺히길",
    "뜻밖의 귀인과 기쁜 소식이 찾아옵니다",
    "오늘도 넉넉하고 평안한 하루",
    "마음에 담은 소원이 반드시 이루어지길",
    "걸음마다 복과 웃음이 따라오길",
    "고생한 만큼 크게 웃는 날이 오기를"
  ];

  const $ = (s, r) => (r || document).querySelector(s);

  /* ---------------- 저장 ---------------- */
  const ST = { stage: 1, drops: 0, harvest: 0, total: 0, since: "", done: 0 };

  function todayStr(d) {
    const t = d || new Date();
    const p = (n) => String(n).padStart(2, "0");
    return t.getFullYear() + "-" + p(t.getMonth() + 1) + "-" + p(t.getDate());
  }

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function loadState() {
    try {
      const o = JSON.parse(localStorage.getItem(KEY) || "null");
      if (o && typeof o === "object") {
        ST.stage = clamp(o.stage | 0 || 1, 1, 5);
        ST.drops = clamp(o.drops | 0, 0, DROPS);
        ST.harvest = Math.max(0, o.harvest | 0);
        ST.total = Math.max(0, o.total | 0);
        ST.since = typeof o.since === "string" ? o.since : "";
        ST.done = Math.max(0, o.done | 0);
      } else {
        /* 예전 저장값(하루 1단계)이 있으면 단계만 이어받는다 */
        const old = JSON.parse(localStorage.getItem(KEY_OLD) || "null");
        if (old && typeof old === "object") {
          ST.stage = clamp((old.days | 0) || 1, 1, 5);
          ST.drops = ST.stage >= 5 ? DROPS : 0;
          ST.harvest = Math.max(0, old.harvest | 0);
        }
      }
    } catch (e) { /* 저장소를 못 쓰면 새 나무로 시작 */ }
    if (!ST.since) { ST.since = todayStr(); }
  }

  function saveState() {
    try { localStorage.setItem(KEY, JSON.stringify(ST)); } catch (e) { }
  }

  /* ---------------- 상태 계산 ---------------- */
  let preview = 0;          // 0 = 내 나무, 1~5 = 성장 미리보기
  let growing = false;      // 단계가 넘어가는 연출 중
  let overlay = null;
  let spotEl = null;

  const fullNow = () => ST.stage >= 5 && ST.drops >= DROPS;
  const thirst = () => !fullNow() && ST.drops < DROPS;

  function shownStage() {
    if (preview) return preview;
    return clamp(ST.stage, 1, 5);
  }

  /* 날짜에 따라 오늘의 행운 글귀 3장을 고른다 (같은 날엔 같은 글귀) */
  function todayWishes() {
    const seed = Number(todayStr().replace(/-/g, "")) + ST.total * 7;
    const out = [];
    for (let i = 0; i < 3; i++) out.push(WISHES[(seed + i * 2) % WISHES.length]);
    return out;
  }

  /* ---------------- 사운드 ---------------- */
  function tone(f, dur, vol, type) {
    try { if (global.DalbitSound && global.DalbitSound.tone) global.DalbitSound.tone(f, dur, vol, type); } catch (e) { }
  }

  /* ---------------- 작은 알림 ---------------- */
  function note(msg, ms) {
    const el = $("#ltNote");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("on");
    clearTimeout(note._t);
    note._t = setTimeout(() => el.classList.remove("on"), ms || 2100);
  }

  /* ---------------- 모달 만들기 ---------------- */
  function ensureOverlay() {
    if (overlay) return overlay;
    overlay = document.createElement("div");
    overlay.className = "lt-overlay";
    overlay.id = "ltOverlay";
    overlay.innerHTML =
      '<div class="lt-sheet" role="dialog" aria-modal="true" aria-label="행운의 나무">' +
        '<div class="lt-grab"><span></span></div>' +
        '<div class="lt-body" id="ltBody"></div>' +
        '<div class="lt-note" id="ltNote" role="status"></div>' +
      '</div>';
    (document.getElementById("device") || document.body).appendChild(overlay);

    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) { close(); return; }
      const btn = e.target.closest("[data-lt]");
      if (!btn || btn.classList.contains("is-off")) return;
      const act = btn.dataset.lt;
      if (act === "close") close();
      else if (act === "water") water();
      else if (act === "harvest") harvest();
      else if (act === "preview") { preview = Number(btn.dataset.stage) || 0; render(); tone(660, 0.25, 0.05, "sine"); }
      else if (act === "live") { preview = 0; render(); }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && overlay && overlay.classList.contains("on")) close();
    });
    return overlay;
  }

  /* 단계 이미지는 한 번 받아 두고 계속 재사용한다 (다시 그릴 때 깜빡임 없이) */
  let treeImg = null;
  let treeSrc = "";
  function treeImgFor(src, alt) {
    if (!treeImg) {
      treeImg = document.createElement("img");
      treeImg.className = "lt-tree";
      treeImg.draggable = false;
    }
    if (treeSrc !== src) { treeSrc = src; treeImg.src = src; }
    treeImg.alt = alt || "행운의 나무";
    return treeImg;
  }

  function preloadStages() {
    STAGES.forEach((s) => {
      const im = new Image();
      im.src = IMG + s.img;
    });
  }

  /* 캔버스(610×1095) 높이 대비 나무 꽉대기 위치 — 물줄기 목표점 */
  const TREE_TOP = [0.556, 0.406, 0.179, 0.167, 0.018];
  const CANVAS = { w: 610, h: 1095 };

  /* 물줄기: 물뿌리개 주둥이에서 나무 꽹대기로 휘어지는 물줄기 +
     줄기를 타고 내려오는 물방울 + 맞는 자리의 물보라 */
  function aimStream(body) {
    const scene = body.querySelector(".lt-scene");
    const svg = body.querySelector(".lt-stream");
    if (!scene || !svg) return;
    const W = scene.clientWidth, H = scene.clientHeight;
    if (!W || !H) return;
    const scale = Math.min(0.92 * W / CANVAS.w, 0.94 * H / CANVAS.h);
    const ih = CANVAS.h * scale;
    const top = H * 0.96 - ih;
    const tf = TREE_TOP[shownStage() - 1];
    const tx = W * 0.5;
    const ty = Math.min(Math.max(H * 0.42, top + ih * (tf + 0.09)), H * 0.9);
    const sx = W - (W * 0.02 + 42);
    const sy = H * 0.02 + 30;
    const dy = ty - sy;
    const d = "M" + sx.toFixed(1) + " " + sy.toFixed(1) +
      " C " + (sx - 22).toFixed(1) + " " + (sy + dy * 0.42).toFixed(1) +
      ", " + (tx + 62).toFixed(1) + " " + (ty - dy * 0.28).toFixed(1) +
      ", " + tx.toFixed(1) + " " + ty.toFixed(1);
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    let drips = "";
    [0, 0.11, 0.22, 0.33, 0.44].forEach((b, i) => {
      drips += '<circle class="drip" r="' + (2.2 + (i % 3) * 0.5) + '">' +
        '<animateMotion dur=".55s" begin="' + b + 's" repeatCount="indefinite" rotate="auto">' +
        '<mpath href="#ltStreamA"/></animateMotion></circle>';
    });
    let splash = "";
    [[-8, 4], [0, 6], [8, 4]].forEach(([ox, oy], i) => {
      splash += '<circle cx="' + (tx + ox) + '" cy="' + (ty + oy) + '" r="2" fill="#bfeaff">' +
        '<animate attributeName="r" values="1.4;5.2" dur=".5s" begin="' + (i * 0.08) + 's" repeatCount="indefinite"/>' +
        '<animate attributeName="opacity" values=".9;0" dur=".5s" begin="' + (i * 0.08) + 's" repeatCount="indefinite"/>' +
        '</circle>';
    });
    svg.innerHTML =
      '<path id="ltStreamA" class="s1" d="' + d + '"/>' +
      '<path id="ltStreamB" class="s2" d="' + d + '"/>' +
      drips + splash;
  }

  /* ---------------- 그리기 ---------------- */
  function render(opt) {
    opt = opt || {};
    const pvOn = !!preview;
    const stage = shownStage();
    const drops = pvOn ? DROPS : clamp(ST.drops, 0, DROPS);
    const st = STAGES[stage - 1];
    const full = pvOn ? stage >= 5 : fullNow();

    const stamps = [1, 2, 3, 4, 5].map((i) => {
      const on = i <= stage;
      const pop = opt.pop === i ? " pop" : "";
      return '<div class="lt-stamp' + (on ? " on" : "") + pop + '">' +
        '<b>' + i + '</b><span>일차</span></div>';
    }).join("");

    /* 물방울 게이지 (한 단계 = 5칸) */
    const dropsHtml = [0, 1, 2, 3, 4].map((i) =>
      '<i class="lt-dg' + (i < drops ? " on" : "") + (opt.popDrop === i ? " pop" : "") + '"></i>'
    ).join("");

    const wishes = full
      ? '<div class="lt-wishbox">' +
          '<div class="lt-wish-head">🍀 오늘 걸린 행운 글귀</div>' +
          '<div class="lt-wish-list">' +
          todayWishes().map((w) => '<div class="lt-wish"><i>🎐</i><span>' + w + '</span></div>').join("") +
          '</div></div>'
      : '';

    let primary = "";
    if (pvOn) {
      primary = '<button type="button" class="lt-btn ghost" data-lt="live">지금 내 나무 보기</button>';
    } else if (full) {
      primary = '<button type="button" class="lt-btn harvest" data-lt="harvest">🪙 황금 동전 수확하고 새 나무 심기</button>';
    } else {
      primary = '<button type="button" class="lt-btn water" data-lt="water">' +
        '<span>💧 물 주기</span><b>' + drops + '/5</b></button>';
    }

    const stepLabel = pvOn
      ? '<em>미리보기</em> ' + stage + "단계 · " + st.name
      : stage + "단계 · " + st.name;

    const line = pvOn
      ? stage + "일째가 되면 이렇게 자라요"
      : full
        ? st.line
        : drops > 0
          ? "물방울 " + drops + "/5 · " + (DROPS - drops) + "번 더 주면 한 단계 자라요"
          : st.line;

    const hint = full
      ? "수확하면 새 나무가 심어지고, 다시 1단계부터 키울 수 있어요"
      : "물 주기 버튼을 누를 때마다 물방울이 한 칸씩 차올라요 · 5칸을 채우면 다음 단계로 쑥!";

    const harvestCount = ST.harvest > 0
      ? '<b>🏆 수확한 황금나무 ' + ST.harvest + "그루</b>"
      : '<b class="dim">🏆 수확한 황금나무 0그루</b>';

    const chips = [1, 2, 3, 4, 5].map((i) =>
      '<button type="button" class="lt-chip' + (preview === i ? " on" : "") + '" data-lt="preview" data-stage="' + i + '" aria-label="' + i + '단계 미리보기">' + i + '</button>'
    ).join("");

    const html =
      '<div class="lt-head">' +
        '<div class="lt-title"><span>🌳</span>행운의 나무</div>' +
        '<button type="button" class="lt-close" data-lt="close" aria-label="닫기">✕</button>' +
      '</div>' +

      '<div class="lt-stamps' + (pvOn ? " pv" : "") + '" aria-label="성장 도장">' + stamps + '</div>' +

      '<div class="lt-scene' + (full ? " full" : "") + (opt.grow ? " grow" : "") + '">' +
        '<span class="lt-sun"></span>' +
        '<span class="lt-ground"></span>' +
        '<span class="lt-halo"></span>' +
        '<span class="lt-imgslot"></span>' +
        '<svg class="lt-stream" preserveAspectRatio="none" aria-hidden="true"></svg>' +
        '<span class="lt-spark s1"></span><span class="lt-spark s2"></span><span class="lt-spark s3"></span>' +
        '<svg class="lt-can" viewBox="0 0 64 64" aria-hidden="true">' +
          '<path d="M18 27c-4.6 1.4-7 5.2-6.2 9.8" fill="none" stroke="#4e8f74" stroke-width="3.4" stroke-linecap="round"/>' +
          '<rect x="14" y="25" width="27" height="26" rx="8" fill="#8fd2b3" stroke="#4e8f74" stroke-width="3"/>' +
          '<path d="M40 30l13-7 3.4 5.6-13 7.2z" fill="#8fd2b3" stroke="#4e8f74" stroke-width="3" stroke-linejoin="round"/>' +
          '<path d="M18 20c2.6-4.6 7.4-6 11.4-3.6" fill="none" stroke="#4e8f74" stroke-width="3.4" stroke-linecap="round"/>' +
          '<circle cx="24" cy="36" r="2.2" fill="#fff" opacity=".75"/>' +
        '</svg>' +
        (pvOn ? '<span class="lt-pv">미리보기</span>' : "") +
      '</div>' +

      '<div class="lt-meta">' +
        '<div class="lt-meta-row"><span class="lt-step">' + stepLabel + '</span>' +
          '<span class="lt-count">' + drops + '<em>/5 물방울</em></span></div>' +
        '<div class="lt-droprow">' +
          '<div class="lt-dgauge" aria-label="물방울 게이지">' + dropsHtml + '</div>' +
          '<div class="lt-gauge"><i style="width:' + Math.round(((pvOn ? stage - 1 : ST.stage - 1) + drops / DROPS) / 5 * 100) + '%"></i></div>' +
        '</div>' +
        '<div class="lt-line">' + line + '</div>' +
      '</div>' +

      '<div class="lt-actions">' + primary + '</div>' +
      wishes +
      '<div class="lt-foot">' +
        '<div class="lt-foot-top"><span class="lt-foot-lab">✨ 성장 미리보기</span>' +
          '<div class="lt-chips">' + chips + '</div>' + harvestCount + '</div>' +
        '<div class="lt-hint">' + hint + '</div>' +
      '</div>';

    const body = $("#ltBody", overlay);
    body.innerHTML = html;
    const slot = body.querySelector(".lt-imgslot");
    if (slot) slot.appendChild(treeImgFor(IMG + st.img, st.name));
    aimStream(body);
    if (opt.pop) {
      const el = body.querySelectorAll(".lt-stamp")[opt.pop - 1];
      if (el) setTimeout(() => el.classList.remove("pop"), 700);
    }
  }

  /* ---------------- 물 주기 (여러 번) ---------------- */
  function pourAll() {
    if (!overlay) return;
    const scene = $(".lt-scene", overlay);
    if (!scene) return;
    scene.classList.remove("pouring");
    void scene.offsetWidth;                 /* 연출을 매번 처음부터 다시 */
    scene.classList.add("pouring");
    clearTimeout(pourAll._t);
    pourAll._t = setTimeout(() => scene.classList.remove("pouring"), 760);
  }

  function syncGauge() {
    if (!overlay) return;
    const body = $("#ltBody", overlay);
    if (!body) return;
    const dgs = body.querySelectorAll(".lt-dg");
    dgs.forEach((el, i) => {
      const on = i < ST.drops;
      if (el.classList.contains("on") !== on) {
        el.classList.toggle("on", on);
        if (on) { el.classList.add("pop"); setTimeout(() => el.classList.remove("pop"), 480); }
      }
    });
    const bar = body.querySelector(".lt-gauge i");
    if (bar) bar.style.width = (((ST.stage - 1) + ST.drops / DROPS) / 5 * 100) + "%";
    const cnt = body.querySelector(".lt-count");
    if (cnt) cnt.innerHTML = ST.drops + "<em>/5 물방울</em>";
    const line = body.querySelector(".lt-line");
    if (line && !fullNow()) {
      line.textContent = "물방울 " + ST.drops + "/5 · " + (DROPS - ST.drops) + "번 더 주면 한 단계 자라요";
    }
    const b = body.querySelector(".lt-btn.water b");
    if (b) b.textContent = ST.drops + "/5";
  }

  function water() {
    if (growing) return;
    if (preview) { note("미리보기 중이에요 · ‘지금 내 나무 보기’를 눌러 주세요"); return; }
    if (fullNow()) { note("이미 완전히 자랐어요 · 황금 동전을 수확해 주세요 🪙"); return; }
    if (ST.drops >= DROPS) return;

    ST.drops += 1;
    ST.total += 1;
    saveState();

    pourAll();
    tone(440 + ST.drops * 70, 0.28, 0.05, "sine");
    setTimeout(() => tone(560 + ST.drops * 80, 0.22, 0.03, "triangle"), 110);
    syncGauge();
    syncSpot();

    if (ST.drops >= DROPS) finishStage();
  }

  function finishStage() {
    growing = true;
    const body = overlay && $("#ltBody", overlay);
    const btn = body && body.querySelector(".lt-btn.water");
    if (btn) btn.classList.add("busy");

    if (ST.stage >= 5) {
      /* 5단계 · 황금 동전 만개 */
      setTimeout(() => {
        growing = false;
        render({ grow: true });
        celebrate("🌟 황금 동전 열매가 주렁주렁! 행운나무가 완성됐어요", [660, 830, 990, 1320]);
        syncSpot();
        ST.done = (ST.done || 0) + 1;
        saveState();
      }, 520);
      return;
    }

    setTimeout(() => {
      ST.stage = clamp(ST.stage + 1, 1, 5);
      ST.drops = 0;
      saveState();
      growing = false;
      preview = 0;
      render({ pop: ST.stage, grow: true });
      note("🌱 " + ST.stage + "단계 · " + STAGES[ST.stage - 1].name + " 로 쑥 자랐어요");
      tone(760, 0.5, 0.05, "triangle");
      setTimeout(() => tone(1020, 0.4, 0.04, "triangle"), 140);
      syncSpot();
    }, 560);
  }

  function celebrate(msg, notes) {
    const scene = overlay && $(".lt-scene", overlay);
    if (scene) {
      for (let i = 0; i < 16; i++) {
        const s = document.createElement("i");
        s.className = "lt-burst";
        s.style.left = (16 + Math.random() * 66) + "%";
        s.style.top = (22 + Math.random() * 48) + "%";
        s.style.animationDelay = (Math.random() * 0.45).toFixed(2) + "s";
        s.style.setProperty("--dx", (Math.random() * 90 - 45).toFixed(0) + "px");
        s.style.setProperty("--dy", (-30 - Math.random() * 60).toFixed(0) + "px");
        scene.appendChild(s);
      }
    }
    note(msg || "🌟 5일 만에 황금 동전 나무가 완성됐어요!", 2600);
    (notes || [660, 830, 990, 1320]).forEach((f, i) => setTimeout(() => tone(f, 0.7, 0.05, "sine"), i * 140));
    syncSpot();
  }

  /* ---------------- 수확 · 새 나무 ---------------- */
  function harvest() {
    if (preview) { note("미리보기에서는 수확할 수 없어요 · 완전체가 되면 수확해요"); return; }
    if (!fullNow()) {
      note((DROPS - ST.drops) + "번 더 물을 주면 황금 동전을 수확할 수 있어요");
      return;
    }
    ST.harvest += 1;
    ST.stage = 1;
    ST.drops = 0;
    ST.total = 0;
    ST.since = todayStr();
    saveState();
    preview = 0;
    render({ grow: true });
    note("🏆 황금나무 " + ST.harvest + "그루째 수확! 새 나무를 심었어요", 2600);
    [0, 160, 320].forEach((d, i) => setTimeout(() => tone([740, 980, 1240][i], 0.6, 0.05, "triangle"), d));
    syncSpot();
    const scene = overlay && $(".lt-scene", overlay);
    if (scene) {
      for (let i = 0; i < 10; i++) {
        const s = document.createElement("i");
        s.className = "lt-burst gold";
        s.style.left = (24 + Math.random() * 52) + "%";
        s.style.top = (40 + Math.random() * 30) + "%";
        s.style.animationDelay = (Math.random() * 0.35).toFixed(2) + "s";
        s.style.setProperty("--dx", (Math.random() * 70 - 35).toFixed(0) + "px");
        s.style.setProperty("--dy", (-20 - Math.random() * 50).toFixed(0) + "px");
        scene.appendChild(s);
      }
    }
  }

  /* ---------------- 열기 / 닫기 ---------------- */
  function open() {
    ensureOverlay();
    preview = 0;
    render();
    overlay.classList.add("on");
    const sheet = $(".lt-sheet", overlay);
    if (sheet) {
      sheet.scrollTop = 0;
      sheet.setAttribute("tabindex", "-1");
      setTimeout(() => sheet.focus({ preventScroll: true }), 30);
    }
  }

  function close() {
    if (overlay) overlay.classList.remove("on");
  }

  /* ---------------- 지도 위 나무 ---------------- */
  function spotMarkup(stage, drops) {
    const st = STAGES[clamp(stage, 1, 5) - 1];
    const bloom = stage >= 5 && drops >= DROPS;
    return '<img class="ts-tree" src="' + IMG + st.img + '" alt="행운의 나무 ' + st.name + '" draggable="false" style="width:' + SPOT_W + 'px">' +
      '<span class="ts-shadow"></span>' +
      (!bloom ? '<span class="ts-drop">💧</span>' : "") +
      (bloom ? '<span class="ts-glow"></span>' : "") +
      '<span class="ts-sign"><i>🌳</i>행운의 나무</span>';
  }

  function syncSpot() {
    const layer = document.getElementById("booths");
    if (!layer) return;
    let el = layer.querySelector(".tree-spot");
    if (!el) {
      el = document.createElement("button");
      el.type = "button";
      el.className = "tree-spot";
      el.setAttribute("aria-label", "행운의 나무 — 물 주고 키우기");
      el.style.left = SPOT.x + "px";
      el.style.top = SPOT.y + "px";
      el.style.zIndex = String(Math.round(SPOT.y) + 40);
      el.addEventListener("click", (e) => { e.stopPropagation(); open(); });
      layer.appendChild(el);
      spotEl = el;
    }
    el.innerHTML = spotMarkup(ST.stage, ST.drops);
    el.classList.toggle("full", fullNow());
  }

  function watchWorld() {
    const layer = document.getElementById("booths");
    if (!layer) return;
    /* world2d 가 부스를 다시 그려 내 나무를 지워도 스스로 되살린다 */
    try {
      const mo = new MutationObserver(() => {
        if (!document.querySelector("#booths .tree-spot")) syncSpot();
      });
      mo.observe(layer, { childList: true });
    } catch (e) { }
    /* 상단/하단 HUD 가 다시 그려져도 마당 놀이 버튼을 다시 붙인다 */
    const hud = document.querySelector(".hud-bottom");
    if (hud) {
      try {
        const mo2 = new MutationObserver(() => {
          if (!document.querySelector('[data-play="tree"]')) ensureYardButton();
        });
        mo2.observe(hud, { childList: true });
      } catch (e) { }
    }
  }

  /* 마당 놀이 줄에 ‘행운의 나무’ 버튼을 덧붙인다 */
  function ensureYardButton() {
    const row = document.querySelector(".hud-bottom .yard-row");
    if (!row) return;
    if (row.querySelector('[data-play="tree"]')) return;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "yard-btn yard-tree-btn";
    b.dataset.play = "tree";
    b.setAttribute("aria-label", "행운의 나무 열기");
    b.innerHTML = '<span>🌳</span><b>행운나무</b>';
    row.appendChild(b);
  }

  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest('[data-play="tree"]');
    if (!t) return;
    e.preventDefault();
    e.stopPropagation();
    open();
  }, true);

  function boot() {
    loadState();
    preloadStages();
    ensureYardButton();
    syncSpot();
    watchWorld();
    /* 3D 마을이 늦게 뜨면 잠시 뒤 다시 붙인다 */
    let n = 0;
    const t = setInterval(() => {
      n += 1;
      ensureYardButton();
      syncSpot();
      if (n > 24 || (document.querySelector("#booths .tree-spot") && document.querySelector('[data-play="tree"]'))) clearInterval(t);
    }, 500);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  global.LuckyTree = {
    open: open,
    close: close,
    water: water,
    state: () => ({
      stage: ST.stage, drops: ST.drops, harvest: ST.harvest,
      full: fullNow(), total: ST.total
    }),
    /* 검증용: 저장값을 직접 세팅 */
    seed: (stage, drops, harvest) => {
      ST.stage = clamp(stage | 0 || 1, 1, 5);
      ST.drops = clamp(drops | 0, 0, DROPS);
      ST.harvest = Math.max(0, harvest | 0);
      ST.since = todayStr();
      saveState();
      if (overlay) render();
      syncSpot();
    },
    reset: () => { ST.stage = 1; ST.drops = 0; ST.total = 0; saveState(); if (overlay) render(); syncSpot(); },
    syncSpot: syncSpot
  };
})(typeof window !== "undefined" ? window : globalThis);
