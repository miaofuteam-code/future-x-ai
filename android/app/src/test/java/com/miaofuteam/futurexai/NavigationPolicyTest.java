package com.miaofuteam.futurexai;

import org.junit.Test;
import static org.junit.Assert.*;

public class NavigationPolicyTest {
    @Test public void acceptsOnlyOwnedApp() {
        assertTrue(NavigationPolicy.isTrustedPage(NavigationPolicy.HOME));
        assertTrue(NavigationPolicy.isTrustedPage(NavigationPolicy.HOME + "index.html#chat"));
        assertTrue(NavigationPolicy.isTrustedPage(NavigationPolicy.HOME + "global.html#fxClean243"));
        assertTrue(NavigationPolicy.isTrustedPage(NavigationPolicy.HOME + "finance-dual.html"));
        assertFalse(NavigationPolicy.isTrustedPage(NavigationPolicy.HOME + "unknown.html"));
        assertFalse(NavigationPolicy.isTrustedPage(NavigationPolicy.HOME + "global.html/../index.html"));
        assertFalse(NavigationPolicy.isTrustedPage("http://miaofuteam-code.github.io/future-x-ai/"));
        assertFalse(NavigationPolicy.isTrustedPage("https://miaofuteam-code.github.io.evil.example/future-x-ai/"));
        assertFalse(NavigationPolicy.isTrustedPage("https://miaofuteam-code.github.io/another-repo/"));
        assertFalse(NavigationPolicy.isTrustedPage("https://miaofuteam-code.github.io/future-x-ai/%2e%2e/"));
        assertFalse(NavigationPolicy.isTrustedPage("https://evil.example@miaofuteam-code.github.io/future-x-ai/"));
        assertFalse(NavigationPolicy.isTrustedPage("file:///future-x-ai/"));
    }
    @Test public void acceptsOnlyExpectedExportNames() {
        assertTrue(NavigationPolicy.isSafeExportName("FUTURE-X-report-2026-12-31.txt"));
        assertTrue(NavigationPolicy.isSafeExportName("FUTURE-X-summary-2026-12-31.csv"));
        assertFalse(NavigationPolicy.isSafeExportName("../FUTURE-X-report.txt"));
        assertFalse(NavigationPolicy.isSafeExportName("FUTURE-X-evil.apk"));
        assertFalse(NavigationPolicy.isSafeExportName("FUTURE-X-report/evil.txt"));
    }
}
