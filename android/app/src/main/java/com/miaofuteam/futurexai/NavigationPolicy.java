package com.miaofuteam.futurexai;

import java.net.URI;

final class NavigationPolicy {
    static final String ORIGIN = "https://miaofuteam-code.github.io";
    static final String HOME = ORIGIN + "/future-x-ai/";

    static boolean isTrustedOrigin(String value) {
        try {
            URI uri = new URI(value);
            return "https".equalsIgnoreCase(uri.getScheme())
                && "miaofuteam-code.github.io".equalsIgnoreCase(uri.getHost())
                && uri.getRawUserInfo() == null && (uri.getPort() == -1 || uri.getPort() == 443);
        } catch (Exception ignored) { return false; }
    }

    static boolean isTrustedPage(String value) {
        if (!isTrustedOrigin(value)) return false;
        try {
            URI uri = new URI(value);
            return "/future-x-ai/".equals(uri.getRawPath()) || "/future-x-ai/index.html".equals(uri.getRawPath())
                || "/future-x-ai/global.html".equals(uri.getRawPath())
                || "/future-x-ai/finance-dual.html".equals(uri.getRawPath());
        } catch (Exception ignored) { return false; }
    }

    static boolean isSafeExportName(String name) {
        return name != null && name.length() <= 96 && name.matches("FUTURE-X-[A-Za-z0-9._-]+\\.(txt|csv)");
    }
}
