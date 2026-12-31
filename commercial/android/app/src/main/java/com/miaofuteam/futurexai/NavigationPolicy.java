package com.miaofuteam.futurexai;
final class NavigationPolicy {
 static final String ORIGIN="https://appassets.androidplatform.net";
 static final String HOME=ORIGIN+"/assets/index.html";
 static boolean isTrustedOrigin(String value){return ORIGIN.equals(value)|| (ORIGIN+"/").equals(value);}
 static boolean isTrustedPage(String value){return HOME.equals(value);}
 static boolean isSafeExportName(String name){return name!=null&&name.length()<=96&&name.matches("FUTURE-X-[A-Za-z0-9._-]+\\.(txt|csv)");}
}
