/* ============================================================
   달빛 운세 · saju-apply.js
   🎁 사주 리포트 신청(편당 1,000원) — 폼 + 접수(FormSubmit) + 접수 완료·카카오페이 결제
   ------------------------------------------------------------
   · static 웹이라 서버가 없다. formsubmit.co 의 ajax 주소로 POST 하고,
     막히면(미활성화·네트워크·CORS) 신청 요약을 복사하거나 mailto 로
     보낼 수 있게 떠안는다. 어느 쪽이든 신청 내용은 화면에 남긴다.
   ============================================================ */
(function () {
  "use strict";

  const CFG = window.DALBIT_CONFIG || {};
  const APPLY_EMAIL = "khj1005k@gmail.com";
  /* 복채 — 패키지 하나에 1,000원 (2026-11-30 사용자 지시) */
  const PRICE = 1000;
  /* 카카오페이 송금 링크 — config.js 의 공용 복채 링크(premium.js 와 같은 곳)를 그대로 쓴다 */
  const PAY_URL = String(CFG.KAKAOPAY_DONATION_URL || "").trim();
  function won(n) { return Number(n || 0).toLocaleString("ko-KR"); }
  /* FormSubmit 이 준 비밀 문자열 — 공개 페이지 소스에 메일 주소가 그대로 보이지 않게 한다.
     (FormSubmit 첫 활성화 메일에서 알려 준 값 · 받는 메일은 같은 곳) */
  const FS_KEY = "86f2bf459baebf13b6e0fa99f446d28a";
  const ENDPOINT = "https://formsubmit.co/ajax/" + FS_KEY;
  const POST_ENDPOINT = "https://formsubmit.co/" + FS_KEY;
  /* FormSubmit 이 접수를 마치면 돌아오는 페이지 — 숨김 프레임이 이 주소가 되면 접수 성공으로 본다 */
  const OK_BASE = (location.origin + location.pathname).replace(/[^/]*$/, "") + "apply-ok.html";
  const OK_URL = OK_BASE;
  const LS_LAST = "dalbit_apply_last_v1";

  /* 패키지 — 하나에 1,000원 */
  const PACKAGES = [
    { id: "sinnyeon", ic: "🐑", nm: "[신년운세] 2027 정미년 운세", sub: "한 해 흐름과 달마다의 기운" },
    { id: "jeongtong", ic: "📜", nm: "[정통사주] 평생 보는 100년 사주", sub: "타고난 8자와 큰 흐름" },
    { id: "jaemul", ic: "💰", nm: "[재물&직업운]", sub: "돈과 일, 어디로 갈까" },
    { id: "gunghap", ic: "💗", nm: "[궁합&재회운]", sub: "두 사람의 인연과 시기" },
    { id: "yeonae", ic: "💍", nm: "[연애&결혼운]", sub: "마음이 향하는 자리" }
  ];

  const CAL_LABEL = { solar: "양력", lunar: "음력", leap: "음력(윤달)" };
  const GENDER_LABEL = { female: "여성", male: "남성" };

  /* ---------------- 작은 도구 ---------------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function toast(msg, ms) {
    if (window.DalbitApp && window.DalbitApp.toast) return window.DalbitApp.toast(msg, ms);
    const t = $("#toast");
    if (t) { t.textContent = msg; t.classList.add("on"); setTimeout(() => t.classList.remove("on"), ms || 2600); }
  }
  function pad(n) { return String(n).padStart(2, "0"); }
  function nowStamp() {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  /* ---------------- 폼 상태 ---------------- */
  const St = {
    pkgs: [],
    gender: "female",
    cal: "solar",
    y: "", m: "", d: "",
    hour: "", minute: "",
    unknownTime: false,
    name: "",
    contact: "",
    email: "",
    question: "",
    agree: false
  };

  /* 프로필이 있으면 이름·성별·생년월일을 미리 채워 둔다 (다시 적는 수고를 덜게) */
  let prefilled = false;
  function prefillOnce() {
    if (prefilled) return;
    prefilled = true;
    let p = null;
    try {
      const raw = JSON.parse(localStorage.getItem("dalbit_fortune_v2") || "null");
      p = raw && raw.profile ? raw.profile : null;
    } catch (e) { p = null; }
    if (!p || !p.birth) return;
    const b = p.birth;
    if (p.name) St.name = p.name;
    if (p.gender === "male" || p.gender === "female") St.gender = p.gender;
    if (b.isLunar) St.cal = "lunar";
    St.y = b.y || ""; St.m = b.m || ""; St.d = b.d || "";
    if (b.hour != null && b.minute != null) { St.hour = +b.hour; St.minute = +b.minute; }
    if (b.unknownTime) St.unknownTime = true;
  }

  /* ---------------- 복채 합계 ---------------- */
  /* 고른 패키지 × 1,000원 — 하나도 안 골랐으면 기준 금액(1,000원)을 보여 준다 */
  function totalOf(a) { return (a && a.pkgs && a.pkgs.length ? a.pkgs.length : 0) * PRICE; }
  function submitLabel() {
    const n = St.pkgs.length * PRICE;
    return won(n > 0 ? n : PRICE) + "원 사주 신청하기";
  }
  /* 선택 개수 · 합계 금액 · 버튼 글씨를 한 번에 맞춘다 */
  function syncTotal(el) {
    const root = el || document;
    const cnt = St.pkgs.length;
    const c = $("#apSelCnt", root), a = $("#apSelAmt", root), b = $("#apSubmit", root);
    if (c) c.textContent = cnt;
    if (a) a.textContent = won(cnt * PRICE);
    if (b) b.textContent = submitLabel();
  }

  /* ---------------- 화면 1 · 신청 폼 ---------------- */
  function formHTML() {
    const now = new Date();
    const years = [];
    for (let y = now.getFullYear(); y >= 1930; y--) years.push(y);
    const months = Array.from({ length: 12 }, (_, i) => i + 1);
    const days = Array.from({ length: 31 }, (_, i) => i + 1);
    const opt = (v, cur, label) => `<option value="${v}"${String(cur) === String(v) && cur !== "" ? " selected" : ""}>${label}</option>`;

    return `
      <div class="ap-head">
        <div class="eyebrow">四柱 · 相談</div>
        <div class="h-title" style="margin-top:4px">사주 리포트 신청 · 편당 1,000원</div>
        <p class="h-sub">적어 주신 사연을 하나하나 읽고 정성껏 풀어 드립니다.<br>
          받으실 이메일로 <b>사주풀이 PDF</b>를 보내 드려요.</p>
        <div class="ap-price-line">
          <span class="ap-price-tag">가벼운 복채 1,000원</span>
          <span>패키지 하나에 1,000원 · 고른 만큼만 내세요</span>
        </div>
      </div>

      <!-- 패키지 선택 -->
      <div class="card" style="margin-top:13px">
        <label class="label" style="margin-bottom:2px">패키지 선택</label>
        <p class="tiny" style="margin:0 0 9px">고른 패키지마다 1,000원이에요 · 여러 개를 골라도 됩니다.</p>
        <div class="pkg-list" id="apPkgs">
          ${PACKAGES.map(p => `
            <button type="button" class="pkg${St.pkgs.indexOf(p.id) >= 0 ? " on" : ""}" data-pkg="${p.id}" aria-pressed="${St.pkgs.indexOf(p.id) >= 0 ? "true" : "false"}">
              <span class="pkg-ic">${p.ic}</span>
              <span class="pkg-body">
                <b class="pkg-nm">${esc(p.nm)}</b>
                <i class="pkg-sub">${esc(p.sub)}</i>
              </span>
              <span class="pkg-pr">1,000원</span>
              <span class="pkg-tick" aria-hidden="true">✓</span>
            </button>`).join("")}
        </div>
        <div class="ap-total" aria-live="polite">
          <span class="ap-total-k">선택 <b id="apSelCnt">${St.pkgs.length}</b>개</span>
          <span class="ap-total-v">총 <b id="apSelAmt">${won(St.pkgs.length * PRICE)}</b>원</span>
        </div>
      </div>

      <!-- 신청자 정보 -->
      <div class="card">
        <div class="eyebrow">신청자 정보</div>
        <div class="field" style="margin-top:10px">
          <label class="label" for="apName">이름</label>
          <input class="input" id="apName" maxlength="20" placeholder="예: 김하늘" value="${esc(St.name)}">
        </div>
        <div class="field">
          <label class="label" for="apContact">연락처 <span class="tiny" style="font-weight:400">(휴대폰 또는 카톡 ID)</span></label>
          <input class="input" id="apContact" maxlength="40" inputmode="tel" placeholder="예: 010-1234-5678 · 카톡 hyojeong60" value="${esc(St.contact)}">
        </div>
        <div class="field">
          <label class="label" for="apEmail">이메일 <span class="tiny" style="font-weight:400">(PDF 리포트 받으실 주소)</span></label>
          <input class="input" id="apEmail" maxlength="80" type="email" inputmode="email" autocomplete="email" placeholder="예: haneul@example.com" value="${esc(St.email)}">
        </div>
      </div>

      <!-- 사주 정보 -->
      <div class="card">
        <div class="eyebrow">사주 보실 정보</div>
        <div class="field" style="margin-top:10px">
          <label class="label">성별</label>
          <div class="seg" id="apGender">
            <button type="button" data-v="female" class="${St.gender === "female" ? "on" : ""}">여성</button>
            <button type="button" data-v="male" class="${St.gender === "male" ? "on" : ""}">남성</button>
          </div>
        </div>
        <div class="field">
          <label class="label">양력 / 음력</label>
          <div class="seg" id="apCal">
            <button type="button" data-v="solar" class="${St.cal === "solar" ? "on" : ""}">양력</button>
            <button type="button" data-v="lunar" class="${St.cal === "lunar" ? "on" : ""}">음력</button>
            <button type="button" data-v="leap" class="${St.cal === "leap" ? "on" : ""}">음력(윤달)</button>
          </div>
        </div>
        <div class="field">
          <label class="label">생년월일</label>
          <div class="row-3">
            <select class="select" id="apY" aria-label="태어난 해">
              <option value="">년</option>${years.map(y => opt(y, St.y, y + "년")).join("")}
            </select>
            <select class="select" id="apM" aria-label="태어난 달">
              <option value="">월</option>${months.map(m => opt(m, St.m, m + "월")).join("")}
            </select>
            <select class="select" id="apD" aria-label="태어난 날">
              <option value="">일</option>${days.map(d => opt(d, St.d, d + "일")).join("")}
            </select>
          </div>
        </div>
        <div class="field">
          <label class="label">태어난 시간</label>
          <div class="row-2">
            <select class="select" id="apH" aria-label="태어난 시"${St.unknownTime ? " disabled" : ""}>
              <option value="">시</option>${Array.from({ length: 24 }, (_, i) => opt(i, St.hour, pad(i) + "시")).join("")}
            </select>
            <select class="select" id="apMi" aria-label="태어난 분"${St.unknownTime ? " disabled" : ""}>
              <option value="">분</option>${[0, 10, 20, 30, 40, 50].map(m => opt(m, St.minute, pad(m) + "분")).join("")}
            </select>
          </div>
          <label class="ap-check" style="margin-top:11px">
            <input type="checkbox" id="apUnknown"${St.unknownTime ? " checked" : ""}>
            <span>태어난 시간을 모릅니다 <i class="tiny">(시주 빼고 봐 드려요)</i></span>
          </label>
        </div>
      </div>

      <!-- 궁금한 점 -->
      <div class="card">
        <label class="label" for="apQ" style="margin-bottom:7px">궁금한 점 <span class="tiny" style="font-weight:400">(선택 · 편하게 적어 주세요)</span></label>
        <textarea class="input ap-area" id="apQ" maxlength="500" rows="4" placeholder="예) 내년에 이직해도 괜찮을까요? / 요즘 마음이 정한 사람과의 인연이 궁금해요.">${esc(St.question)}</textarea>
        <div class="tiny ap-count" id="apQCount">${(St.question || "").length} / 500</div>
      </div>

      <!-- 동의 -->
      <div class="card ap-consent">
        <label class="ap-check">
          <input type="checkbox" id="apAgree"${St.agree ? " checked" : ""}>
          <span><b>개인정보 수집·이용에 동의합니다</b> <i class="tiny">(필수)</i></span>
        </label>
        <button type="button" class="ap-more" id="apAgreeMore" aria-expanded="false">자세히 보기 ⌄</button>
        <div class="ap-consent-body" id="apAgreeBody" hidden>
          <p>· 받는 사람 : 달빛 스튜디오(달빛 운세 마을)</p>
          <p>· 받는 항목 : 이름, 연락처, 이메일, 성별, 양·음력, 생년월일·태어난 시간, 궁금한 점</p>
          <p>· 쓰는 목적 : 사주 풀이와 사주풀이 PDF 발송, 신청 내용 확인·회신</p>
          <p>· 보관 기간 : 풀이 발송 후 3개월 뒤 파기 (그 전에 지워 달라고 하시면 바로 파기)</p>
          <p>· 동의를 거부하실 수 있지만, 그때는 신청을 받을 수 없어요.</p>
        </div>
      </div>

      <button class="btn" id="apSubmit" style="margin-top:16px">${submitLabel()}</button>
      <p class="tiny center" style="margin-top:9px">신청서를 보내면 <b>카카오페이 결제</b> 화면으로 이어져요 · 신청 내용은 달빛 스튜디오 메일로만 접수됩니다.</p>
      <p class="disclaimer">사주 풀이는 참고 콘텐츠입니다. 의료·투자·법률 판단의 근거가 될 수 없어요.</p>
    `;
  }

  function bindForm(el) {
    /* 패키지 — 여러 개 고를 수 있다 */
    $$(".pkg", el).forEach(b => {
      b.onclick = () => {
        const id = b.dataset.pkg;
        const i = St.pkgs.indexOf(id);
        if (i >= 0) St.pkgs.splice(i, 1); else St.pkgs.push(id);
        const on = St.pkgs.indexOf(id) >= 0;
        b.classList.toggle("on", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
        syncTotal(el);
        if (window.DalbitSound) window.DalbitSound.tone(660, .12, .06, "triangle");
      };
    });

    /* 성별 · 양/음력 */
    $$("#apGender button", el).forEach(b => b.onclick = () => {
      St.gender = b.dataset.v;
      $$("#apGender button", el).forEach(x => x.classList.toggle("on", x === b));
    });
    $$("#apCal button", el).forEach(b => b.onclick = () => {
      St.cal = b.dataset.v;
      $$("#apCal button", el).forEach(x => x.classList.toggle("on", x === b));
    });

    /* 입력칸 → 상태 */
    const bind = (sel, key) => {
      const n = $(sel, el);
      if (!n) return;
      n.addEventListener("input", () => {
        St[key] = n.value;
        if (key === "question") {
          const c = $("#apQCount", el);
          if (c) c.textContent = n.value.length + " / 500";
        }
      });
      n.addEventListener("change", () => { St[key] = n.value; });
    };
    bind("#apName", "name");
    bind("#apContact", "contact");
    bind("#apEmail", "email");
    bind("#apY", "y");
    bind("#apM", "m");
    bind("#apD", "d");
    bind("#apH", "hour");
    bind("#apMi", "minute");
    bind("#apQ", "question");

    /* 태어난 시간 모름 */
    const unk = $("#apUnknown", el);
    const h = $("#apH", el), mi = $("#apMi", el);
    if (unk) unk.onchange = () => {
      St.unknownTime = unk.checked;
      if (h) h.disabled = St.unknownTime;
      if (mi) mi.disabled = St.unknownTime;
      if (St.unknownTime) { St.hour = ""; St.minute = ""; if (h) h.value = ""; if (mi) mi.value = ""; }
    };

    /* 동의 펼치기 */
    const more = $("#apAgreeMore", el), body = $("#apAgreeBody", el);
    if (more && body) more.onclick = () => {
      body.hidden = !body.hidden;
      more.setAttribute("aria-expanded", body.hidden ? "false" : "true");
      more.textContent = body.hidden ? "자세히 보기 ⌄" : "접기 ⌃";
    };
    const agree = $("#apAgree", el);
    if (agree) agree.onchange = () => { St.agree = agree.checked; };

    const submit = $("#apSubmit", el);
    if (submit) submit.onclick = () => doSubmit(submit);
    syncTotal(el);
  }

  /* ---------------- 검증 ---------------- */
  function validate() {
    if (!St.pkgs.length) return "패키지를 하나 이상 골라 주세요";
    St.name = (St.name || "").trim();
    if (!St.name) return "이름을 적어 주세요";
    St.contact = (St.contact || "").trim();
    if (!St.contact) return "연락처(휴대폰 또는 카톡 ID)를 적어 주세요";
    const digits = St.contact.replace(/[^0-9]/g, "");
    const onlyPhoneish = /^[0-9\-\s+]+$/.test(St.contact);
    if (onlyPhoneish && (digits.length < 9 || digits.length > 12)) return "휴대폰 번호를 다시 확인해 주세요";
    if (!onlyPhoneish && St.contact.length < 3) return "연락처(휴대폰 또는 카톡 ID)를 다시 확인해 주세요";
    St.email = (St.email || "").trim();
    if (!St.email) return "이메일(PDF 받으실 주소)을 적어 주세요";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(St.email)) return "이메일 주소를 다시 확인해 주세요";
    if (!St.y || !St.m || !St.d) return "생년월일(년·월·일)을 모두 골라 주세요";
    const today = new Date();
    const by = +St.y, bm = +St.m, bd = +St.d;
    if (by > today.getFullYear() || (by === today.getFullYear() && (bm > today.getMonth() + 1 || (bm === today.getMonth() + 1 && bd > today.getDate())))) {
      return "생년월일이 오늘보다 뒤예요 · 다시 확인해 주세요";
    }
    if (!St.unknownTime && (St.hour === "" || St.minute === "")) return "태어난 시간을 고르거나 '시간을 모릅니다'에 체크해 주세요";
    if (!St.agree) return "개인정보 수집·이용에 동의해 주세요";
    return "";
  }

  /* ---------------- 신청 내용 만들기 ---------------- */
  function buildPayload() {
    const pkgNames = PACKAGES.filter(p => St.pkgs.indexOf(p.id) >= 0).map(p => p.nm);
    const birth = `${St.y}년 ${St.m}월 ${St.d}일 (${CAL_LABEL[St.cal]})`;
    const time = St.unknownTime ? "태어난 시간 모름" : `${pad(St.hour)}시 ${pad(St.minute)}분`;
    const no = "D" + (() => {
      const d = new Date();
      return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
    })();
    return {
      no,
      name: St.name,
      contact: St.contact,
      email: St.email,
      gender: GENDER_LABEL[St.gender],
      cal: CAL_LABEL[St.cal],
      birth,
      time,
      pkgs: pkgNames,
      amount: pkgNames.length * PRICE,
      question: (St.question || "").trim(),
      at: nowStamp()
    };
  }

  /* 메일 본문 / 복사용 요약 (같은 글로 두 곳에 쓴다) */
  function summaryText(a) {
    return [
      "[달빛 운세 · 사주 리포트 신청]",
      "신청번호 : " + a.no,
      "접수시각 : " + a.at,
      "",
      "패키지 : " + a.pkgs.join(" / "),
      "결제 금액 : " + won(totalOf(a)) + "원 (카카오페이)",
      "이름 : " + a.name,
      "연락처 : " + a.contact,
      "이메일(PDF 받을 곳) : " + a.email,
      "성별 : " + a.gender,
      "생년월일 : " + a.birth,
      "태어난 시간 : " + a.time,
      "",
      "궁금한 점 :",
      (a.question || "(없음)")
    ].join("\n");
  }

  /* ---------------- 접수 보내기 ---------------- */
  function fieldsOf(a) {
    return [
      ["_subject", `[달빛운세] 사주 신청 - ${a.name} (${won(totalOf(a))}원)`],
      ["_template", "table"],
      ["_captcha", "false"],
      ["email", a.email],                      // 회신 주소(신청자 메일)
      ["신청번호", a.no],
      ["접수시각", a.at],
      ["패키지", a.pkgs.join(" / ")],
      ["결제 예정 금액", `${won(totalOf(a))}원 (패키지 ${a.pkgs.length}개 × ${won(PRICE)}원 · 카카오페이)`],
      ["이름", a.name],
      ["연락처", a.contact],
      ["이메일(PDF 받을 곳)", a.email],
      ["성별", a.gender],
      ["생년월일", a.birth],
      ["태어난 시간", a.time],
      ["궁금한 점", a.question || "(없음)"],
      ["신청경로", "달빛 운세 마을 웹 (사주 리포트 신청 · 편당 1,000원)"]
    ];
  }

  /* ① ajax 주소로 JSON POST (빠르고 결과가 분명하다) */
  async function sendAjax(a) {
    const body = {};
    fieldsOf(a).forEach(([k, v]) => { body[k] = v; });
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 12000);
    try {
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(body),
        signal: ctl.signal
      });
      let j = null;
      try { j = await res.json(); } catch (e) { j = null; }
      const ok = res.ok && j && (j.success === "true" || j.success === true);
      return !!ok;
    } catch (e) {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  /* ② 일반 폼 POST — 숨김 프레임으로 보내고, 돌아온 페이지가 우리 '접수 완료' 면 성공 */
  function sendFormPost(a) {
    return new Promise((resolve) => {
      let frame = document.getElementById("apSendFrame");
      if (!frame) {
        frame = document.createElement("iframe");
        frame.id = "apSendFrame";
        frame.name = "apSendFrame";
        frame.title = "신청 접수";
        frame.style.cssText = "position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;border:0;opacity:0";
        document.body.appendChild(frame);
      }
      const form = document.createElement("form");
      form.method = "POST";
      form.action = POST_ENDPOINT;
      form.target = "apSendFrame";
      form.acceptCharset = "UTF-8";
      form.style.display = "none";
      const put = (n, v) => {
        const i = document.createElement("input");
        i.type = "hidden"; i.name = n; i.value = v;
        form.appendChild(i);
      };
      fieldsOf(a).forEach(([k, v]) => put(k, v));
      /* _next 로 돌아온 apply-ok.html 이 금액·이름을 그대로 보여 줄 수 있게 넘긴다 */
      put("_next", OK_URL + "?amt=" + totalOf(a) + "&nm=" + encodeURIComponent(a.name || ""));

      let done = false;
      const finish = (ok) => { if (done) return; done = true; clearTimeout(timer); resolve(ok); };
      const timer = setTimeout(() => finish(false), 18000);
      frame.onload = () => {
        let href = "";
        try { href = frame.contentWindow.location.href; } catch (e) { return; }   // 아직 FormSubmit 페이지
        if (href && href.indexOf(OK_URL.split("?")[0]) === 0) finish(true);
      };
      document.body.appendChild(form);
      try { form.submit(); } catch (e) { finish(false); }
      setTimeout(() => { if (form.parentNode) form.parentNode.removeChild(form); }, 0);
    });
  }

  /* 두 길을 차례로 — 하나라도 통하면 접수된 것으로 본다 */
  async function sendApply(a) {
    if (await sendAjax(a)) return "ajax";
    if (await sendFormPost(a)) return "post";
    return "";
  }

  function mailtoLink(a) {
    const subject = `[달빛운세] 사주 신청 - ${a.name}`;
    const body = summaryText(a);
    return `mailto:${APPLY_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  let sending = false;
  async function doSubmit(btn) {
    if (sending) return;
    const err = validate();
    if (err) { toast(err, 2800); return; }
    const a = buildPayload();
    sending = true;
    const old = btn.textContent;
    btn.disabled = true;
    btn.textContent = "신청서 보내는 중…";
    const how = await sendApply(a);
    sending = false;
    btn.disabled = false;
    btn.textContent = old;
    try { localStorage.setItem(LS_LAST, JSON.stringify({ a: a, sent: !!how, at: Date.now() })); } catch (e) { }
    if (how) {
      if (window.DalbitSound) window.DalbitSound.tone(880, .5, .1, "sine");
      renderDone(a, "sent");
    } else {
      renderDone(a, "manual");
    }
  }

  /* ---------------- 화면 2 · 접수 완료 ---------------- */
  /* 접수 완료 맨 위에 두는 결제 카드 — 금액은 고른 패키지 수 × 1,000원 */
  function payCardHTML(a, mode) {
    const amount = totalOf(a);
    const name = (a.name || "신청자").trim();
    const btn = PAY_URL
      ? `<a class="ap-pay-btn" href="${esc(PAY_URL)}" target="_blank" rel="noopener">💛 카카오페이로 ${won(amount)}원 결제하기</a>`
      : `<button class="ap-pay-btn" type="button" disabled>카카오페이 링크 준비 중</button>`;
    return `
      <div class="ap-pay">
        <div class="ap-pay-hd">💛 카카오페이로 복채 보내기</div>
        <div class="ap-pay-amt">${won(amount)}<span>원</span></div>
        <p class="ap-pay-tx">
          ${mode === "sent"
            ? `<b>${esc(name)}</b>님 신청이 접수되었어요. 아래 버튼을 누르면 카카오페이로 넘어갑니다.`
            : `신청서를 먼저 보내 주세요. 메일로 마저 보내신 뒤 아래 버튼으로 결제해 주세요.`}<br>
          보낼 금액은 <b>${won(amount)}원</b> · 입금자명은 신청하신 이름 <b>${esc(name)}</b>으로 맞춰 주세요.
        </p>
        ${btn}
        <p class="ap-pay-fine">결제가 확인되면 사주풀이 PDF를 적어 주신 이메일로 보내 드려요.</p>
      </div>`;
  }

  function renderDone(a, mode) {
    const el = $("#screen-apply");
    if (!el) return;
    const row = (k, v) => `<div class="sum-row"><span class="k">${esc(k)}</span><span class="v">${esc(v)}</span></div>`;
    el.innerHTML = `
      <div class="ap-done">
        <div class="ap-tick" aria-hidden="true">✓</div>
        <div class="h-title" style="font-size:23px;margin-top:10px">${mode === "sent" ? "신청이 접수되었어요" : "신청서를 다 적었어요"}</div>
        <p class="h-sub" style="margin-top:6px">
          ${mode === "sent"
            ? "정성껏 풀어서 적어 주신 이메일로 <b>사주풀이 PDF</b>를 보내 드릴게요."
            : "자동 접수가 지금은 막혀 있어요. <b>다시 보내기</b>를 한 번 더 눌러 보시고, 그래도 안 되면 아래 <b>메일로 보내기</b>로 마저 보내 주세요."}
        </p>
        <div class="ap-no">신청번호 <b>${esc(a.no)}</b></div>
      </div>

      ${payCardHTML(a, mode)}

      <div class="card" style="margin-top:14px">
        <div class="eyebrow">신청 내용</div>
        <div class="sum" style="margin-top:8px">
          ${row("패키지", a.pkgs.join(" / "))}
          ${row("결제 금액", won(totalOf(a)) + "원 (카카오페이)")}
          ${row("이름", a.name)}
          ${row("연락처", a.contact)}
          ${row("이메일", a.email)}
          ${row("성별", a.gender)}
          ${row("생년월일", a.birth)}
          ${row("태어난 시간", a.time)}
          ${row("궁금한 점", a.question || "(없음)")}
          ${row("접수시각", a.at)}
        </div>
      </div>

      ${mode === "sent"
        ? `<p class="tiny center" style="margin-top:12px">확인한 뒤 적어 주신 이메일로 보내 드립니다.<br>연락처로 먼저 인사드릴 수도 있어요.</p>
           <button class="btn ghost sm" id="apCopy" style="margin-top:14px">📋 신청 내용 복사</button>`
        : `<button class="btn" id="apRetry" style="margin-top:14px">🔁 다시 보내기</button>
           <a class="btn ghost sm" id="apMail" href="${esc(mailtoLink(a))}" style="margin-top:10px;text-decoration:none">✉️ 메일로 보내기</a>
           <button class="btn ghost sm" id="apCopy" style="margin-top:10px">📋 신청 내용 복사</button>
           <p class="tiny center" style="margin-top:10px">복사한 내용을 카톡이나 문자로 보내 주셔도 접수돼요.</p>`}

      <button class="btn soft sm" id="apAgain" style="margin-top:10px">한 번 더 신청하기</button>
      <button class="btn dark sm" id="apHome" style="margin-top:10px">🏠 마을로 돌아가기</button>
      <p class="disclaimer">사주 풀이는 참고 콘텐츠입니다. 의료·투자·법률 판단의 근거가 될 수 없어요.</p>
    `;
    const copyBtn = $("#apCopy", el);
    if (copyBtn) copyBtn.onclick = () => copySum(summaryText(a), copyBtn);
    const retry = $("#apRetry", el);
    if (retry) retry.onclick = async () => {
      if (sending) return;
      sending = true;
      retry.disabled = true; retry.textContent = "다시 보내는 중…";
      const how = await sendApply(a);
      sending = false;
      if (how) { if (window.DalbitSound) window.DalbitSound.tone(880, .5, .1, "sine"); renderDone(a, "sent"); }
      else { retry.disabled = false; retry.textContent = "🔁 다시 보내기"; toast("아직 자동 접수가 막혀 있어요 · 메일로 보내 주세요", 3200); }
    };
    const again = $("#apAgain", el);
    if (again) again.onclick = () => { resetSt(); render(); };
    const home = $("#apHome", el);
    if (home) home.onclick = () => { if (window.DalbitApp) window.DalbitApp.leaveRoom(); };
    el.scrollTop = 0;
  }

  function copySum(text, btn) {
    const done = () => toast("신청 내용을 복사했어요 · 붙여넣기 해 주세요", 3000);
    const fail = () => toast("복사가 막혔어요 · 화면의 내용을 길게 눌러 복사해 주세요", 3400);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => legacyCopy(text) ? done() : fail());
    } else {
      legacyCopy(text) ? done() : fail();
    }
  }
  function legacyCopy(text) {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-1000px";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  function resetSt() {
    St.pkgs = []; St.question = ""; St.agree = false;
    St.hour = ""; St.minute = ""; St.unknownTime = false;
  }

  /* ---------------- 바깥에서 부르는 것 ---------------- */
  const Apply = {
    render() {
      const el = $("#screen-apply");
      if (!el) return;
      prefillOnce();
      el.innerHTML = formHTML();
      bindForm(el);
      el.scrollTop = 0;
    },
    /* 사주 방 등에서 바로 열기 */
    open() {
      if (window.DalbitApp) window.DalbitApp.go("apply");
    },
    /* 마지막 신청 내용(복사·확인용) */
    last() {
      try { return JSON.parse(localStorage.getItem(LS_LAST) || "null"); } catch (e) { return null; }
    }
  };
  window.DalbitApply = Apply;

  /* app.js 가 예전 캐시본이어도 신청 방은 비지 않게 —
     화면이 열리는 순간(class 변화) 스스로 그린다. */
  (function watchScreen() {
    const el = $("#screen-apply");
    if (!el) return;
    const fill = () => {
      const on = !el.classList.contains("hidden");
      const room = $("#room");
      if (room) room.classList.toggle("ap-on", on);   // 신청 방에서는 '듣기' 동그라미를 숨긴다
      if (on && !el.innerHTML.trim()) Apply.render();
    };
    if (window.MutationObserver) {
      new MutationObserver(fill).observe(el, { attributes: true, attributeFilter: ["class"], childList: true });
    }
    /* 독의 '신청'을 눌렀는데 app.js 가 모르는 탭이면 여기서 직접 연다 */
    document.addEventListener("click", (e) => {
      const b = e.target.closest && e.target.closest('#dock button[data-tab="apply"]');
      if (!b) return;
      setTimeout(() => {
        if (el.classList.contains("hidden")) {
          const room = $("#room");
          if (room) { room.classList.add("on"); room.setAttribute("aria-hidden", "false"); }
          const back = $("#hudBack"); if (back) back.hidden = false;
          const bottom = $("#hudBottom"); if (bottom) bottom.classList.add("hide");
          document.querySelectorAll(".room .screen").forEach(s => s.classList.add("hidden"));
          el.classList.remove("hidden");
        }
        fill();
      }, 0);
    });
  })();
})();
