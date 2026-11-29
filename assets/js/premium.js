/* ============================================================
   달빛 운세 · premium.js  (v1)
   무료 맛보기 → 궁금한 지점 바로 앞에서 복채로 여는 정밀 리포트
   - 사주  : 2027년 정미년 월별 정밀 운세 · 재물/인연 타이밍 (3,000원)
   - 작명  : 부족한 오행을 채우는 맞춤 이름 3선 & 상세 획수 풀이 (5,000원)
   - 궁합  : 2027년 두 사람의 결정적 시기 & 갈등 처방전 (3,000원)

   이 파일은 app.js 뒤에 붙는다. 무료 풀이는 건드리지 않고,
   결과 화면 아래에 '잠금 카드'를 붙였다가 복채 후 이 기기에서 연다.
   서버가 없으므로 송금을 자동 확인하지 않는다 — 그 사실을 화면에 적는다.
   ============================================================ */
(function (global) {
  "use strict";
  const E = global.DalbitEngine;
  const N = global.Naming;
  const CFG = global.DALBIT_CONFIG || {};
  const PMC = CFG.PREMIUM || {};
  const LS = "dalbit_premium_v1";

  if (!E || !N) return;

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const nf = (n) => (n || 0).toLocaleString("ko-KR");
  const $ = (sel, root) => (root || document).querySelector(sel);

  const ELEM_KR = E.ELEM_KR;
  const ELEM_WORD = { 木: "나무", 火: "불", 土: "흙", 金: "쇠", 水: "물" };

  /* ---------- 상품 ---------- */
  const PRODUCTS = {
    saju: {
      room: "사주팔자 전각", label: "이 사주", again: "같은 생년월일로 찾아와도",
      title: "2027년 정미년 월별 정밀 운세",
      sub: "재물 · 인연 타이밍 리포트",
      price: 3000,
      bullets: [
        "2027년 12개월 재물·인연 지수 달력",
        "월별 간지와 절기 기간, 그달의 재물·인연 한 줄",
        "재물이 트이는 달 3곳 · 인연이 움직이는 달 3곳",
        "부족한 기운을 채우는 실천 3가지"
      ],
      preview: [
        "3월 · 계묘월 — 정인이 들어옵니다. 문서와 계약이 도움을 받는 달, 대출 조건을 세 번 읽으세요.",
        "재물 78 · 인연 64 — 생활을 함께 꾸리는 이야기가 잘 통합니다.",
        "7월 · 정미월 — 세운과 같은 기운이 겹칩니다. 큰 결정은 한 박자 쉬어 가세요."
      ]
    },
    naming: {
      room: "작명소 · 이름풀이", label: "이 성씨", again: "같은 성씨로 찾아와도",
      title: "부족한 오행을 채우는 맞춤 추천 이름 3선",
      sub: "상세 획수 풀이 · 발음·자원 오행까지",
      price: 5000,
      bullets: [
        "사주에서 모자란 오행을 실제로 보태는 이름 3개",
        "이름마다 원격·형격·이격·정격 81수리 풀이",
        "발음 오행·자원 오행의 흐름과 보완한 기운",
        "세 이름 비교표와 이름 부르는 팁"
      ],
      preview: [
        "김가은(金佳恩) — 木生火生土의 흐름, 부족한 水 기운을 끝소리 'ㄴ'이 받쳐 줍니다.",
        "원격 24수 · 형격 14수 · 이격 10수 · 정격 20수 — 네 격 모두 흉한 수가 없습니다.",
        "부르기 좋은 리듬 — 성과 이름 사이에 상극이 없는 조합입니다."
      ]
    },
    gungap: {
      room: "궁합 정원", label: "이 두 사람", again: "같은 두 사람으로 찾아와도",
      title: "2027년 두 사람의 결정적 시기",
      sub: "갈등 처방전 · 함께하는 팁",
      price: 3000,
      bullets: [
        "2027년 12개월, 두 사람의 흐름을 겹쳐 본 달력",
        "결정적 시기 3개월과 부딪히기 쉬운 달 2곳",
        "두 사람 사이를 풀어 주는 기운과 갈등 처방전",
        "함께하면 좋은 색·음식·장소·날"
      ],
      preview: [
        "5월 · 병오월 — 두 사람이 함께 빛나는 달입니다. 함께하는 계획을 세워 보세요.",
        "9월 · 경술월 — 일지와 부딪히는 달, 큰 이야기는 다음 달로 미루세요.",
        "둘 사이를 풀어 주는 기운은 火 — 산호색, 따뜻한 국물, 햇볕 드는 자리."
      ]
    }
  };

  /* ---------- 저장 (이 기기의 복채 열람 기록) ---------- */
  function store() {
    try { return JSON.parse(localStorage.getItem(LS) || "{}") || {}; } catch (e) { return {}; }
  }
  function saveStore(o) {
    try { localStorage.setItem(LS, JSON.stringify(o)); } catch (e) { }
  }
  function isOpen(type, sig) {
    const st = store();
    return !!(st[type + ":" + sig]);
  }
  function markOpen(type, sig, amount) {
    const st = store();
    st[type + ":" + sig] = { at: Date.now(), amount: amount || 0 };
    saveStore(st);
  }
  function payURL(type) {
    const per = (PMC.KAKAOPAY_URLS || {})[type];
    if (per && String(per).trim()) return String(per).trim();
    const d = (CFG.KAKAOPAY_DONATION_URLS || {})[type];
    if (d && String(d).trim()) return String(d).trim();
    return String(CFG.KAKAOPAY_DONATION_URL || "").trim();
  }
  function priceOf(type) {
    const p = (PMC.PRICES || {})[type];
    return p ? +p : PRODUCTS[type].price;
  }
  function codesOf(type) {
    const c = (PMC.CODES || {})[type];
    return Array.isArray(c) ? c.filter(Boolean) : [];
  }

  /* ---------- 작은 도구 ---------- */
  function hash(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function jit(seed, span) {
    return (hash(seed) % (span * 2 + 1)) - span;
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, Math.round(v))); }

  const YUKHAP = [[0, 1], [2, 11], [3, 10], [4, 9], [5, 8], [6, 7]];
  const SAMHAP = [[2, 6, 10], [8, 0, 4], [11, 3, 7], [5, 9, 1]];
  const CHUNG = [[0, 6], [1, 7], [2, 8], [3, 9], [4, 10], [5, 11]];
  const DOHWA = [0, 3, 6, 9];   // 자·묘·오·유

  function pairIn(list, a, b) {
    return list.some(p => p.length === 2
      ? (p[0] === a && p[1] === b) || (p[0] === b && p[1] === a)
      : p.indexOf(a) >= 0 && p.indexOf(b) >= 0);
  }
  function branchRel(a, b) {
    if (pairIn(YUKHAP, a, b)) return "hap";
    if (pairIn(SAMHAP, a, b)) return "samhap";
    if (pairIn(CHUNG, a, b)) return "chung";
    return "none";
  }

  /* 십성 — engine 의 것과 같은 규칙 */
  function tenGod(stem, dayStem) {
    const oe = E.STEM_ELEM[stem], de = E.STEM_ELEM[dayStem];
    const same = E.STEM_YANG[stem] === E.STEM_YANG[dayStem];
    const i = E.ELEMS.indexOf(de);
    if (oe === de) return same ? "비견" : "겁재";
    if (E.ELEMS[(i + 1) % 5] === oe) return same ? "식신" : "상관";
    if (E.ELEMS[(i + 2) % 5] === oe) return same ? "편재" : "정재";
    if (E.ELEMS[(i + 3) % 5] === oe) return same ? "편관" : "정관";
    return same ? "편인" : "정인";
  }
  /* 일간에서 본 오행 관계 */
  function elemRel(dm, other) {
    const i = E.ELEMS.indexOf(dm), j = E.ELEMS.indexOf(other);
    if (i < 0 || j < 0) return "same";
    const d = (j - i + 5) % 5;
    return d === 0 ? "same" : d === 1 ? "out" : d === 2 ? "money" : d === 3 ? "officer" : "in";
  }
  const REL_KR = { same: "비겁", out: "식상", money: "재성", officer: "관성", in: "인성" };

  /* ============================================================
     2027 — 절기로 나눈 12개월
     ============================================================ */
  /* 태양 황경이 목표 각도를 지나는 '한국 날짜' — 23:59 KST 기준으로 하루씩 본다 */
  function lamAtKST(y, m, d) {
    const jd = E.jdnFromYMD(y, m, d) - 0.5 + (23 - 9) / 24;
    return E.sunLongitude(jd);
  }
  function termCross(start, deg, gapDays) {
    let prev = null;
    const from = E.jdnFromYMD(start.y, start.m, start.d) + (gapDays || 0);
    for (let n = from; n <= from + 60; n++) {
      const ymd = E.ymdFromJDN(n);
      const lam = lamAtKST(ymd.y, ymd.m, ymd.d);
      const diff = ((lam - deg) % 360 + 360) % 360;
      if (prev !== null && diff < prev) return ymd;
      prev = diff;
    }
    return E.ymdFromJDN(from + 30);
  }
  const TERM_DEF = [
    [315, "입춘", 0], [345, "경칩", 18], [15, "청명", 18], [45, "입하", 18],
    [75, "망종", 18], [105, "소서", 18], [135, "입추", 18], [165, "백로", 18],
    [195, "한로", 18], [225, "입동", 18], [255, "대설", 18], [285, "소한", 18]
  ];

  const monthCache = {};
  function yearMonths(Y) {
    if (monthCache[Y]) return monthCache[Y];
    const yStem = ((Y - 4) % 10 + 10) % 10;
    const yBranch = ((Y - 4) % 12 + 12) % 12;
    let cursor = { y: Y, m: 1, d: 25 };
    const terms = [];
    for (const [deg, name, gap] of TERM_DEF) {
      const d = termCross(cursor, deg, gap);
      terms.push({ deg, name, ...d });
      cursor = d;
    }
    const endTerm = termCross(cursor, 315, 18);
    const months = [];
    for (let i = 0; i < 12; i++) {
      const start = terms[i];
      const next = i < 11 ? terms[i + 1] : endTerm;
      const endJ = E.jdnFromYMD(next.y, next.m, next.d) - 1;
      const end = E.ymdFromJDN(endJ);
      const stem = ((yStem % 5) * 2 + 2 + i) % 10;
      const branch = (2 + i) % 12;
      months.push({
        idx: i, term: start.name, start, end,
        stem, branch,
        ganjiKr: E.CHEONGAN_KR[stem] + E.GANJI_KR[branch],
        ganji: E.CHEONGAN[stem] + E.GANJI[branch],
        elemS: E.STEM_ELEM[stem], elemB: E.BRANCH_ELEM[branch],
        label: E.GANJI_KR[branch] + "월"
      });
    }
    const out = { year: Y, yStem, yBranch, months, terms };
    monthCache[Y] = out;
    return out;
  }
  const md = (d) => d.m + "/" + d.d;
  const period = (m) => md(m.start) + " ~ " + md(m.end);

  /* ============================================================
     한 사람의 한 달 — 재물·인연 지수
     ============================================================ */
  const MONEY_BASE = { money: 74, out: 66, officer: 58, in: 56, same: 46 };

  const MONEY_LINE = {
    비견: "동료·경쟁자와 돈이 얽히는 달입니다. 더치페이와 역할 분담을 미리 정해 두면 탈이 없습니다.",
    겁재: "들어오는 것보다 나가는 것이 빠른 달입니다. 큰 지출과 보증은 다음 달로 미루세요.",
    식신: "꾸준한 일이 수입으로 이어지는 달입니다. 먹고 즐기는 지출은 한도만 정해 두세요.",
    상관: "재주를 드러내 돈이 되는 달입니다. 다만 말이 앞서 계약을 흔들지 않도록 조심하세요.",
    편재: "뜻밖의 수입이나 새로운 거래가 보이는 달입니다. 크게 걸기보다 작게 시험해 보세요.",
    정재: "성실하게 모은 것이 결실로 이어지는 달입니다. 저축과 정리, 고정 지출 점검이 잘 맞습니다.",
    편관: "압박이 커지고 지출도 함께 늘기 쉬운 달입니다. 지키는 쪽으로 움직이세요.",
    정관: "자리와 책임이 커지는 달입니다. 승진·계약·공식 절차에 힘이 실립니다.",
    편인: "생각이 많아지고 준비에 시간이 드는 달입니다. 배움에 쓴 돈은 아깝지 않습니다.",
    정인: "도움과 문서의 기운이 들어오는 달입니다. 대출·보증은 조건을 세 번 읽으세요."
  };
  const LOVE_LINE = {
    비견: "친구처럼 편한 만남이 늘지만, 깊어지기는 더딘 달입니다.",
    겁재: "마음이 급해지면 관계가 흔들립니다. 한 걸음 늦추면 오히려 가까워집니다.",
    식신: "함께 먹고 웃는 자리가 인연을 키우는 달입니다.",
    상관: "표현이 풍부해지는 달이지만, 서운함을 말로 쏟아내지 않도록 하세요.",
    편재: "새로운 만남의 기운이 강한 달입니다. 다만 가볍게 시작한 인연은 오래가기 어렵습니다.",
    정재: "생활을 함께 꾸리는 이야기가 잘 통하는 달입니다. 현실적인 약속이 관계를 단단하게 합니다.",
    편관: "상대의 태도가 예민하게 느껴지는 달입니다. 지적보다 안부가 먼저입니다.",
    정관: "관계를 공식화하거나 한 단계 올리기 좋은 달입니다. 소개·상견례·약속에 길합니다.",
    편인: "혼자만의 시간이 필요해지는 달입니다. 연락이 뜸해도 마음이 식은 것은 아닙니다.",
    정인: "돌봄과 이해가 오가는 달입니다. 오래된 인연이 다시 이어지기도 합니다."
  };

  function monthProfile(s, m, seedKey) {
    const dmElem = s.dayMaster.elem;
    const dmStem = s.pillars.day.s;
    const god = tenGod(m.stem, dmStem);
    const relType = elemRel(dmElem, m.elemS);
    const bRel = elemRel(dmElem, m.elemB);
    const dayBranch = s.pillars.day.b;
    const hap = branchRel(m.branch, dayBranch);
    const seed = (seedKey || "") + s.pillars.day.s + "" + s.pillars.day.b + ":" + m.idx;

    let money = MONEY_BASE[relType];
    if (s.strength === "신약" && (relType === "money" || relType === "officer")) money -= 8;
    if (s.strength === "신강" && (relType === "money" || relType === "out")) money += 5;
    if (s.strength === "신약" && (relType === "in" || relType === "same")) money += 4;
    if (bRel === "money") money += 5; else if (bRel === "officer") money -= 2;
    if (hap === "chung") money -= 5;
    if (hap === "hap" || hap === "samhap") money += 4;
    money = clamp(money + jit(seed + "M", 4), 30, 96);

    const spouse = s.gender === "male" ? "money" : "officer";
    let love = relType === spouse ? 74 : relType === "out" ? 62 : relType === "in" ? 60 : relType === "same" ? 52 : 56;
    if (bRel === spouse) love += 6;
    if (hap === "chung") love -= 12;
    if (hap === "hap") love += 10; else if (hap === "samhap") love += 7;
    if (DOHWA.indexOf(m.branch) >= 0) love += 4;
    if (s.strength === "신약" && relType === spouse) love -= 6;
    if (s.strength === "신강" && relType === spouse) love += 3;
    love = clamp(love + jit(seed + "L", 4), 28, 96);

    const adv = [];
    if (money >= 76) adv.push("큰돈이 도는 달 — 계약·정산·매매를 이 달에 맞추세요.");
    else if (money <= 51) adv.push("새 지출은 다음 달로 미루고 고정비부터 점검하세요.");
    if (love >= 76) adv.push("인연이 움직이는 달 — 먼저 연락하고 만남을 잡으세요.");
    else if (love <= 50) adv.push("말이 예민해지는 달 — 지적보다 안부를 먼저 건네세요.");
    if (hap === "chung") adv.push("일정 사이에 빈칸을 두면 부딪힘이 줄어듭니다.");
    if (relType === "officer" && s.strength === "신약") adv.push("무리한 약속은 줄이고 잠을 먼저 챙기세요.");
    if (!adv.length) adv.push("흐름이 고른 달 — 미뤄 둔 일 하나를 끝내기 좋습니다.");

    return {
      ...m, god, relType, bRel, hap, money, love, spouse,
      moneyLine: MONEY_LINE[god] || "",
      loveLine: (relType === spouse && god === "편관")
        ? "강하게 끌리는 인연이 들어오는 달입니다. 다만 서두르면 부담이 되니 속도를 조절하세요."
        : (relType === spouse && god === "정관")
          ? "관계를 공식화하거나 한 단계 올리기 좋은 달입니다. 소개·상견례·약속에 길합니다."
          : (LOVE_LINE[god] || ""),
      advice: adv.slice(0, 2).join(" ")
    };
  }

  function moneyWord(v) { return v >= 78 ? "아주 좋음" : v >= 68 ? "좋음" : v >= 58 ? "무난" : v >= 48 ? "주의" : "조심"; }
  function loveWord(v) { return v >= 78 ? "아주 좋음" : v >= 68 ? "좋음" : v >= 58 ? "무난" : v >= 48 ? "잠잠" : "예민"; }

  const BAR = {
    money: "linear-gradient(90deg,#ffd886,#f5a93c)",
    love: "linear-gradient(90deg,#ffb3a6,#f2684f)"
  };
  function barHTML(v, kind) {
    return `<span class="pm-bar"><i style="width:${v}%;background:${BAR[kind]}"></i></span>`;
  }

  /* ============================================================
     사주 리포트 — 2027 정미년
     ============================================================ */
  function sajuSig(s) {
    return [s.solar.y, s.solar.m, s.solar.d, s.unknownTime ? "x" : s.pillars.hour ? s.pillars.hour.s + "." + s.pillars.hour.b : "x",
      s.pillars.day.s, s.pillars.day.b].join("");
  }

  const YEAR_GOD_TEXT = {
    비견: "내 힘으로 밀고 나가는 해입니다. 동업·공동 작업은 역할을 문서로 남기세요.",
    겁재: "경쟁과 지출이 함께 늘기 쉬운 해입니다. 보증과 큰 베팅은 피하는 편이 좋습니다.",
    식신: "꾸준히 쌓은 것이 눈에 보이는 결과로 나오는 해입니다. 먹고 즐기는 복도 따릅니다.",
    상관: "재주와 말이 빛을 보는 해입니다. 다만 세게 나가면 관계가 상합니다.",
    편재: "새로운 돈의 길이 열리는 해입니다. 크게 벌이기보다 여러 길을 시험해 보세요.",
    정재: "성실하게 모으는 해입니다. 저축·정리·내 집 마련 같은 현실적인 목표에 힘이 실립니다.",
    편관: "책임과 압박이 커지는 해입니다. 버티는 힘이 곧 실력이 됩니다.",
    정관: "자리와 이름이 올라가는 해입니다. 승진·계약·공식 절차에 유리합니다.",
    편인: "혼자 깊어지는 해입니다. 배움과 준비가 다음 해의 밑천이 됩니다.",
    정인: "도움과 문서의 기운이 들어오는 해입니다. 자격·계약·공부에 힘이 실립니다."
  };

  function sajuReport(s) {
    const name = s.name ? esc(s.name) : "나";
    const dmElem = s.dayMaster.elem;
    const dmKr = E.CHEONGAN_KR[s.dayMaster.stem] + ELEM_KR[dmElem];
    const Y = 2027;
    const ym = yearMonths(Y);
    const yGod = tenGod(ym.yStem, s.pillars.day.s);
    const yElemS = E.STEM_ELEM[ym.yStem], yElemB = E.BRANCH_ELEM[ym.yBranch];
    const rows = ym.months.map(m => monthProfile(s, m, "saju" + sajuSig(s)));
    const seedKey = "saju" + sajuSig(s);

    const moneyTop = rows.slice().sort((a, b) => b.money - a.money).slice(0, 3);
    const loveTop = rows.slice().sort((a, b) => b.love - a.love).slice(0, 3);
    const moneyLow = rows.slice().sort((a, b) => a.money - b.money).slice(0, 2);

    const counts = s.counts;
    const sortedE = E.ELEMS.slice().sort((a, b) => counts[b] - counts[a]);
    const maxE = sortedE[0], minE = sortedE[4];
    const lackE = counts[minE] === 0 ? sortedE.filter(e => counts[e] === 0) : [minE];
    const fix = ELEM_FIX[lackE[0]];

    const age = Y - s.solar.y;
    const dw = (s.daewoon || []).find(d => age + 1 >= d.startAge && age + 1 < d.startAge + 10) || (s.daewoon || [])[0];
    const dwTxt = dw
      ? `${dw.startAge}세부터의 ${E.CHEONGAN_KR[dw.stem]}${E.GANJI_KR[dw.branch]} 대운(${ELEM_KR[dw.elem]}·${ELEM_KR[dw.branchElem]} 기운)이 함께 흐릅니다.`
      : "아직 대운이 시작되기 전이라, 2027년 세운의 기운이 더 크게 작용합니다.";

    const strengthTxt = s.strength === "신강"
      ? `${dmKr}의 기운이 넉넉한 편(신강)이라, 들어오는 재물과 책임을 감당할 힘이 있습니다. 2027년처럼 재성·관성이 함께 들어오는 해는 오히려 힘을 쓰기 좋습니다.`
      : s.strength === "신약"
        ? `${dmKr}의 기운이 아직 여린 편(신약)이라, 재물과 책임이 무거워지면 부담이 됩니다. 크게 한 번에 걸기보다 작게 나눠 확인하며 가는 편이 좋습니다.`
        : `${dmKr}의 기운이 고르게 잡힌 편(중화)이라, 어느 쪽으로도 기울지 않고 흐름을 받아들이기 좋습니다.`;

    const relYear = elemRel(dmElem, yElemS);
    const relTxt = relYear === "money" ? "일간이 정미년의 火를 제어하는 재성의 해"
      : relYear === "officer" ? "정미년의 火가 일간을 누르는 관성의 해"
        : relYear === "out" ? "일간이 火를 살려 내보내는 식상의 해"
          : relYear === "in" ? "정미년의 火가 일간을 살리는 인성의 해"
            : "같은 기운끼리 만나는 비겁의 해";

    const html = `
      <div class="pm-report" data-pm-report="saju">
        <div class="pm-rhead">
          <div>
            <div class="pm-kicker">복채로 열린 리포트</div>
            <div class="pm-rtitle">${name}의 2027년 정미년</div>
            <div class="pm-rsub">丁未年 · 2027.2.4 ~ 2028.2.3 · 12개월</div>
          </div>
          <button class="chip plain" data-pm-fold="saju">접기</button>
        </div>

        <div class="pm-sum">
          <p><b>2027년은 정미년(丁未)</b> — 하늘은 정화(火), 땅은 미토(土)의 기운입니다. 일간 ${dmKr}에게는 <b>${yGod}</b>의 해가 되어, ${relYear === "money" ? "재물과 성과가 눈에 보이는 한 해" : relYear === "officer" ? "책임과 자리가 커지는 한 해" : relYear === "out" ? "표현과 도전이 빛을 보는 한 해" : relYear === "in" ? "배움과 준비가 자산이 되는 한 해" : "사람과의 관계가 힘이 되는 한 해"}입니다.</p>
          <p>${strengthTxt}</p>
          <p>${YEAR_GOD_TEXT[yGod] || ""}</p>
          <p>${dwTxt}</p>
          <p class="tiny">세운은 ${relTxt}입니다. 한 해의 큰 흐름은 이 기운을 기준으로 보고, 달마다 들어오는 간지로 시기를 가늠합니다.</p>
        </div>

        <div class="pm-sec">
          <div class="pm-sechead"><b>2027 재물·인연 달력</b><small>절기 기준 · 2월 초부터</small></div>
          <div class="pm-legend"><span class="pm-dot m"></span>재물 <span class="pm-dot l"></span>인연</div>
          <div class="pm-cal">
            ${rows.map(r => `
              <div class="pm-crow">
                <div class="pm-cm"><b>${r.start.m}월</b><small>${r.ganjiKr}</small></div>
                <div class="pm-cbars">
                  <div class="pm-cb">${barHTML(r.money, "money")}<em>${r.money}</em></div>
                  <div class="pm-cb">${barHTML(r.love, "love")}<em>${r.love}</em></div>
                </div>
              </div>`).join("")}
          </div>
        </div>

        <div class="pm-sec">
          <div class="pm-sechead"><b>재물이 트이는 달</b><small>${moneyWord(moneyTop[0].money)}</small></div>
          <div class="pm-hl">
            ${moneyTop.map(r => `
              <div class="pm-hcard m">
                <div class="pm-hk">${r.start.m}월 · ${r.ganjiKr} <span>${period(r)}</span></div>
                <div class="pm-hv">재물 ${r.money}</div>
                <p>${esc(r.moneyLine)}</p>
              </div>`).join("")}
          </div>
        </div>

        <div class="pm-sec">
          <div class="pm-sechead"><b>인연이 움직이는 달</b><small>${loveWord(loveTop[0].love)}</small></div>
          <div class="pm-hl">
            ${loveTop.map(r => `
              <div class="pm-hcard l">
                <div class="pm-hk">${r.start.m}월 · ${r.ganjiKr} <span>${period(r)}</span></div>
                <div class="pm-hv">인연 ${r.love}</div>
                <p>${esc(r.loveLine)}</p>
              </div>`).join("")}
          </div>
        </div>

        <div class="pm-sec">
          <div class="pm-sechead"><b>지출·말조심</b><small>한 박자 쉬어 갈 달</small></div>
          <div class="pm-hl">
            ${moneyLow.map(r => `
              <div class="pm-hcard n">
                <div class="pm-hk">${r.start.m}월 · ${r.ganjiKr} <span>${period(r)}</span></div>
                <div class="pm-hv">재물 ${r.money} · 인연 ${r.love}</div>
                <p>${esc(r.advice)}</p>
              </div>`).join("")}
          </div>
        </div>

        <div class="pm-sec">
          <div class="pm-sechead"><b>월별 정밀 풀이</b><small>12개월</small></div>
          ${rows.map(r => `
            <div class="pm-month">
              <div class="pm-mhead">
                <b>${r.start.m}월 · ${r.ganjiKr}월</b>
                <span>${r.term} ${period(r)}</span>
              </div>
              <div class="pm-mtag">${r.god} · ${REL_KR[r.relType]} 기운
                <em>재물 ${r.money} · 인연 ${r.love}</em></div>
              <p><b>재물</b> ${esc(r.moneyLine)}</p>
              <p><b>인연</b> ${esc(r.loveLine)}</p>
              <p class="pm-madv">${esc(r.advice)}</p>
            </div>`).join("")}
        </div>

        <div class="pm-sec">
          <div class="pm-sechead"><b>부족한 ${ELEM_KR[lackE[0]]}(${lackE[0]}) 기운을 채우는 실천</b><small>2027년 내내</small></div>
          <div class="pm-fix">
            <div><span class="pm-fk">색</span>${fix.color}</div>
            <div><span class="pm-fk">음식</span>${fix.food}</div>
            <div><span class="pm-fk">자리</span>${fix.place}</div>
            <div><span class="pm-fk">행동</span>${fix.act}</div>
          </div>
          <p class="tiny">가장 많은 기운은 ${ELEM_KR[maxE]}(${maxE})입니다. ${ELEM_TEXT_FIX[maxE]}</p>
        </div>

        <p class="pm-fine">이 리포트는 전통 명리학의 세운·월운 해석을 기기 안에서 계산한 참고 콘텐츠입니다. 미래를 단정하지 않으며, 큰 결정은 스스로의 판단과 함께하세요.</p>
      </div>`;
    return html;
  }

  const ELEM_TEXT_FIX = {
    木: "새로 시작하는 일에 힘이 실리지만, 벌인 일을 마무리하는 습관이 필요합니다.",
    火: "활동량이 곧 성과가 되지만, 속도를 조절하지 않으면 지칩니다.",
    土: "기반을 다지고 사람을 챙기는 힘이 있으나, 고집이 되지 않도록 주의하세요.",
    金: "결단과 정리가 빠르지만, 말이 차갑게 들리지 않도록 한 번 더 다듬으세요.",
    水: "흐름을 읽는 감각이 좋으나, 생각이 많아 결정이 늦어질 수 있습니다."
  };
  const ELEM_FIX = {
    木: { color: "연두·초록", food: "나물·채소·제철 과일", place: "공원·숲·강변", act: "아침 산책 15분" },
    火: { color: "산호·붉은색", food: "따뜻한 국물·붉은 과일", place: "햇볕 드는 창가", act: "햇빛 20분 쬐기" },
    土: { color: "노랑·베이지", food: "고구마·곡물·된장", place: "조용한 찻집·서점", act: "집에서 밥 차려 먹기" },
    金: { color: "흰색·은색", food: "견과류·배·무", place: "정돈된 방·전시장", act: "하루 10분 정리하기" },
    水: { color: "남색·검정", food: "생선·미역·맑은 물", place: "바다·연못·물소리 나는 곳", act: "물 1.5L 마시고 일찍 자기" }
  };

  /* ============================================================
     작명 리포트 — 부족한 오행을 채우는 이름 3선
     ============================================================ */
  const GS = { "대길": 100, "길": 88, "반길": 72, "흉": 48, "대흉": 30 };
  const GE_INFO = {
    원격: "0~20대 초년", 형격: "20~40대 청년", 이격: "40~60대 중년", 정격: "60대 이후 말년"
  };
  function gradeWord(g) {
    return g === "대길" ? "크게 열립니다" : g === "길" ? "좋게 흐릅니다"
      : g === "반길" ? "무난하게 이어집니다" : g === "흉" ? "한 번 다듬으면 좋습니다" : "조정이 필요합니다";
  }
  function relWord(r) {
    return r === "gen" ? "상생" : r === "gen2" ? "상생(역)" : r === "same" ? "같은 기운"
      : r === "clash" ? "상극" : "조화";
  }
  const eKr = (e) => ELEM_KR[e] || e;
  /* 받침에 맞는 조사 — '물과 불은' / '나무와 흙은' */
  function hasJong(w) {
    const s = String(w || "");
    const c = s.charCodeAt(s.length - 1);
    if (!(c >= 0xAC00 && c <= 0xD7A3)) return false;
    return (c - 0xAC00) % 28 !== 0;
  }
  const withGwa = (w) => String(w) + (hasJong(w) ? "과" : "와");
  const withEun = (w) => String(w) + (hasJong(w) ? "은" : "는");

  function namingSig(ctx) { return String(ctx.sur || "").trim(); }

  function namingPick(ctx) {
    const rec = N.recommend({
      surname: ctx.sur, surnameHanja: ctx.surnameHanja,
      gender: ctx.gender === "male" ? "male" : "female",
      mood: ctx.mood || "bright", count: 400,
      birth: ctx.birth || null
    });
    if (rec.error) return { error: rec.error };
    const lack = rec.saju ? rec.saju.lack : [];
    const skip = {};
    (ctx.exclude || []).forEach(k => { skip[k] = 1; });
    const surSt = N.STROKE[ctx.surnameHanja];

    const detail = rec.list.map(c => {
      const h1 = c.givenHanja[0], h2 = c.givenHanja[1];
      const el1 = N.ELEM_OF[h1], el2 = N.ELEM_OF[h2];
      const s1 = N.eumryeong(c.givenKo[0]), s2 = N.eumryeong(c.givenKo[1]);
      let hit = 0;
      const hits = [];
      lack.forEach(e => {
        const at = [];
        if (el1 === e) { hit += 2; at.push("첫 자 한자"); }
        if (el2 === e) { hit += 2; at.push("둘째 자 한자"); }
        if (s1 === e) { hit += 1; at.push("첫소리"); }
        if (s2 === e) { hit += 1; at.push("끝소리"); }
        if (at.length) hits.push({ e, at });
      });
      const grades = [c.sagyeok.won.s.grade, c.sagyeok.hyung.s.grade, c.sagyeok.i.s.grade, c.sagyeok.jeong.s.grade];
      const gAvg = grades.reduce((a, g) => a + (GS[g] || 60), 0) / 4;
      /* 성씨와 이름 사이, 이름 안에서 자원오행이 상극이면 순위를 낮춘다 */
      const e0 = N.ELEM_OF[ctx.surnameHanja];
      const clash = (N.rel(e0, el1) === "clash" ? 12 : 0) + (N.rel(el1, el2) === "clash" ? 8 : 0);
      const total = Math.round(gAvg * 0.62 + Math.min(100, 42 + hit * 9) * 0.38) - clash;
      return { ...c, el1, el2, s1, s2, hit, hits, grades, total, surSt, e0, clash };
    }).filter(d => !skip[d.givenKo]);

    let pool = lack.length ? detail.filter(d => d.hit > 0) : detail.slice();
    if (!pool.length) pool = detail.slice();
    pool.sort((a, b) => b.total - a.total || b.score - a.score);
    const used = {}, out = [];
    const take = (minTotal) => {
      for (const d of pool) {
        if (out.length >= 3) return;
        if (used[d.givenKo[0]]) continue;
        if (minTotal && d.total < minTotal) continue;
        used[d.givenKo[0]] = 1; out.push(d);
      }
    };
    take(0);
    if (out.length < 3) {
      for (const d of pool) { if (out.length >= 3) break; if (out.indexOf(d) >= 0) continue; out.push(d); }
    }
    return { list: out, lack, rec, surSt };
  }

  function namingReport(ctx) {
    const pick = namingPick(ctx);
    if (pick.error) {
      return `${cardShell("naming", `<p class="pm-err">${esc(pick.error)}</p>`)}`;
    }
    const list = pick.list;
    const lack = pick.lack;
    const rec = pick.rec;
    const sur = ctx.sur;
    const lackTxt = lack.length ? lack.map(e => `${ELEM_KR[e]}(${e})`).join(" · ") : "";
    const counts = rec.saju ? rec.saju.counts : null;
    const cntMax = counts ? Math.max.apply(null, E.ELEMS.map(e => counts[e] || 0)) : 1;

    const head = lack.length
      ? `<p><b>${esc(sur)}씨에게 모자란 기운은 ${lackTxt}</b>입니다. 이 이름들은 그 기운을 한자(자원오행)와 소리(발음오행)로 실제 보태면서, 81수리 네 격에서 흉한 수가 나오지 않게 고른 조합입니다.</p>`
      : `<p><b>생년월일을 넣으면 부족한 오행까지 맞춰 드립니다.</b> 지금은 수리 4격과 발음·자원 오행의 흐름만으로 골랐습니다. 작명 탭에서 태어난 날짜를 넣고 다시 보시면 오행까지 맞춘 이름으로 바뀝니다.</p>`;

    return `
      <div class="pm-report" data-pm-report="naming">
        <div class="pm-rhead">
          <div>
            <div class="pm-kicker">복채로 열린 리포트</div>
            <div class="pm-rtitle">${esc(sur)}씨를 위한 이름 3선</div>
            <div class="pm-rsub">${rec.genderLabel} · ${lack.length ? "부족 오행 " + lackTxt : "오행 균형"} · ${list.length}선</div>
          </div>
          <button class="chip plain" data-pm-fold="naming">접기</button>
        </div>

        <div class="pm-sum">${head}
          ${counts ? `
          <div class="pm-oh">
            ${E.ELEMS.map(e => `<div class="pm-o1"><span>${ELEM_KR[e]} ${counts[e]}</span><i><b style="width:${Math.round((counts[e] || 0) / cntMax * 100)}%;background:${E.ELEM_COLOR[e]}"></b></i></div>`).join("")}
          </div>` : ""}
        </div>

        ${list.map((d, i) => {
          const e0 = d.e0;
          const chain = `${eKr(e0)}(${sur}) → ${eKr(d.el1)}(${d.givenKo[0]}) → ${eKr(d.el2)}(${d.givenKo[1]})`;
          const r1 = N.rel(e0, d.el1), r2 = N.rel(d.el1, d.el2);
          return `
          <div class="pm-name">
            <div class="pm-nhead">
              <div>
                <div class="pm-hanja">${esc(d.givenHanja)}</div>
                <div class="pm-kr">${esc(d.ko)}</div>
              </div>
              <div class="pm-nscore"><b>${d.total}</b><small>점</small><em>${i === 0 ? "가장 추천" : i === 1 ? "두 번째" : "세 번째"}</em></div>
            </div>
            <p class="pm-why">${esc(d.meaning)}</p>
            <p class="pm-why2">${chain} — ${relWord(r1)}·${relWord(r2)}의 흐름${d.hits.length ? `, 부족한 ${d.hits.map(h => ELEM_KR[h.e]).join("·")} 기운을 <b>${d.hits.map(h => h.at.join("·")).join(", ")}</b>에서 채웁니다` : ", 네 격이 고른 조합"}.</p>
            <div class="pm-grid4">
              ${["won", "hyung", "i", "jeong"].map(k => {
                const s = d.sagyeok[k];
                return `<div class="pm-g"><div class="pm-gk">${k === "won" ? "원격" : k === "hyung" ? "형격" : k === "i" ? "이격" : "정격"}</div>
                  <div class="pm-gv">${s.v}수</div><div class="pm-gg ${["대길", "길"].indexOf(s.s.grade) >= 0 ? "good" : s.s.grade === "반길" ? "mid" : "bad"}">${s.s.grade}</div></div>`;
              }).join("")}
            </div>
            <div class="pm-geach">
              ${["won", "hyung", "i", "jeong"].map(k => {
                const s = d.sagyeok[k];
                const key = k === "won" ? "원격" : k === "hyung" ? "형격" : k === "i" ? "이격" : "정격";
                return `<p><b>${key} ${s.v}수 · ${esc(s.s.name)}</b> — ${GE_INFO[key]}의 흐름이 ${gradeWord(s.s.grade)}. ${esc(s.s.mean)}</p>`;
              }).join("")}
            </div>
            <div class="pm-sound">
              <div class="pm-sk">발음 오행</div>
              <div class="pm-sv">${eKr(N.eumryeong(sur))}(${sur}) · ${eKr(d.s1)}(${d.givenKo[0]}) · ${eKr(d.s2)}(${d.givenKo[1]})</div>
            </div>
            <div class="pm-sound">
              <div class="pm-sk">부르는 결</div>
              <div class="pm-sv">${esc(d.givenKo)} — ${r2 === "clash" ? "끝소리가 살짝 눌리는 편이라, 다정하게 천천히 불러 주세요." : r2 === "gen" || r2 === "gen2" ? "앞소리가 뒷소리를 살려, 부를수록 기운이 이어집니다." : "무난하게 이어지는 소리입니다."}</div>
            </div>
          </div>`;
        }).join("")}

        <div class="pm-sec">
          <div class="pm-sechead"><b>세 이름 비교</b><small>수리 · 보완 오행</small></div>
          <div class="pm-cmp">
            <div class="pm-cmphead"><span>이름</span><span>4격</span><span>보완</span><span>점</span></div>
            ${list.map(d => `<div class="pm-cmprow">
              <span><b>${esc(d.givenKo)}</b><small>${esc(d.givenHanja)}</small></span>
              <span>${d.grades.map(g => g === "대길" || g === "길" ? "●" : g === "반길" ? "◐" : "○").join("")}</span>
              <span>${d.hits.length ? d.hits.map(h => ELEM_KR[h.e]).join("·") : "-"}</span>
              <span>${d.total}</span>
            </div>`).join("")}
            <p class="tiny" style="margin-top:8px">● 대길·길 · ◐ 반길 · ○ 흉 (흉이 하나라도 있으면 추천에서 뺐습니다)</p>
          </div>
        </div>

        <div class="pm-sec">
          <div class="pm-sechead"><b>이름을 부를 때</b><small>작은 팁</small></div>
          <ul class="pm-ul">
            <li>이름은 하루에 여러 번 불릴수록 그 소리의 기운이 자리를 잡습니다. 애칭을 만들 때도 첫소리보다 끝소리를 살려 주세요.</li>
            <li>${lack.length ? `부족한 ${lack.map(e => ELEM_KR[e]).join("·")} 기운은 이름만으로 다 채워지지 않습니다. ${ELEM_FIX[lack[0]].color} 계열의 물건, ${ELEM_FIX[lack[0]].food}을 곁들이면 좋습니다.` : "이름과 함께 쓰는 색·음식은 사주의 부족한 기운을 보고 고르면 더 좋습니다."}</li>
            <li>한자를 정할 때는 뜻이 아이에게 무겁지 않은지 한 번 더 보세요. 좋은 이름은 부르기 편하고 뜻이 따뜻한 이름입니다.</li>
          </ul>
        </div>

        ${rec.total ? `<p class="pm-fine">${nf(rec.total)}개의 조합 중에서 수리 4격과 오행을 통과한 이름을 골랐습니다. 성명학은 유파에 따라 해석이 달라질 수 있는 참고 콘텐츠입니다.</p>` : `<p class="pm-fine">성명학은 유파에 따라 해석이 달라질 수 있는 참고 콘텐츠입니다.</p>`}
      </div>`;
  }

  /* ============================================================
     궁합 리포트 — 2027 두 사람
     ============================================================ */
  function gungapSig(g) {
    const k = (p) => p && p.sa ? p.sa.pillars.day.s + "." + p.sa.pillars.day.b + p.sa.solar.y : (p ? p.name : "");
    return [k(g.a), k(g.b)].join("_");
  }

  function gungapReport(g) {
    const a = g.a || {}, b = g.b || {};
    const nmA = a.name || "첫 번째 사람", nmB = b.name || "두 번째 사람";
    const sa = a.sa, sb = b.sa;
    const Y = 2027;
    const ym = yearMonths(Y);

    /* 이름만 있는 경우 — 이름의 기운으로 12개월 */
    if (!sa || !sb) {
      const INIT = { "ㄱ": "木", "ㅋ": "木", "ㄴ": "火", "ㄷ": "火", "ㄹ": "火", "ㅌ": "火", "ㅁ": "土", "ㅂ": "土", "ㅍ": "土", "ㅅ": "金", "ㅈ": "金", "ㅊ": "金", "ㅇ": "水", "ㅎ": "水" };
      const INIT_LIST = ["ㄱ", "ㄲ", "ㄴ", "ㄷ", "ㄸ", "ㄹ", "ㅁ", "ㅂ", "ㅃ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅉ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];
      const first = (n) => {
        const code = String(n || "").charCodeAt(0) - 0xAC00;
        if (code < 0 || code > 11171) return "土";
        return INIT[INIT_LIST[Math.floor(code / 588)]] || "土";
      };
      const ea = first(String(nmA).replace(/\s/g, "")), eb = first(String(nmB).replace(/\s/g, ""));
      const rows = ym.months.map(m => {
        const ra = elemRel(ea, m.elemS), rb = elemRel(eb, m.elemS);
        const score = clamp(56 + (ra === "in" || ra === "out" ? 6 : ra === "money" ? 8 : 0) + (rb === "in" || rb === "out" ? 6 : rb === "money" ? 8 : 0) + jit(nmA + nmB + m.idx, 6), 40, 86);
        return { ...m, score };
      });
      const top = rows.slice().sort((x, y) => y.score - x.score).slice(0, 3);
      return `
        <div class="pm-report" data-pm-report="gungap">
          <div class="pm-rhead">
            <div>
              <div class="pm-kicker">복채로 열린 리포트</div>
              <div class="pm-rtitle">${esc(nmA)} · ${esc(nmB)}의 2027</div>
              <div class="pm-rsub">이름의 기운으로 본 12개월</div>
            </div>
            <button class="chip plain" data-pm-fold="gungap">접기</button>
          </div>
          <div class="pm-sum">
            <p><b>두 분의 생년월일이 없어</b> 이름의 첫소리 기운(${eKr(ea)}·${eKr(eb)})으로 2027년 달력을 만들었습니다. 궁합 방에서 생년월일을 넣고 다시 보시면 두 사람 각자의 사주 흐름까지 겹쳐 볼 수 있습니다.</p>
          </div>
          <div class="pm-sec">
            <div class="pm-sechead"><b>2027 두 사람의 달</b><small>이름 기준</small></div>
            <div class="pm-cal">
              ${rows.map(r => `<div class="pm-crow"><div class="pm-cm"><b>${r.start.m}월</b><small>${r.ganjiKr}</small></div>
                <div class="pm-cbars"><div class="pm-cb">${barHTML(r.score, "love")}<em>${r.score}</em></div></div></div>`).join("")}
            </div>
          </div>
          <div class="pm-sec">
            <div class="pm-sechead"><b>결정적 시기</b><small>이름 기준</small></div>
            <div class="pm-hl">
              ${top.map(r => `<div class="pm-hcard l"><div class="pm-hk">${r.start.m}월 · ${r.ganjiKr} <span>${period(r)}</span></div>
                <div class="pm-hv">${r.score}점</div><p>두 사람의 소리가 ${eKr(r.elemS)} 기운과 잘 어울리는 달입니다. 함께하는 계획을 이 달에 잡아 보세요.</p></div>`).join("")}
            </div>
          </div>
          <div class="pm-sec">
            <div class="pm-sechead"><b>갈등 처방전</b><small>이름의 소리</small></div>
            <ul class="pm-ul">
              <li>${eKr(ea)}과 ${eKr(eb)} — 두 사람의 첫소리가 ${ea === eb ? "같은 기운" : N.rel(ea, eb) === "clash" ? "서로를 누르는 상극" : "서로를 살리는 상생"}입니다. ${N.rel(ea, eb) === "clash" ? "한 사람이 결정을 서두르면 다른 사람은 물러섭니다. 결정은 하루를 두고 다시 이야기하세요." : "말의 속도만 맞춰도 훨씬 편안해집니다."}</li>
              <li>서운한 일은 그날 안에 '나는 ~하게 느꼈어'로만 말하기. 상대의 성격을 평가하는 말은 빼세요.</li>
              <li>큰 결정(이사·투자·이직)은 각자 세 문장으로 정리해 다음 날 비교하세요.</li>
              <li>함께 몸을 쓰는 시간(산책·장보기·요리)이 말로 푸는 시간보다 효과가 큽니다.</li>
            </ul>
          </div>
          <p class="pm-fine">이 리포트는 이름의 음령오행을 기준으로 계산한 참고 콘텐츠입니다. 생년월일을 넣으면 사주까지 반영한 리포트로 바뀝니다.</p>
        </div>`;
    }

    /* 둘 다 사주가 있는 경우 */
    const rows = ym.months.map(m => {
      const fa = monthProfile(sa, m, "ga" + gungapSig(g));
      const fb = monthProfile(sb, m, "gb" + gungapSig(g));
      const hA = branchRel(m.branch, sb.pillars.day.b);   // 이번 달이 상대(A)의 일지와 어떻게 만나는가
      const hB = branchRel(m.branch, sa.pillars.day.b);
      let pair = Math.round((fa.love + fb.love) / 2);
      if (hA === "hap") pair += 7; if (hB === "hap") pair += 7;
      if (hA === "chung") pair -= 11; if (hB === "chung") pair -= 11;
      if (fa.love >= 72 && fb.love >= 72) pair += 5;
      pair = clamp(pair + jit("pair" + gungapSig(g) + m.idx, 4), 28, 96);
      return { ...m, fa, fb, hA, hB, pair };
    });
    const pairWord = (v) => v >= 76 ? "함께 빛나는 달" : v >= 64 ? "무난한 달" : v >= 52 ? "엇갈리기 쉬운 달" : "부딪히기 쉬운 달";
    const pairShort = (v) => v >= 76 ? "함께 좋아요" : v >= 64 ? "무난" : v >= 52 ? "엇갈림" : "부딪힘";
    const tops = rows.slice().sort((x, y) => y.pair - x.pair).slice(0, 3);
    const lows = rows.slice().sort((x, y) => x.pair - y.pair).slice(0, 2);

    const ea = sa.dayMaster.elem, eb = sb.dayMaster.elem;
    const relAB = N.rel(ea, eb);
    const dmA = E.CHEONGAN_KR[sa.dayMaster.stem] + ELEM_KR[ea];
    const dmB = E.CHEONGAN_KR[sb.dayMaster.stem] + ELEM_KR[eb];
    const mediator = E.ELEMS[(E.ELEMS.indexOf(ea) + 1) % 5];
    const bridge = relAB === "clash" ? mediator : (ea === eb ? E.ELEMS[(E.ELEMS.indexOf(ea) + 1) % 5] : E.ELEMS[(E.ELEMS.indexOf(ea) + 2) % 5]);
    const bf = ELEM_FIX[bridge];
    const lowPart = g.parts ? g.parts.slice().sort((x, y) => x.v - y.v)[0] : null;
    const partAdvice = (n) => {
      const k = String(n || "");
      if (/끌림|기질/.test(k)) return "서로의 속도가 다릅니다. 약속 시간과 결정 속도를 맞추는 규칙 하나만 정해 두세요.";
      if (/대화/.test(k)) return "말의 온도가 다릅니다. 서운한 일은 그날 안에 사실만 말하고, 감정은 '나는 ~했다'로 전하세요.";
      if (/생활/.test(k)) return "생활 리듬(청소·수면·식사)에서 부딪힙니다. 역할을 나누고 기준을 종이에 적어 두세요.";
      if (/마음|재물|돈/.test(k)) return "돈 쓰는 기준이 다릅니다. 공동 지출은 한도와 기록 방식을 먼저 정하세요.";
      return "먼 미래의 그림이 서로 다릅니다. 1년 뒤 계획을 각자 세 문장으로 적어 비교해 보세요.";
    };

    return `
      <div class="pm-report" data-pm-report="gungap">
        <div class="pm-rhead">
          <div>
            <div class="pm-kicker">복채로 열린 리포트</div>
            <div class="pm-rtitle">${esc(nmA)} · ${esc(nmB)}의 2027</div>
            <div class="pm-rsub">정미년 · 결정적 시기와 갈등 처방전</div>
          </div>
          <button class="chip plain" data-pm-fold="gungap">접기</button>
        </div>

        <div class="pm-sum">
          <p>${esc(nmA)}은 <b>${dmA}</b>, ${esc(nmB)}은 <b>${dmB}</b>입니다. 두 사람의 일간은 ${relAB === "clash" ? "서로를 제어하는 상극" : relAB === "same" ? "같은 기운" : "서로를 살리는 상생"}의 관계입니다. ${esc(g.branchNote || "")}</p>
          <p>2027년 정미년은 두 사람 모두에게 ${tenGod(ym.yStem, sa.pillars.day.s)} · ${tenGod(ym.yStem, sb.pillars.day.s)}의 기운이 들어오는 해입니다. 한 사람의 사정이 아니라 <b>두 사람의 달력이 겹치는 자리</b>를 봤습니다.</p>
          <p class="tiny">${lowPart ? `영역별로는 '${lowPart.name}'이 ${lowPart.v}점으로 가장 낮습니다.` : ""} 아래 달력은 상대의 일지와 이번 달 지지가 만나는 방식(합·충)까지 반영했습니다.</p>
        </div>

        <div class="pm-sec">
          <div class="pm-sechead"><b>2027 두 사람의 달</b><small>겹쳐 본 흐름</small></div>
          <div class="pm-cal">
            ${rows.map(r => `
              <div class="pm-crow">
                <div class="pm-cm"><b>${r.start.m}월</b><small>${r.ganjiKr}</small></div>
                <div class="pm-cbars">
                  <div class="pm-cb">${barHTML(r.pair, "love")}<em>${r.pair}</em></div>
                </div>
                <div class="pm-cword">${pairShort(r.pair)}</div>
              </div>`).join("")}
          </div>
        </div>

        <div class="pm-sec">
          <div class="pm-sechead"><b>결정적 시기</b><small>먼저 손을 내밀 달</small></div>
          <div class="pm-hl">
            ${tops.map(r => `
              <div class="pm-hcard l">
                <div class="pm-hk">${r.start.m}월 · ${r.ganjiKr} <span>${period(r)}</span></div>
                <div class="pm-hv">${r.pair}점 · ${pairWord(r.pair)}</div>
                <p>${esc(nmA)} 인연 ${r.fa.love} · ${esc(nmB)} 인연 ${r.fb.love}. ${r.hA === "hap" || r.hB === "hap" ? "이번 달 지지가 상대의 일지와 합을 이뤄, 말이 잘 통하는 때입니다." : "두 사람의 흐름이 같이 올라오는 때입니다."} 함께하는 약속을 이 달에 잡아 보세요.</p>
              </div>`).join("")}
          </div>
        </div>

        <div class="pm-sec">
          <div class="pm-sechead"><b>부딪히기 쉬운 달</b><small>큰 이야기는 미루세요</small></div>
          <div class="pm-hl">
            ${lows.map(r => `
              <div class="pm-hcard n">
                <div class="pm-hk">${r.start.m}월 · ${r.ganjiKr} <span>${period(r)}</span></div>
                <div class="pm-hv">${r.pair}점</div>
                <p>${r.hA === "chung" || r.hB === "chung" ? "이번 달 지지가 한 사람의 일지와 충을 이룹니다. 사소한 말이 크게 들리니, 중요한 이야기는 다음 달로." : "두 사람의 온도 차가 커지는 때입니다. 각자의 시간을 존중해 주세요."}</p>
              </div>`).join("")}
          </div>
        </div>

        <div class="pm-sec">
          <div class="pm-sechead"><b>갈등 처방전</b><small>다섯 가지</small></div>
          <ol class="pm-ol">
            <li><b>${relAB === "clash" ? "결정을 나눠 하세요." : relAB === "same" ? "한 번씩 양보하세요." : "고마움을 소리 내어 말하세요."}</b>
              ${relAB === "clash" ? `${withGwa(ELEM_WORD[ea] || ELEM_KR[ea])} ${withEun(ELEM_WORD[eb] || ELEM_KR[eb])} 서로를 누르는 상극입니다. 큰 결정은 각자 정리해 하루를 두고 다시 이야기하면 부딪힘이 절반으로 줄어듭니다.` : relAB === "same" ? "같은 기운끼리 만나 힘이 배가되지만, 물러서지 않으면 부딪힙니다. '오늘은 네가 정해'를 번갈아 말해 보세요." : "한 사람이 다른 사람을 살리는 관계입니다. 그 살림이 당연해지지 않도록, 받은 것을 말로 돌려주세요."}</li>
            <li><b>${lowPart ? lowPart.name : "대화"}부터 손보세요.</b> ${lowPart ? partAdvice(lowPart.name) : "작은 서운함을 그때그때 꺼내는 편이 오래갑니다."}</li>
            <li><b>부딪히는 달을 미리 달력에 적어 두세요.</b> ${lows.map(r => r.start.m + "월").join("·")}에는 큰 결정과 오래된 이야기를 꺼내지 않는 것만으로도 관계가 편해집니다.</li>
            <li><b>${ELEM_KR[bridge]} 기운으로 사이를 풀어 보세요.</b> ${bf.color} 계열의 물건, ${bf.food}, ${bf.place} — 함께 이 기운을 곁에 두면 두 사람 사이의 통로가 넓어집니다.</li>
            <li><b>함께하는 날을 정해 두세요.</b> 매달 ${[6, 16, 26][hash(gungapSig(g)) % 3]}일처럼 숫자를 정해 두면, 바쁜 달에도 관계가 끊기지 않습니다.</li>
          </ol>
        </div>

        <div class="pm-sec">
          <div class="pm-sechead"><b>함께하면 좋은 것</b><small>2027년</small></div>
          <div class="pm-fix">
            <div><span class="pm-fk">색</span>${bf.color}</div>
            <div><span class="pm-fk">음식</span>${bf.food}</div>
            <div><span class="pm-fk">자리</span>${bf.place}</div>
            <div><span class="pm-fk">행동</span>${bf.act}</div>
          </div>
        </div>

        <p class="pm-fine">이 리포트는 두 사람의 사주와 2027년 절기 월운을 기기 안에서 계산한 참고 콘텐츠입니다. 관계를 단정하지 않습니다.</p>
      </div>`;
  }

  /* ============================================================
     잠금 카드 · 결제 시트
     ============================================================ */
  function cardShell(type, inner) {
    return `<div class="pm-slot" data-pm="${type}">${inner}</div>`;
  }

  function lockCard(type, onlineNote) {
    const p = PRODUCTS[type];
    const price = priceOf(type);
    return `
      <div class="pm-lock">
        <div class="pm-head">
          <span class="pm-lockicon" aria-hidden="true">🔒</span>
          <div class="pm-headtxt">
            <div class="pm-kicker">${esc(p.room)} · 복채 열람</div>
            <div class="pm-title">${esc(p.title)}</div>
            <div class="pm-sub">${esc(p.sub)}</div>
          </div>
        </div>
        <div class="pm-preview" aria-hidden="true">
          <span class="pm-pvtag">미리보기 · 예시</span>
          <div class="pm-blur">${p.preview.map(t => `<p>${esc(t)}</p>`).join("")}
            <p>${esc(p.bullets[0])}</p><p>${esc(p.bullets[2] || p.bullets[1])}</p></div>
          <div class="pm-fade"></div>
          <div class="pm-lockov"><span>🔒</span></div>
        </div>
        <ul class="pm-bullets">${p.bullets.map(b => `<li>${esc(b)}</li>`).join("")}</ul>
        ${onlineNote || ""}
        <button class="btn pm-cta" data-pm-pay="${type}">복채(결제) 후 열람하기 · ${nf(price)}원</button>
        <p class="pm-note">위의 무료 풀이는 그대로예요. 이 리포트만 복채로 열립니다.</p>
      </div>`;
  }

  function openPay(type, sig, onUnlocked) {
    const p = PRODUCTS[type];
    const price = priceOf(type);
    const url = payURL(type);
    const codes = codesOf(type);
    const codeMode = codes.length > 0;
    const card = `
      <div class="grabber"></div>
      <div class="pm-pay">
        <div class="pm-sheethead">
          <span class="pm-lockicon open" aria-hidden="true">🧧</span>
          <div>
            <div class="pm-kicker">복채로 여는 리포트</div>
            <div class="h-title">${esc(p.title)}</div>
            <div class="pm-prices">${nf(price)}원</div>
          </div>
        </div>
        <ul class="pm-bullets">${p.bullets.map(b => `<li>${esc(b)}</li>`).join("")}</ul>
        <div class="pm-stepbox">
          <div class="pm-step">
            <b>1</b>
            <div>
              <div class="pm-stept">카카오페이로 ${nf(price)}원 복채 보내기</div>
              <p class="tiny">보내실 때 금액을 ${nf(price)}원으로 맞춰 주세요.</p>
              <button class="btn sm" id="pmGo" ${url ? "" : "disabled"}>카카오페이 열기</button>
              ${url ? "" : `<p class="tiny">송금 링크를 준비 중이에요. ${esc(CFG.SUPPORT_EMAIL || "")} 으로 알려 주시면 바로 열어 드릴게요.</p>`}
            </div>
          </div>
          <div class="pm-step">
            <b>2</b>
            <div>
              <div class="pm-stept">${codeMode ? "열람 코드 입력" : "보낸 뒤 이 기기에서 열기"}</div>
              ${codeMode
          ? `<div class="pm-code"><input class="input" id="pmCode" inputmode="text" placeholder="열람 코드" maxlength="12"><button class="btn sm" id="pmCodeGo">열기</button></div>
                     <p class="tiny">복채를 확인한 뒤 보내 드린 코드를 넣어 주세요.</p>`
          : `<button class="btn soft sm" id="pmDone">복채 보냈어요 · 리포트 열기</button>`}
            </div>
          </div>
        </div>
        <p class="pm-note">이 마을은 서버 없이 기기 안에서만 계산합니다. 그래서 송금을 자동으로 확인하지 못하고, <b>보내 주신 마음을 믿고 바로 열어 드립니다.</b> ${esc(p.again || "")} 이 기기에서는 다시 보내지 않아도 계속 열람됩니다.</p>
        <p class="pm-note">송금이 어려우면 <a href="mailto:${esc(CFG.SUPPORT_EMAIL || "")}">${esc(CFG.SUPPORT_EMAIL || "")}</a> 으로 알려 주세요.</p>
        <button class="btn ghost sm" id="pmCancel" style="margin-top:10px">닫기</button>
      </div>`;

    const App = global.DalbitApp || {};
    if (App.openSheet) App.openSheet(card);
    else {
      $("#sheetBody").innerHTML = card;
      $("#overlay").classList.add("on");
    }
    const close = () => {
      if (App.closeSheet) App.closeSheet(); else $("#overlay").classList.remove("on");
      /* 닫힌 시트의 내용을 비운다 — 화면 읽기·소리 읽기가 지난 결제 시트를 읽지 않도록 */
      const sb = $("#sheetBody");
      if (sb && !$("#overlay").classList.contains("on")) sb.innerHTML = "";
    };
    const toast = (m) => { if (App.toast) App.toast(m, 3200); };

    const go = $("#pmGo");
    if (go) go.onclick = () => {
      if (!url) return;
      try {
        const w = window.open(url, "_blank", "noopener");
        if (!w) window.location.href = url;
      } catch (e) { window.location.href = url; }
      toast("카카오페이 창을 열었어요 · 복채 고맙습니다 🙏");
    };
    const done = $("#pmDone");
    if (done) done.onclick = () => {
      markOpen(type, sig, price);
      close();
      toast("복채 고맙습니다 · 리포트를 열었어요 🙏");
      if (onUnlocked) setTimeout(onUnlocked, 60);
    };
    const cg = $("#pmCodeGo");
    if (cg) cg.onclick = () => {
      const v = String(($("#pmCode") || {}).value || "").trim().toUpperCase();
      if (!v) { toast("열람 코드를 넣어 주세요"); return; }
      if (codes.map(c => String(c).toUpperCase()).indexOf(v) < 0) { toast("코드가 맞지 않아요 · 다시 확인해 주세요"); return; }
      markOpen(type, sig, price);
      close();
      toast("리포트를 열었어요 🙏");
      if (onUnlocked) setTimeout(onUnlocked, 60);
    };
    $("#pmCancel").onclick = close;
  }

  /* ============================================================
     바깥에서 쓰는 API
     ============================================================ */
  function slotOf(root, type) {
    return root ? root.querySelector('.pm-slot[data-pm="' + type + '"]') : null;
  }

  function renderSaju(s) {
    if (!s || s.error) return "";
    const sig = sajuSig(s);
    if (isOpen("saju", sig)) return cardShell("saju", sajuReport(s));
    return cardShell("saju", lockCard("saju"));
  }
  function renderNaming(ctx) {
    if (!ctx || !ctx.sur || !ctx.surnameHanja) return "";
    const sig = namingSig(ctx);
    if (isOpen("naming", sig)) return cardShell("naming", namingReport(ctx));
    return cardShell("naming", lockCard("naming", namingConds(ctx)));
  }
  function renderGungap(g) {
    if (!g || g.error) return "";
    const sig = gungapSig(g);
    if (isOpen("gungap", sig)) return cardShell("gungap", gungapReport(g));
    return cardShell("gungap", lockCard("gungap"));
  }

  /* 작명 카드에서 성별을 바꿀 수 있게 (이름 후보가 성별에 따라 완전히 다르다) */
  function namingConds(ctx) {
    const female = ctx.gender !== "male";
    return `
      <div class="pm-conds">
        <span class="pm-ck">성별</span>
        <button type="button" class="pm-cbtn ${female ? "on" : ""}" data-pm-gender="female">여성</button>
        <button type="button" class="pm-cbtn ${female ? "" : "on"}" data-pm-gender="male">남성</button>
        <span class="pm-cnote">${ctx.birth ? "생년월일 반영" : "생년월일 없이"}</span>
      </div>`;
  }

  /* 화면에 붙은 잠금 카드의 버튼을 연결한다 */
  function bind(root, type, data) {
    const slot = slotOf(root, type);
    if (!slot) return;
    const rerender = () => {
      const html = type === "saju" ? renderSaju(data) : type === "naming" ? renderNaming(data) : renderGungap(data);
      const wrap = document.createElement("div");
      wrap.innerHTML = html;
      const fresh = wrap.firstElementChild;
      if (fresh) {
        if (slot.parentNode) slot.parentNode.replaceChild(fresh, slot);
        bind(root, type, data);
      }
    };
    slot.querySelectorAll("[data-pm-pay]").forEach(btn => {
      btn.onclick = () => {
        const sig = type === "saju" ? sajuSig(data) : type === "naming" ? namingSig(data) : gungapSig(data);
        openPay(type, sig, () => {
          rerender();
          const el = slotOf(root, type) || slot;
          if (el && el.scrollIntoView) el.scrollIntoView({ block: "start" });
        });
      };
    });
    slot.querySelectorAll("[data-pm-fold]").forEach(btn => {
      btn.onclick = () => {
        const rep = slot.querySelector(".pm-report");
        if (!rep) return;
        rep.classList.toggle("folded");
        btn.textContent = rep.classList.contains("folded") ? "펼치기" : "접기";
      };
    });
    slot.querySelectorAll("[data-pm-gender]").forEach(btn => {
      btn.onclick = () => {
        data.gender = btn.dataset.pmGender;
        rerender();
      };
    });
  }

  global.DalbitPremium = {
    PRODUCTS, priceOf, isOpen, markOpen, count: () => Object.keys(store()).length,
    saju: renderSaju, naming: renderNaming, gungap: renderGungap,
    bind, yearMonths, monthProfile,
    _sajuReport: sajuReport, _namingReport: namingReport, _gungapReport: gungapReport,
    _namingPick: namingPick
  };
})(typeof window !== "undefined" ? window : globalThis);
