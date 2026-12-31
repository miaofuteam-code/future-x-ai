package com.miaofuteam.futurexai;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.security.KeyStore;
import java.security.SecureRandom;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import java.nio.charset.StandardCharsets;
final class AccountKeyStore {
 private static final String ALIAS="futurex_account_aes_v1";
 private static final String CIPHER="account_cipher", IV="account_iv";
 private static SecretKey key(boolean create)throws Exception{
  KeyStore store=KeyStore.getInstance("AndroidKeyStore");store.load(null);
  if(store.containsAlias(ALIAS))return (SecretKey)store.getKey(ALIAS,null);
  if(!create)throw new Exception("Missing key");
  KeyGenerator gen=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
  gen.init(new KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build());
  return gen.generateKey();
 }
 static synchronized String load(SharedPreferences p)throws Exception{
  String ct=p.getString(CIPHER,null),iv=p.getString(IV,null);
  if(ct!=null||iv!=null){
   if(ct==null||iv==null)throw new Exception("Incomplete key");
   Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.DECRYPT_MODE,key(false),new GCMParameterSpec(128,Base64.decode(iv,Base64.NO_WRAP)));
   String s=new String(cipher.doFinal(Base64.decode(ct,Base64.NO_WRAP)),StandardCharsets.UTF_8);
   if(!s.matches("[a-f0-9]{64}"))throw new Exception("Invalid key");return s;
  }
  String existing=p.getString("account",null);
  if(existing==null){byte[] raw=new byte[32];new SecureRandom().nextBytes(raw);StringBuilder v=new StringBuilder();for(byte b:raw)v.append(String.format(java.util.Locale.ROOT,"%02x",b&255));existing=v.toString();}
  save(p,existing);return existing;
 }
 static synchronized void save(SharedPreferences p,String value)throws Exception{
  if(value==null||!value.matches("[a-f0-9]{64}"))throw new Exception("Invalid key");
  Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.ENCRYPT_MODE,key(true));
  byte[] data=cipher.doFinal(value.getBytes(StandardCharsets.UTF_8));
  if(!p.edit().putString(CIPHER,Base64.encodeToString(data,Base64.NO_WRAP)).putString(IV,Base64.encodeToString(cipher.getIV(),Base64.NO_WRAP)).remove("account").commit())throw new Exception("Storage failed");
 }
 static synchronized void clear(SharedPreferences p)throws Exception{
  if(!p.edit().remove(CIPHER).remove(IV).remove("account").commit())throw new Exception("Storage failed");
  KeyStore store=KeyStore.getInstance("AndroidKeyStore");store.load(null);if(store.containsAlias(ALIAS))store.deleteEntry(ALIAS);
 }
}
