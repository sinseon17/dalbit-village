# 달빛 운세 마을 — 안드로이드 앱 (Google Play 스토어용)

`https://sinseon17.github.io/dalbit-village/` 마을을 그대로 담은 안드로이드 앱입니다.
앱은 항상 **최신 웹 버전**을 불러오므로, 사이트를 고치면 앱도 다음 실행 때 바로 최신이 됩니다.

| 항목 | 값 |
|---|---|
| 패키지명 | `com.dalbitstudio.village` |
| 앱 이름 | 달빛 운세 마을 |
| 버전 | 1.0.0 (versionCode 1) |
| minSdk / targetSdk | 24 / 36 |
| 빌드 도구 | Gradle 8.14.3, Android Gradle Plugin 8.13.2, JDK 17 |
| 서명 | 릴리스 키스토어(JKS) — 환경변수로만 받음 |

## 빌드 방법

### 1) GitHub Actions (권장)
저장소 **Actions → Build Play Store AAB → Run workflow** 를 누르면
`dalbit-village-release-aab` 아티팩트로 `app-release.aab` 가 만들어집니다.
`versionCode` / `versionName` 은 실행할 때 입력값으로 바꿀 수 있습니다(업로드할 때마다 versionCode +1).

필요한 저장소 Secrets (Settings → Secrets and variables → Actions):

| Secret | 값 |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | `dalbit-release.jks` 를 `base64 -w0` 한 문자열 |
| `ANDROID_KEYSTORE_PASSWORD` | 키스토어 비밀번호 |
| `ANDROID_KEY_ALIAS` | `dalbit` |
| `ANDROID_KEY_PASSWORD` | 키 비밀번호(키스토어와 같음) |

### 2) 내 컴퓨터에서
```bash
cd android
export ANDROID_KEYSTORE_PATH=/경로/dalbit-release.jks
export ANDROID_KEYSTORE_PASSWORD=...
export ANDROID_KEY_ALIAS=dalbit
export ANDROID_KEY_PASSWORD=...
./gradlew bundleRelease
# 결과: android/app/build/outputs/bundle/release/app-release.aab
```

## 구조

```
android/
├─ app/src/main/java/com/dalbitstudio/village/MainActivity.java   앱 화면(WebView)
├─ app/src/main/res/…            아이콘·스플래시·문구
├─ app/build.gradle              패키지명·버전·서명 설정
└─ gradlew, gradle/              Gradle 래퍼 (버전 고정)
```

## 동작

- 마을을 불러오는 동안 스플래시(아이콘 + 진행 막대)를 보여 줍니다.
- 인터넷이 없거나 페이지를 못 열면 안내 화면과 **다시 열기** 버튼이 나옵니다.
- 카카오페이 복채 링크·카카오톡·전화·메일 등 마을 바깥 링크는 기본 브라우저/해당 앱으로 넘깁니다.
- 뒤로 가기: 마을 안에서 이전 화면으로, 첫 화면에서는 한 번 더 누르면 앱이 닫힙니다.
