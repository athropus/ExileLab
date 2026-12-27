package app.exilelab.market;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Only a public search URL crosses app boundaries. No HTML, XML or session data. */
final class Search {
    static final String LAB = "https://exilelab-git-feat-mercado-pob2-rcc6.vercel.app/?lab_app=android";
    static final String PREFIX = "exilelab://trade/open/";
    private static final Pattern PATH = Pattern.compile(
        "^/trade2/search/poe2/([^/]{1,720})/([a-zA-Z0-9_-]{1,4096}={0,2})/?$");
    final String url;
    final String league;

    private Search(String url, String league) {
        this.url = url;
        this.league = league;
    }

    static Search read(String url) {
        if (url == null || url.length() > 5000) return null;
        try {
            URI uri = URI.create(url);
            if (!"https".equals(uri.getScheme()) || uri.getRawAuthority() == null ||
                !uri.getRawAuthority().matches("(?:(?:www|br)\\.)?pathofexile\\.com") ||
                uri.getRawFragment() != null || uri.getRawQuery() != null) return null;
            Matcher match = PATH.matcher(uri.getRawPath());
            if (!match.matches() || match.group(1).contains("+")) return null;
            String league = URLDecoder.decode(match.group(1), "UTF-8");
            if (!league.matches("[\\p{L}\\p{N} .()'_-]{1,80}") || league.trim().isEmpty()
                || league.equals(".") || league.equals("..")) return null;
            return new Search(uri.toASCIIString(), league);
        } catch (Exception badUrl) {
            return null;
        }
    }

    static Search fromAppLink(String link) {
        if (link == null || !link.startsWith(PREFIX) || link.length() > 6900) return null;
        try {
            String payload = link.substring(PREFIX.length());
            if (!payload.matches("[a-zA-Z0-9_-]+")) return null;
            return read(new String(Base64.getUrlDecoder().decode(payload), StandardCharsets.UTF_8));
        } catch (IllegalArgumentException badData) {
            return null;
        }
    }

    String token() {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(url.getBytes(StandardCharsets.UTF_8));
    }

    String labUrl() {
        return LAB + "#el-search=" + token();
    }
}
