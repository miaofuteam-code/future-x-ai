package com.miaofuteam.futurexai;

import android.app.Activity;
import android.content.Intent;
import android.content.ActivityNotFoundException;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.speech.RecognizerIntent;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewFeature;

import org.json.JSONObject;

import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Locale;

public final class MainActivity extends Activity {
    private static final int CHOOSE_FILE = 100, SAVE_FILE = 101, SPEAK_INPUT = 102;
    private static final int MAX_EXPORT_BYTES = 1024 * 1024;
    private WebView web;
    private FrameLayout root;
    private ProgressBar progress;
    private LinearLayout errorPanel;
    private ValueCallback<Uri[]> pendingFile;
    private byte[] pendingExport;
    private boolean voicePending;
    private TextToSpeech tts;
    private boolean ttsReady;
    private String activeSpeechId;
    private long speechSeq;
    private Membership membership;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(7, 17, 31));
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                android.graphics.Insets ime = insets.getInsets(WindowInsets.Type.ime());
                v.setPadding(bars.left, bars.top, bars.right, Math.max(bars.bottom, ime.bottom));
            } else {
                v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            }
            return insets;
        });
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(7,17,31));
        root.addView(web, new FrameLayout.LayoutParams(-1,-1));
        progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progress.setMax(100);
        FrameLayout.LayoutParams bar = new FrameLayout.LayoutParams(-1, dp(3), Gravity.TOP);
        root.addView(progress, bar);
        createErrorPanel();
        setContentView(root);
        membership = new Membership(this, this::emitMembership);
        configureWebView();
        tts = new TextToSpeech(this, status -> {
            ttsReady = status == TextToSpeech.SUCCESS;
            if (BuildConfig.PILOT_FEATURES && ttsReady && tts != null) {
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override public void onStart(String id) { speechEvent(id,"speaking",""); }
                    @Override public void onDone(String id) { speechEvent(id,"idle",""); }
                    @Override public void onError(String id) { speechEvent(id,"error","語音朗讀未完成"); }
                    @Override public void onError(String id,int errorCode) { onError(id); }
                    @Override public void onStop(String id,boolean interrupted) { speechEvent(id,"idle",""); }
                });
            }
        });
        loadHome();
    }

    private int dp(int value) { return Math.round(value * getResources().getDisplayMetrics().density); }

    private void createErrorPanel() {
        errorPanel = new LinearLayout(this);
        errorPanel.setOrientation(LinearLayout.VERTICAL);
        errorPanel.setGravity(Gravity.CENTER);
        errorPanel.setPadding(dp(24),dp(24),dp(24),dp(24));
        errorPanel.setBackgroundColor(Color.rgb(7,17,31));
        TextView title = new TextView(this);
        title.setText("FUTURE X AI");
        title.setTextSize(24);
        title.setTextColor(Color.rgb(83,232,255));
        errorPanel.addView(title);
        TextView detail = new TextView(this);
        detail.setText("暂时无法连接。请确认网络正常后重试。\nUnable to connect. Please check your network.");
        detail.setGravity(Gravity.CENTER);
        detail.setTextColor(Color.WHITE);
        detail.setPadding(0,dp(16),0,dp(16));
        errorPanel.addView(detail);
        Button button = new Button(this);
        button.setText("重新连接 / Retry");
        button.setOnClickListener(v -> loadHome());
        errorPanel.addView(button);
        errorPanel.setVisibility(View.GONE);
        root.addView(errorPanel,new FrameLayout.LayoutParams(-1,-1));
    }

    private void loadHome() {
        errorPanel.setVisibility(View.GONE);
        progress.setVisibility(View.VISIBLE);
        web.loadUrl(NavigationPolicy.HOME);
    }

    private void showError() {
        progress.setVisibility(View.GONE);
        errorPanel.setVisibility(View.VISIBLE);
    }

    @SuppressWarnings("SetJavaScriptEnabled")
    private void configureWebView() {
        WebView.setWebContentsDebuggingEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true); // user-selected SAF documents
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setSupportMultipleWindows(false);
        s.setGeolocationEnabled(false);
        s.setSafeBrowsingEnabled(true);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        final WebViewAssetLoader loader=new WebViewAssetLoader.Builder().addPathHandler("/assets/",new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req){return loader.shouldInterceptRequest(req.getUrl());}
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !NavigationPolicy.isTrustedPage(request.getUrl().toString());
            }
            @Override public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                if (!NavigationPolicy.isTrustedPage(url)) {
                    view.stopLoading();
                    showError();
                    return;
                }
                progress.setVisibility(View.VISIBLE);
            }
            @Override public void onPageFinished(WebView view, String url) {
                progress.setVisibility(View.GONE);
            }
            @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError err) {
                if (request.isForMainFrame()) showError();
            }
            @Override public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse err) {
                if (request.isForMainFrame()) showError();
            }
            // Default SSL error handling cancels invalid certificates. Never bypass.
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onProgressChanged(WebView view, int value) {
                progress.setProgress(value);
                if (value == 100) progress.setVisibility(View.GONE);
            }
            @Override public void onPermissionRequest(PermissionRequest request) { request.deny(); }
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (!NavigationPolicy.isTrustedPage(web.getUrl())) {
                    callback.onReceiveValue(null);
                    return true;
                }
                if (pendingFile != null) pendingFile.onReceiveValue(null);
                pendingFile = callback;
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");
                boolean imageOnly = false;
                for (String type : params.getAcceptTypes()) if (type != null && type.startsWith("image/")) imageOnly = true;
                String[] types = imageOnly
                    ? new String[]{"image/jpeg","image/png","image/webp"}
                    : new String[]{"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","text/csv","text/tab-separated-values","text/plain","application/octet-stream"};
                if (NavigationPolicy.isFinancePage(web.getUrl())) types = new String[]{"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","text/csv","text/tab-separated-values","text/plain","application/octet-stream","application/zip"};
                if (!NavigationPolicy.isFinancePage(web.getUrl())) intent.putExtra(Intent.EXTRA_MIME_TYPES, types);
                try { startActivityForResult(intent, CHOOSE_FILE); }
                catch (ActivityNotFoundException e) { pendingFile.onReceiveValue(null); pendingFile = null; toast("未找到文件选择器 / No file picker"); }
                return true;
            }
        });
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(web, "FutureXNative",
                Collections.singleton(NavigationPolicy.ORIGIN),
                (view, message, origin, isMainFrame, reply) -> {
                    if (!isMainFrame || !NavigationPolicy.isTrustedOrigin(origin.toString()) ||
                            !NavigationPolicy.isTrustedPage(view.getUrl())) return;
                    handleNative(message.getData());
                });
        }
    }

    private void handleNative(String payload) {
        if (payload == null || payload.length() > 12 * 1024 * 1024) return;
        try {
            JSONObject data = new JSONObject(payload);
            switch (data.optString("action")) {
                case "membership": if (NavigationPolicy.HOME.equals(web.getUrl())) membership.action(data.optString("command")); break;
                case "saveFinance": if (NavigationPolicy.isFinancePage(web.getUrl())) saveFinance(data); break;
                case "save": if (NavigationPolicy.HOME.equals(web.getUrl())) saveReport(data); break;
                case "voice": voiceInput(data.optString("lang","zh-CN")); break;
                case "speak": speak(data.optString("text"),data.optString("lang","zh-CN")); break;
                case "stopSpeech": if(BuildConfig.PILOT_FEATURES && NavigationPolicy.HOME.equals(web.getUrl())) stopSpeech(); break;
                default: break;
            }
        } catch (Exception e) { toast("请求格式无效 / Invalid request"); }
    }

    private void emitMembership(JSONObject data) {
        if(web==null) return;
        if("deleted".equals(data.optString("type"))){
            // Deletion may finish after the user navigated to another bundled page.
            pendingExport=null;
            if(pendingFile!=null){pendingFile.onReceiveValue(null);pendingFile=null;}
            if(tts!=null){activeSpeechId=null;tts.stop();}
            android.webkit.WebStorage.getInstance().deleteAllData();
            web.clearCache(true);
            if(NavigationPolicy.isTrustedPage(web.getUrl())){
                web.evaluateJavascript("(function(){try{localStorage.clear();sessionStorage.clear();return true;}catch(e){return false;}})()", result->{
                    if(isFinishing()||isDestroyed())return;
                    loadHome();web.clearHistory();
                    String message=data.optString("value")+("true".equals(result)?"":"\n本机清除未确认，请在 Android 设置中清除应用数据。");
                    new android.app.AlertDialog.Builder(this).setTitle("账户删除 / Account deletion").setMessage(message).setPositiveButton("关闭",null).show();
                });
            }else{loadHome();toast(data.optString("value")+"：请在 Android 设置中确认清除本机资料。");}
            return;
        }
        if(!NavigationPolicy.HOME.equals(web.getUrl())) return;
        web.evaluateJavascript("window.dispatchEvent(new CustomEvent('futurex-membership',{detail:JSON.parse("+JSONObject.quote(data.toString())+")}));",null);
    }

    private void saveReport(JSONObject data) {
        String name = data.optString("name");
        String type = data.optString("type");
        if (!NavigationPolicy.isSafeExportName(name) || !(type.equals("text/plain") || type.equals("text/csv"))) {
            toast("不支持此文件类型 / Unsupported export"); return;
        }
        byte[] bytes = data.optString("content").getBytes(StandardCharsets.UTF_8);
        if (bytes.length == 0 || bytes.length > MAX_EXPORT_BYTES || pendingExport != null) {
            toast("文件过大或正在保存 / Invalid export"); return;
        }
        pendingExport = bytes;
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(type);
        intent.putExtra(Intent.EXTRA_TITLE,name);
        try { startActivityForResult(intent,SAVE_FILE); }
        catch (ActivityNotFoundException e) { pendingExport = null; toast("未找到保存工具 / No document provider"); }
    }

    private void saveFinance(JSONObject data) {
        String name=data.optString("name");
        if (!NavigationPolicy.isSafeFinanceExportName(name) || pendingExport!=null) {toast("Invalid export / 导出无效");return;}
        String raw=data.optString("base64");
        if(raw.length()>11*1024*1024){toast("Export too large / 文件过大");return;}
        byte[] bytes;
        try{bytes=android.util.Base64.decode(raw,android.util.Base64.NO_WRAP);}catch(IllegalArgumentException e){toast("Invalid export");return;}
        if(bytes.length==0||bytes.length>8*1024*1024){toast("Export too large / 文件过大");return;}
        String type=name.endsWith(".xlsx")?"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":name.endsWith(".csv")?"text/csv":"application/octet-stream";
        pendingExport=bytes;
        Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);intent.setType(type);intent.putExtra(Intent.EXTRA_TITLE,name);
        try{startActivityForResult(intent,SAVE_FILE);}catch(ActivityNotFoundException e){pendingExport=null;toast("No document provider");}
    }

    private String voiceLanguage(String lang) {
        switch (lang) { case "zh-CN": case "zh-TW": case "en-US": case "ms-MY": case "km-KH": return lang; default: return "zh-CN"; }
    }

    private void voiceInput(String lang) {
        if (voicePending) return;
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE,voiceLanguage(lang));
        intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS,1);
        intent.putExtra(RecognizerIntent.EXTRA_PROMPT,"FUTURE X AI");
        try { voicePending=true; startActivityForResult(intent,SPEAK_INPUT); if(BuildConfig.PILOT_FEATURES) emitSpeech("listening",""); }
        catch (ActivityNotFoundException e) { voicePending=false; if(BuildConfig.PILOT_FEATURES) emitSpeech("error","裝置未提供語音辨識"); emitVoice("","设备未提供语音识别，请使用输入法"); }
    }

    private void speak(String text,String language) {
        if (!ttsReady || tts == null) { if(BuildConfig.PILOT_FEATURES) emitSpeech("error","語音引擎尚未準備好"); else toast("语音引擎尚未准备好"); return; }
        if (text.isEmpty() || text.length() > 4000) { if(BuildConfig.PILOT_FEATURES) emitSpeech("error","朗讀內容為空或過長"); else toast("朗读内容为空或过长"); return; }
        int available = tts.setLanguage(Locale.forLanguageTag(voiceLanguage(language)));
        if (available == TextToSpeech.LANG_MISSING_DATA || available == TextToSpeech.LANG_NOT_SUPPORTED) {
            if(BuildConfig.PILOT_FEATURES) emitSpeech("error","裝置不支援此朗讀語言"); else toast("设备不支持该朗读语言"); return;
        }
        if(!BuildConfig.PILOT_FEATURES) { tts.speak(text,TextToSpeech.QUEUE_FLUSH,null,"future-x-response"); return; }
        // Progress is driven by the OS callback, never a synthetic speaking timer.
        String id="luna-"+(++speechSeq);activeSpeechId=id;emitSpeech("preparing","");
        if(tts.speak(text,TextToSpeech.QUEUE_FLUSH,null,id)==TextToSpeech.ERROR){activeSpeechId=null;emitSpeech("error","無法開始朗讀");}
    }

    private void stopSpeech() {
        activeSpeechId=null;if(tts!=null)tts.stop();emitSpeech("idle","");
    }
    private void speechEvent(String id,String state,String error) {
        runOnUiThread(()->{if(id==null||!id.equals(activeSpeechId))return;if(!"speaking".equals(state))activeSpeechId=null;emitSpeech(state,error);});
    }
    private void emitSpeech(String state,String error) {
        if(!BuildConfig.PILOT_FEATURES||web==null||!NavigationPolicy.HOME.equals(web.getUrl())||isFinishing()||isDestroyed())return;
        try {JSONObject d=new JSONObject();d.put("action","speech");d.put("state",state);d.put("error",error);
            web.evaluateJavascript("window.dispatchEvent(new CustomEvent('futurex-native',{detail:JSON.parse("+JSONObject.quote(d.toString())+")}));",null);
        } catch(Exception ignored) { }
    }

    private void emitVoice(String text, String error) {
        if (web == null || !NavigationPolicy.isTrustedPage(web.getUrl())) return;
        try {
            JSONObject data = new JSONObject();
            data.put("action","voice");
            data.put("text",text);
            data.put("error",error);
            web.evaluateJavascript("window.dispatchEvent(new CustomEvent('futurex-native',{detail:JSON.parse("+
                JSONObject.quote(data.toString())+")}));",null);
        } catch (Exception ignored) { }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request,result,data);
        if (request == CHOOSE_FILE && pendingFile != null) {
            Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
            ValueCallback<Uri[]> callback = pendingFile;
            pendingFile = null;
            callback.onReceiveValue(uri != null && "content".equals(uri.getScheme()) ? new Uri[]{uri} : null);
        } else if (request == SAVE_FILE) {
            byte[] bytes = pendingExport;
            pendingExport = null;
            Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
            if (bytes != null && uri != null && "content".equals(uri.getScheme())) {
                try (OutputStream stream = getContentResolver().openOutputStream(uri)) {
                    if (stream == null) throw new IllegalStateException("No stream");
                    stream.write(bytes);
                    toast("报告保存成功 / Saved");
                } catch (Exception e) { toast("保存失败 / Could not save"); }
            }
        } else if (request == SPEAK_INPUT) {
            voicePending = false;
            if(BuildConfig.PILOT_FEATURES)emitSpeech("idle","");
            ArrayList<String> results = result == RESULT_OK && data != null ? data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS) : null;
            if (results != null && !results.isEmpty()) emitVoice(results.get(0),"");
            else emitVoice("","语音识别已取消或未返回结果");
        }
    }

    private void toast(String value) { Toast.makeText(this,value,Toast.LENGTH_SHORT).show(); }

    @Override public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        if (membership != null) membership.close();
        if (pendingFile != null) { pendingFile.onReceiveValue(null); pendingFile=null; }
        pendingExport=null;
        if (tts != null) { tts.stop(); tts.shutdown(); }
        if (web != null) { root.removeView(web); web.destroy(); web=null; }
        super.onDestroy();
    }
}
