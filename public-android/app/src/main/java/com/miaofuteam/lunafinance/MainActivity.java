package com.miaofuteam.lunafinance;

import android.app.Activity;
import android.content.Intent;
import android.content.ActivityNotFoundException;
import android.net.Uri;
import android.os.Bundle;
import android.os.Build;
import android.graphics.Color;
import android.view.WindowInsets;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Toast;
import androidx.webkit.*;
import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.io.OutputStream;
import java.util.Collections;

public final class MainActivity extends Activity {
 private static final String ORIGIN="https://appassets.androidplatform.net";
 private static final String HOME=ORIGIN+"/assets/index.html", FINANCE=ORIGIN+"/assets/finance-dual.html", FINANCE_EN=ORIGIN+"/assets/finance-dual-en.html", PRIVACY=ORIGIN+"/assets/privacy.html";
 private static final int OPEN=100, SAVE=101;
 private WebView web;
 private FrameLayout root;
 private ValueCallback<Uri[]> pendingFile;
 private byte[] pendingExport;
 private boolean financePage(String u){return FINANCE.equals(u)||FINANCE_EN.equals(u);}
 private boolean trustedPage(String u){return HOME.equals(u)||financePage(u)||PRIVACY.equals(u);}
 private static boolean trustedAsset(Uri u){
  if (!"https".equals(u.getScheme()) || !"appassets.androidplatform.net".equals(u.getHost()) || u.getPort()!=-1 || u.getUserInfo()!=null || u.getFragment()!=null)return false;
  String p=u.getPath();
  return p!=null && p.matches("/assets/(index\\.html|privacy\\.html|finance-dual\\.html|finance-dual-en\\.html|finance-dual\\.css|finance-dual\\.js|finance-dual-ui\\.js|finance-xlsx\\.js|finance-vault\\.js|finance-insights\\.js|home\\.css|luna-brand\\.svg)");
 }
 @SuppressWarnings("SetJavaScriptEnabled")
 @Override public void onCreate(Bundle b){
  super.onCreate(b);
  root=new FrameLayout(this);root.setBackgroundColor(Color.rgb(7,17,31));
  root.setOnApplyWindowInsetsListener((v,insets)->{
   if(Build.VERSION.SDK_INT>=30){android.graphics.Insets x=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()),ime=insets.getInsets(WindowInsets.Type.ime());v.setPadding(x.left,x.top,x.right,Math.max(x.bottom,ime.bottom));}
   else v.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());
   return insets;});
  web=new WebView(this);root.addView(web,new FrameLayout.LayoutParams(-1,-1));setContentView(root);
  WebView.setWebContentsDebuggingEnabled(false);
  WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(true);s.setAllowFileAccessFromFileURLs(false);s.setAllowUniversalAccessFromFileURLs(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setBlockNetworkLoads(true);s.setJavaScriptCanOpenWindowsAutomatically(false);s.setSupportMultipleWindows(false);s.setGeolocationEnabled(false);
  WebViewAssetLoader loader=new WebViewAssetLoader.Builder().addPathHandler("/assets/",new WebViewAssetLoader.AssetsPathHandler(this)).build();
  web.setWebViewClient(new WebViewClient(){
   @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
    if(trustedAsset(r.getUrl())){WebResourceResponse loaded=loader.shouldInterceptRequest(r.getUrl());if(loaded!=null)return loaded;}
    return new WebResourceResponse("text/plain","UTF-8",403,"Blocked",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
   }
   @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return !trustedPage(r.getUrl().toString());}
   @Override public void onPageStarted(WebView v,String url,android.graphics.Bitmap bmp){if(!trustedPage(url))v.stopLoading();}
  });
  web.setWebChromeClient(new WebChromeClient(){
   @Override public void onPermissionRequest(PermissionRequest p){p.deny();}
   @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams p){
    if(!financePage(web.getUrl())){cb.onReceiveValue(null);return true;}
    if(pendingFile!=null)pendingFile.onReceiveValue(null);pendingFile=cb;
    Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT);i.addCategory(Intent.CATEGORY_OPENABLE);i.setType("*/*");
    try{startActivityForResult(i,OPEN);}catch(ActivityNotFoundException e){pendingFile.onReceiveValue(null);pendingFile=null;toast("No document provider");}return true;
   }
  });
  if(WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)){
   WebViewCompat.addWebMessageListener(web,"FutureXNative",Collections.singleton(ORIGIN),(v,m,o,main,reply)->{
    if(!main||!financePage(v.getUrl())||!(ORIGIN.equals(o.toString())||(ORIGIN+"/").equals(o.toString())))return;
    try{String raw=m.getData();if(raw==null||raw.length()>12*1024*1024)return;JSONObject j=new JSONObject(raw);if("saveFinance".equals(j.optString("action")))save(j);}catch(Exception e){toast("Invalid export");}
   });
  }
  web.loadUrl(HOME);
 }
 private void save(JSONObject j){
  String name=j.optString("name"),raw=j.optString("base64");if(pendingExport!=null||name.length()>96||!name.matches("FUTURE-X-[A-Za-z0-9._-]+\\.(csv|xlsx|fxvault|fxreport)")||raw.length()>11*1024*1024){toast("Invalid export");return;}
  byte[] bytes;try{bytes=android.util.Base64.decode(raw,android.util.Base64.NO_WRAP);}catch(IllegalArgumentException e){toast("Invalid export");return;}
  if(bytes.length==0||bytes.length>8*1024*1024){toast("Export exceeds 8 MiB");return;}
  pendingExport=bytes;Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT);i.addCategory(Intent.CATEGORY_OPENABLE);i.setType(name.endsWith(".csv")?"text/csv":name.endsWith(".xlsx")?"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":"application/octet-stream");i.putExtra(Intent.EXTRA_TITLE,name);
  try{startActivityForResult(i,SAVE);}catch(ActivityNotFoundException e){pendingExport=null;toast("No document provider");}
 }
 @Override protected void onActivityResult(int request,int result,Intent data){
  super.onActivityResult(request,result,data);Uri uri=result==RESULT_OK&&data!=null?data.getData():null;
  if(request==OPEN&&pendingFile!=null){ValueCallback<Uri[]> cb=pendingFile;pendingFile=null;cb.onReceiveValue(uri!=null&&"content".equals(uri.getScheme())?new Uri[]{uri}:null);}
  if(request==SAVE){byte[] bytes=pendingExport;pendingExport=null;if(bytes!=null&&uri!=null&&"content".equals(uri.getScheme())){try(OutputStream out=getContentResolver().openOutputStream(uri)){if(out==null)throw new IllegalStateException();out.write(bytes);toast("Saved / 已儲存");}catch(Exception e){toast("Could not save / 儲存失敗");}}}
 }
 private void toast(String s){Toast.makeText(this,s,Toast.LENGTH_SHORT).show();}
 @Override public void onBackPressed(){if(web!=null&&web.canGoBack())web.goBack();else super.onBackPressed();}
 @Override protected void onDestroy(){if(pendingFile!=null)pendingFile.onReceiveValue(null);pendingFile=null;pendingExport=null;if(web!=null){root.removeView(web);web.destroy();web=null;}super.onDestroy();}
}
