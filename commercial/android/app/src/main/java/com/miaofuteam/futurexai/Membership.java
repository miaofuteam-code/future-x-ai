package com.miaofuteam.futurexai;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.SharedPreferences;
import android.graphics.Typeface;
import android.widget.EditText;
import android.widget.TextView;
import android.text.InputType;
import com.android.billingclient.api.*;
import org.json.JSONObject;
import java.net.URL;
import javax.net.ssl.HttpsURLConnection;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

final class Membership {
 static final String API="https://future-x-ai-commercial.miaofuteam.workers.dev";
 static final String PRODUCT="futurex_pro_monthly", PACKAGE="com.miaofuteam.futurexai";
 interface Events { void send(JSONObject object); }
 private final Activity activity;
 private final Events events;
 private final SharedPreferences preferences;
 private final ExecutorService executor=Executors.newSingleThreadExecutor();
 private final BillingClient billing;
 private String secret;
 private boolean busy=false;
 private boolean closed=false;
 Membership(Activity activity, Events events) {
  this.activity=activity;this.events=events;
  preferences=activity.getSharedPreferences("futurex_membership",0);
  try{secret=AccountKeyStore.load(preferences);}catch(Exception e){secret=null;}
  billing=BillingClient.newBuilder(activity).setListener((result,purchases)->{
   if(result.getResponseCode()==BillingClient.BillingResponseCode.OK&&purchases!=null&&!purchases.isEmpty())verifyPurchases(purchases);
   else {busy=false;status(result.getResponseCode()==BillingClient.BillingResponseCode.USER_CANCELED?"购买已取消":"购买未完成，请使用恢复购买。");}
  }).enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build()).build();
 }
 private static String hex(byte[] b){StringBuilder s=new StringBuilder();for(byte x:b)s.append(String.format(java.util.Locale.ROOT,"%02x",x&255));return s.toString();}
 private static String account(String s)throws Exception{return hex(MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8)));}
 private void send(String type,String value){activity.runOnUiThread(()->{if(closed)return;try{events.send(new JSONObject().put("type",type).put("value",value));}catch(Exception ignored){}});}
 private void status(String text){send("status",text);}
 void action(String command){
  switch(command){
   case "account": if(secret!=null)send("account",secret);else status("安全账户密钥不可用，请尝试恢复账户；支付已锁定。");break;
   case "recover": if(!busy)recovery();break;
   case "import": if(!busy)importAccount();break;
   case "buy": begin(true);break;
   case "restore": begin(false);break;
   case "manage": manageSubscription();break;
   case "delete": deleteAccount();break;
   default: break;
  }
 }
 private void manageSubscription(){
  if(closed||busy)return;
  if(!PACKAGE.equals(activity.getPackageName())){status("测试包尚未启用订阅管理。");return;}
  new AlertDialog.Builder(activity).setTitle("管理 FUTURE X 订阅").setMessage("前往 Google Play 查看续订、付款及取消订阅。取消后的有效期限以 Google Play 为准。").setNegativeButton("取消",null).setPositiveButton("打开 Google Play",(d,w)->{
   if(closed||activity.isFinishing()||activity.isDestroyed())return;
   android.net.Uri uri=android.net.Uri.parse("https://play.google.com/store/account/subscriptions").buildUpon().appendQueryParameter("sku",PRODUCT).appendQueryParameter("package",PACKAGE).build();
   try{activity.startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW,uri));}catch(android.content.ActivityNotFoundException e){status("无法打开 Google Play，请在 Play 商店手动管理订阅。");}
  }).show();
 }
 private void recovery(){
  if(secret==null){status("安全账户密钥不可用");return;}
  TextView text=new TextView(activity);text.setText("这是你的账户恢复密钥，相当于密码。请私下备份，绝不要分享。卸载前必须保存，否则会员可能无法恢复。\n\n"+secret);text.setPadding(28,20,28,20);text.setTypeface(Typeface.MONOSPACE);
  new AlertDialog.Builder(activity).setTitle("账户恢复密钥").setView(text).setPositiveButton("关闭",null).show();
 }
 private void importAccount(){
  EditText input=new EditText(activity);input.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_PASSWORD);
  new AlertDialog.Builder(activity).setTitle("恢复账户").setMessage("输入原账户恢复密钥。切换会覆盖当前设备的账户，请先备份现有密钥。").setView(input).setNegativeButton("取消",null).setPositiveButton("切换",(d,w)->{
   String value=input.getText().toString().trim();if(!value.matches("[a-f0-9]{64}")){status("恢复密钥格式无效");return;}try{AccountKeyStore.save(preferences,value);secret=value;}catch(Exception e){status("无法安全保存密钥，账户未切换");return;}send("account",secret);status("已切换账户，请刷新会员状态。");
  }).show();
 }
 private void deleteAccount(){
  if(closed||busy||secret==null){status("账户不可用或正在处理，请稍后重试。");return;}
  new AlertDialog.Builder(activity).setTitle("永久删除此会员账户？")
    .setMessage("删除服务器会员资料、用量记录与舉報，并清除此设备的聊天、笔记和本地加密存档。已导出的文件不会删除。删除不会取消 Google Play 自动续订或退款；请先在 Google Play 管理订阅。旧恢复密钥将失效至少90天。此操作不可逆。")
    .setNegativeButton("取消",null).setPositiveButton("确认删除",(d,w)->{
     if(closed||busy||secret==null)return;busy=true;String key=secret;status("正在请求服务器删除…");
     executor.execute(()->{try{
      JSONObject result=request("/account/delete","POST",new JSONObject().put("confirm","DELETE_ACCOUNT").put("subscriptionUnderstood",true),key);
      if(!result.optBoolean("deleted",false))throw new Exception("Not confirmed");
      activity.runOnUiThread(()->{
       if(closed)return;
       secret=null;
       try{AccountKeyStore.clear(preferences);send("deleted","服务器已确认删除；本机资料将清除。Google Play 订阅须另行取消。");}
       catch(Exception e){send("deleted","服务器已确认删除，但安全密钥清除失败；请在 Android 设置清除应用数据。");}
       busy=false;
      });
     }catch(Exception e){activity.runOnUiThread(()->{busy=false;status("未能确认服务器删除：请重试。没有清除本机资料。");});}});
    }).show();
 }
 private JSONObject request(String path,String method,JSONObject body,String key)throws Exception{
  HttpsURLConnection c=(HttpsURLConnection)new URL(API+path).openConnection();
  c.setInstanceFollowRedirects(false);c.setConnectTimeout(12000);c.setReadTimeout(20000);c.setRequestMethod(method);c.setRequestProperty("Authorization","Bearer "+key);
  try{
   if(body!=null){c.setDoOutput(true);c.setRequestProperty("Content-Type","application/json");try(java.io.OutputStream out=c.getOutputStream()){out.write(body.toString().getBytes(StandardCharsets.UTF_8));}}
   if(c.getResponseCode()!=200)throw new Exception("Service unavailable");
   try(InputStream in=c.getInputStream()){byte[] buf=new byte[4096];java.io.ByteArrayOutputStream bytes=new java.io.ByteArrayOutputStream();int n;while((n=in.read(buf))!=-1){if(bytes.size()+n>16384)throw new Exception("invalid response");bytes.write(buf,0,n);}return new JSONObject(bytes.toString("UTF-8"));}
  }finally{c.disconnect();}
 }
 private void begin(boolean purchase){
  if(busy||closed)return;
  if(secret==null){status("安全账户密钥不可用，未启动支付。");return;}
  if(!PACKAGE.equals(activity.getPackageName())){status("这是免费测试包，真实购买与恢复尚未启用。");return;}
  busy=true;status("正在检查会员服务…");String key=secret;
  executor.execute(()->{try{
   JSONObject state=request("/membership/status","GET",null,key);
   if(purchase&&"pro".equals(state.optString("tier"))){activity.runOnUiThread(()->{busy=false;status("已有有效 Pro 会员");send("refresh","");});return;}
   activity.runOnUiThread(()->connect(purchase));
  }catch(Exception e){activity.runOnUiThread(()->{busy=false;status("会员服务尚未配置或离线，未启动支付。");});}});
 }
 private void connect(boolean purchase){
  if(closed)return;
  if(billing.isReady()){if(purchase)queryProduct();else restore();return;}
  billing.startConnection(new BillingClientStateListener(){
   @Override public void onBillingSetupFinished(BillingResult r){activity.runOnUiThread(()->{if(closed)return;if(r.getResponseCode()==BillingClient.BillingResponseCode.OK){if(purchase)queryProduct();else restore();}else{busy=false;status("Google Play Billing 不可用");}});}
   @Override public void onBillingServiceDisconnected(){activity.runOnUiThread(()->{busy=false;status("Google Play 连接已断开，可稍后重试");});}
  });
 }
 private void queryProduct(){
  QueryProductDetailsParams.Product product=QueryProductDetailsParams.Product.newBuilder().setProductId(PRODUCT).setProductType(BillingClient.ProductType.SUBS).build();
  billing.queryProductDetailsAsync(QueryProductDetailsParams.newBuilder().setProductList(Collections.singletonList(product)).build(),(result,details)->activity.runOnUiThread(()->{
   if(closed)return;
   if(result.getResponseCode()!=BillingClient.BillingResponseCode.OK||details.getProductDetailsList().isEmpty()){busy=false;status("会员商品未在 Play Console 上架");return;}
   ProductDetails item=details.getProductDetailsList().get(0);
   if(!PRODUCT.equals(item.getProductId())||!BillingClient.ProductType.SUBS.equals(item.getProductType())){busy=false;status("会员商品不匹配，未启动支付");return;}
   List<ProductDetails.SubscriptionOfferDetails> offers=item.getSubscriptionOfferDetails();
   if(offers!=null)for(ProductDetails.SubscriptionOfferDetails offer:offers){
    if(!"monthly".equals(offer.getBasePlanId())||offer.getOfferId()!=null)continue;
    List<ProductDetails.PricingPhase> phases=offer.getPricingPhases().getPricingPhaseList();
    if(phases.size()!=1||!"P1M".equals(phases.get(0).getBillingPeriod())||phases.get(0).getRecurrenceMode()!=ProductDetails.RecurrenceMode.INFINITE_RECURRING||phases.get(0).getPriceAmountMicros()<=0)continue;
    String price=phases.get(0).getFormattedPrice();
    new AlertDialog.Builder(activity).setTitle("FUTURE X Pro").setMessage(price+" / 月，自动续订；最终价格及取消规则以 Google Play 确认页面为准。").setNegativeButton("取消",(d,w)->busy=false).setOnCancelListener(d->busy=false).setPositiveButton("继续到 Google Play",(d,w)->launch(item,offer)).show();return;
   }
   busy=false;status("未找到月度基础方案；未启动支付");
  }));
 }
 private void launch(ProductDetails item,ProductDetails.SubscriptionOfferDetails offer){
  if(closed||!busy||!billing.isReady()||activity.isFinishing()||activity.isDestroyed()){busy=false;return;}
  try{
   BillingFlowParams.ProductDetailsParams p=BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(item).setOfferToken(offer.getOfferToken()).build();
   BillingResult result=billing.launchBillingFlow(activity,BillingFlowParams.newBuilder().setProductDetailsParamsList(Collections.singletonList(p)).setObfuscatedAccountId(account(secret)).build());
   if(result.getResponseCode()!=BillingClient.BillingResponseCode.OK){busy=false;status("未能打开 Google Play 支付");}
  }catch(Exception e){busy=false;status("无法启动支付");}
 }
 private void restore(){
  billing.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.SUBS).build(),(r,list)->activity.runOnUiThread(()->{if(r.getResponseCode()==BillingClient.BillingResponseCode.OK&&!list.isEmpty())verifyPurchases(list);else{busy=false;status("没有可恢复的购买，或 Google Play 不可用");}}));
 }
 private void verifyPurchases(List<Purchase> list){
  String key=secret;if(key==null||closed)return;busy=true;status("正在服务器验证购买…");
  executor.execute(()->{
   boolean ok=false;
   for(Purchase p:list){if(!p.getProducts().contains(PRODUCT)||p.getPurchaseState()!=Purchase.PurchaseState.PURCHASED)continue;try{
    JSONObject response=request("/membership/verify","POST",new JSONObject().put("purchaseToken",p.getPurchaseToken()),key);
    ok="pro".equals(response.optString("tier"));if(ok)break;
   }catch(Exception ignored){}}
   final boolean verified=ok;activity.runOnUiThread(()->{busy=false;status(verified?"Google Play 会员已验证":"未验证有效购买；待付款、退款或账户不符时不会解锁。可稍后恢复。");send("refresh","");});
  });
 }
 void close(){closed=true;billing.endConnection();executor.shutdownNow();}
}
