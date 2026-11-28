package com.dalbitstudio.village;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.ProgressBar;
import android.widget.Toast;

/**
 * 달빛 운세 마을 — 웹 앱(https://sinseon17.github.io/dalbit-village/)을 감싸는 안드로이드 앱.
 *
 * - 마을 화면은 항상 최신 웹 버전을 불러온다(사이트를 고치면 앱도 그대로 최신).
 * - 인터넷이 없거나 페이지를 못 열면 안내 화면과 '다시 열기' 버튼을 보여 준다.
 * - 카카오페이 복채 링크처럼 마을 바깥 주소는 기본 브라우저/해당 앱으로 넘긴다.
 */
public class MainActivity extends Activity {

    private static final String START_URL = "https://sinseon17.github.io/dalbit-village/";
    private static final String SITE_HOST = "sinseon17.github.io";
    private static final String SITE_PATH = "/dalbit-village";
    private static final long BACK_EXIT_INTERVAL_MS = 2000L;

    private WebView webView;
    private View splashPanel;
    private View errorPanel;
    private ProgressBar progressBar;
    private boolean pageLoaded = false;
    private long lastBackPressedAt = 0L;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        View root = findViewById(R.id.root);
        applySystemBarPadding(root);
        setLightSystemBars();

        webView = findViewById(R.id.webview);
        splashPanel = findViewById(R.id.splash);
        errorPanel = findViewById(R.id.errorPanel);
        progressBar = findViewById(R.id.progress);

        findViewById(R.id.retry).setOnClickListener(v -> openVillage());

        configureWebView();
        openVillage();
    }

    /* ------------------------------------------------------------------
       마을 열기 / 오류 화면
       ------------------------------------------------------------------ */

    private void openVillage() {
        pageLoaded = false;
        errorPanel.setVisibility(View.GONE);
        splashPanel.setVisibility(View.VISIBLE);
        progressBar.setProgress(0);
        webView.setVisibility(View.INVISIBLE);

        if (!isOnline()) {
            showError();
            return;
        }
        webView.loadUrl(START_URL);
    }

    private void showLoadedPage() {
        pageLoaded = true;
        splashPanel.setVisibility(View.GONE);
        errorPanel.setVisibility(View.GONE);
        webView.setVisibility(View.VISIBLE);
    }

    private void showError() {
        splashPanel.setVisibility(View.GONE);
        webView.setVisibility(View.INVISIBLE);
        errorPanel.setVisibility(View.VISIBLE);
    }

    private boolean isOnline() {
        try {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) return true;
            NetworkInfo info = cm.getActiveNetworkInfo();
            return info != null && info.isConnected();
        } catch (Exception e) {
            return true; // 확인할 수 없으면 그냥 시도한다
        }
    }

    /* ------------------------------------------------------------------
       WebView 설정
       ------------------------------------------------------------------ */

    @SuppressLint("SetJavaScriptEnabled")
    private void configureWebView() {
        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        // 브라우저와 같게: 소리는 첫 터치 뒤에 시작한다(앱을 켜자마자 소리가 나지 않게)
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        String ua = s.getUserAgentString();
        if (ua != null && !ua.contains("DalbitVillageApp")) {
            s.setUserAgentString(ua + " DalbitVillageApp/" + getString(R.string.app_version_name));
        }

        webView.setBackgroundColor(Color.parseColor("#FFFAF0"));
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setVerticalScrollBarEnabled(false);
        webView.setHorizontalScrollBarEnabled(false);
        webView.setWebContentsDebuggingEnabled(false);

        webView.setWebViewClient(new WebViewClient() {

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (isSiteUrl(uri)) return false;
                openOutside(uri);
                return true;
            }

            @SuppressWarnings("deprecation")
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                Uri uri = Uri.parse(url);
                if (isSiteUrl(uri)) return false;
                openOutside(uri);
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (!pageLoaded) showLoadedPage();
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) showError();
            }

            @SuppressWarnings("deprecation")
            @Override
            public void onReceivedError(WebView view, int errorCode, String description, String failingUrl) {
                showError();
            }
        });

        webView.setWebChromeClient(new android.webkit.WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                if (progressBar != null) {
                    progressBar.setProgress(newProgress);
                }
                if (newProgress >= 100 && !pageLoaded) {
                    showLoadedPage();
                }
            }

            @Override
            public boolean onCreateWindow(WebView view, boolean isDialog, boolean isUserGesture,
                                          android.os.Message resultMsg) {
                // target=_blank 창은 앱 안에서 띄우지 않고 바깥 브라우저/앱으로 넘긴다.
                // (사이트는 팝업이 막히면 현재 창에서 주소로 이동하므로 아래 클라이언트가 받는다.)
                return false;
            }
        });
    }

    private boolean isSiteUrl(Uri uri) {
        if (uri == null) return false;
        String scheme = uri.getScheme();
        if (scheme == null) return false;
        if (!"https".equalsIgnoreCase(scheme) && !"http".equalsIgnoreCase(scheme)) return false;
        String host = uri.getHost();
        if (host == null || !SITE_HOST.equalsIgnoreCase(host)) return false;
        String path = uri.getPath();
        return path == null || path.startsWith(SITE_PATH);
    }

    /** 마을 바깥 링크(카카오페이·카카오톡·전화·메일 등)는 안드로이드 기본 앱으로 넘긴다. */
    private void openOutside(Uri uri) {
        if (uri == null) return;
        String scheme = uri.getScheme();
        try {
            if ("intent".equalsIgnoreCase(scheme)) {
                Intent intent = Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME);
                intent.addCategory(Intent.CATEGORY_BROWSABLE);
                startActivity(intent);
                return;
            }
            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
            intent.addCategory(Intent.CATEGORY_BROWSABLE);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
        } catch (ActivityNotFoundException | SecurityException e) {
            Toast.makeText(this, R.string.no_app_for_link, Toast.LENGTH_SHORT).show();
        } catch (Exception e) {
            Toast.makeText(this, R.string.no_app_for_link, Toast.LENGTH_SHORT).show();
        }
    }

    /* ------------------------------------------------------------------
       화면 가장자리(상태바·내비게이션바) 처리
       ------------------------------------------------------------------ */

    private void applySystemBarPadding(View root) {
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            int left = 0, top = 0, right = 0, bottom = 0;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                android.graphics.Insets bars = insets.getInsets(
                        WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                left = bars.left;
                top = bars.top;
                right = bars.right;
                bottom = bars.bottom;
            } else {
                left = insets.getSystemWindowInsetLeft();
                top = insets.getSystemWindowInsetTop();
                right = insets.getSystemWindowInsetRight();
                bottom = insets.getSystemWindowInsetBottom();
            }
            v.setPadding(left, top, right, bottom);
            return insets;
        });
    }

    private void setLightSystemBars() {
        Window window = getWindow();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController controller = window.getInsetsController();
            if (controller != null) {
                controller.setSystemBarsAppearance(
                        WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                                | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS,
                        WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                                | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS);
            }
        } else {
            int flags = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            }
            window.getDecorView().setSystemUiVisibility(flags);
        }
    }

    /* ------------------------------------------------------------------
       뒤로 가기 · 생명주기
       ------------------------------------------------------------------ */

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
            return;
        }
        long now = System.currentTimeMillis();
        if (now - lastBackPressedAt < BACK_EXIT_INTERVAL_MS) {
            super.onBackPressed();
            return;
        }
        lastBackPressedAt = now;
        Toast.makeText(this, R.string.exit_hint, Toast.LENGTH_SHORT).show();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) webView.onResume();
    }

    @Override
    protected void onPause() {
        if (webView != null) webView.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            ViewGroup parent = (ViewGroup) webView.getParent();
            if (parent != null) parent.removeView(webView);
            webView.stopLoading();
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
