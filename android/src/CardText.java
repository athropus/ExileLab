package app.exilelab.market;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** Find one item in OCR rows. Never relay navigation or an unrecognised page. */
final class CardText {
    static final String NEXT = "\n=== EXILELAB ===\n";
    private static String key(String value) {
        return Normalizer.normalize(value.toLowerCase(Locale.ROOT),Normalizer.Form.NFD)
                .replaceAll("\\p{M}+","").replaceAll("[^a-z0-9/]","");
    }
    private static boolean property(String s) {
        return s.matches(".*(danos?f.sicos?|physicaldamage|chance(de)?acertocr.tico|criticalhitchance|"
            +"ataquesporsegundo|attackspersecond|danode(relampago|raio|fogo|gelo)|elementaldamage|"
            +"n.veldo.tem|itemlevel|requisitosn.vel|solicitarn.vel|requireslevel).*");
    }
    private static boolean base(String s) {
        return s.matches(".*(bastao|cajado)[a-z]{3,}.*|.+quarterstaff.*");
    }
    private static boolean footer(String s) {
        return s.matches("(taxa|fee|ignoreplayer|ignorarjogador|viajepara|iraorefugio|listed|listado).*");
    }
    static String select(List<String> lines) {
        int first=-1, title=-1, end=lines.size(), hits=0;
        for(int i=0;i<lines.size();i++){
            String s=key(lines.get(i));
            if(first<0 && base(s)) title=i;
            if(property(s)){
                if(first<0) first=i;
                hits++;
            }
            if(first<0)continue;
            if(footer(s)||lines.get(i).contains("#")){end=i;break;}
            if(s.matches("dps[0-9].*")){end=i+1;break;}
            if(s.matches("(precodesejado|precodevenda|askingprice|buyoutprice).*")){
                end=i+1;
                if(end<lines.size()&&key(lines.get(end)).matches("[0-9]+.*(divin|exalt|chaos|caos).*"))end++;
                break;
            }
        }
        if(first<0||hits<2&&title<0)return "";
        int start=title>=0&&first-title<=8 ? Math.max(0,title-1) : Math.max(0,first-5);
        List<String> card=new ArrayList<>();
        for(int i=start;i<end;i++){
            String line=lines.get(i).trim(), s=key(line);
            if(line.contains("#")||line.contains("://")||line.contains("@")||s.contains("pathofexile")
                ||s.contains("resultados")||s.contains("pesquisar")||s.contains("filtros")||s.isEmpty())continue;
            card.add(line);
        }
        return String.join("\n",card);
    }
    static int score(String text) {
        int score=0;
        for(String row:text.split("\n")){
            String s=key(row);
            if(base(s)) score+=6;
            if(property(s)) score+=4;
            if(s.matches(".*(dps[0-9]|b/o|divino|divine).*"))score++;
            if(row.length()>8 && row.matches(".*[0-9].*"))score++;
        }
        return score;
    }
}
