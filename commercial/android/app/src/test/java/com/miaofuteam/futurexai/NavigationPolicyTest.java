package com.miaofuteam.futurexai;
import org.junit.Test;
import static org.junit.Assert.*;
public class NavigationPolicyTest {
 @Test public void onlyBundledPage(){assertTrue(NavigationPolicy.isTrustedPage(NavigationPolicy.HOME));assertTrue(NavigationPolicy.isTrustedPage(NavigationPolicy.ORIGIN+"/assets/finance-dual.html"));assertTrue(NavigationPolicy.isTrustedPage(NavigationPolicy.ORIGIN+"/assets/privacy.html"));assertFalse(NavigationPolicy.isTrustedPage("https://miaofuteam-code.github.io/future-x-ai/"));assertFalse(NavigationPolicy.isTrustedPage("https://appassets.androidplatform.net/assets/other.html"));assertFalse(NavigationPolicy.isTrustedOrigin("https://appassets.androidplatform.net.evil.test"));}
 @Test public void financeNames(){assertTrue(NavigationPolicy.isSafeFinanceExportName("FUTURE-X-Report.xlsx"));assertTrue(NavigationPolicy.isSafeFinanceExportName("FUTURE-X-Workspace.fxvault"));assertFalse(NavigationPolicy.isSafeFinanceExportName("../FUTURE-X-Report.xlsx"));assertFalse(NavigationPolicy.isSafeFinanceExportName("FUTURE-X-Report.apk"));}
 @Test public void reportNames(){assertTrue(NavigationPolicy.isSafeExportName("FUTURE-X-report.csv"));assertFalse(NavigationPolicy.isSafeExportName("../FUTURE-X-report.csv"));assertFalse(NavigationPolicy.isSafeExportName("FUTURE-X-report.apk"));}
}
