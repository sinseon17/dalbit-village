# 달빛 운세 마을 (dalbit-village)

3D 클레이 마을을 걸어 다니며 오늘의 운세·사주·타로·궁합·작명·꿈풀이·명상과
마당 놀이(복주머니·엽전 점·소원풍등·연못 동전·행운의 나무)를 즐기는 웹 앱입니다.

- 라이브: https://sinseon17.github.io/dalbit-village/
- 만든 곳: 달빛 스튜디오

## 전부 무료 (2026-12-03 개편)

기본 풀이(오늘의 운세·12띠·타로 1~3장·사주 8챕터·이름 풀이·궁합·꿈풀이·명상)는 물론,
결과 아래의 **정밀 리포트까지 결제·신청·잠금 없이 처음부터 모두 열립니다.**

| 방 | 리포트 |
|---|---|
| 사주팔자 전각 | 2027년 정미년 월별 정밀 운세 · 재물/인연 타이밍 (12개월) |
| 작명소 · 이름풀이 | 부족한 오행을 채우는 맞춤 추천 이름 3선 & 상세 획수 풀이 |
| 궁합 정원 | 2027년 두 사람의 결정적 시기 & 갈등 처방전 |

- 카카오페이 송금·복채·후원, 하단 독의 `📝 신청` 탭, 사주 방의 PDF 신청 배너는 **모두 제거**했습니다.
- 계산은 전부 `assets/js/premium.js` 안에서 기기 안으로만 이루어지며, 잠금 해제 기록(localStorage)도 더 이상 쓰지 않습니다.
- 예전 직행 링크 `https://sinseon17.github.io/dalbit-village/#apply` (`?tab=apply` · `?page=apply`)로 들어오면
  주소를 지우고 3D 마을(전부 무료) 화면을 그대로 보여 줍니다. `apply-ok.html`은 마을로 안내하는 페이지만 남겼습니다.

## 안드로이드 앱 (Google Play)

- 앱 소스: [`android/`](./android) — 패키지명 `com.dalbitstudio.village`, 버전 1.0.0(1)
- 빌드: GitHub Actions 워크플로 **Build Play Store AAB** (수동 실행) → `app-release.aab` 아티팩트
- 자세한 안내: [android/README.md](./android/README.md)
- 서명키(키스토어)는 저장소에 넣지 않습니다. GitHub Secrets 로만 전달합니다.
- 앱은 WebView로 위 라이브 주소를 그대로 불러오므로, 웹을 배포하면 앱에도 자동 반영됩니다.

## 배포

GitHub Pages 는 **`gh-pages` 브랜치(root)** 를 서비스합니다.
`main` 에서 작업한 뒤 웹 파일만 `gh-pages` 로 옮겨 커밋·푸시합니다.
