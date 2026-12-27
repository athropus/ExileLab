package app.exilelab.market;

public final class SearchTest {
    public static void main(String[] args) {
        String path = "/trade2/search/poe2/Conquerors%20of%20Wraeclast/H4sI_A-b==";
        String valid = "https://www.pathofexile.com" + path;
        Search data = Search.read(valid);
        check(data != null && data.league.equals("Conquerors of Wraeclast"));
        check(Search.fromAppLink(Search.PREFIX + data.token()).url.equals(valid));
        check(data.labUrl().equals(Search.LAB+"#el-search="+data.token()));
        check(Search.read("https://br.pathofexile.com/trade2/search/poe2/Standard/abc") != null);
        for (String bad : new String[]{null, "", "javascript:alert(0)", "http://pathofexile.com"+path,
            "https://www.pathofexile.com.other.test"+path, "https://foo@www.pathofexile.com"+path,
            "https://pathofexile.com:443"+path, valid+"?token=1", valid+"#aaa", valid+"/test",
            valid.replace("poe2","poe1"), valid.replace("%20","%2F"),
            valid.replace("%20","%0A"), valid.replace("trade2","account"), Search.LAB}) {
            check(Search.read(bad)==null);
        }
        check(Search.fromAppLink(Search.PREFIX+"%%") == null);
        check(Search.fromAppLink(Search.PREFIX+"dGVzdA") == null);
        check(Search.fromAppLink(Search.PREFIX+data.token()+"?next=abc") == null);
        check(Search.fromAppLink("other://trade/open/"+data.token()) == null);
        System.out.println("Android search contract and round trip OK");
    }
    static void check(boolean condition) {
        if (!condition) throw new AssertionError("Search boundary");
    }
}
