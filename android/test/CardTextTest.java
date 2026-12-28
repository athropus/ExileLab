package app.exilelab.market;

import java.util.Arrays;

public final class CardTextTest {
    static void check(boolean condition){if(!condition)throw new AssertionError("Card selection");}
    public static void main(String[] args) {
        String card=CardText.select(Arrays.asList("pathofexile.com","Exibindo 3 resultados","Teste Solar",
            "Bastão Aegis","Bastão","DANOSFÍSICOS : 110-181","Dano de Relâmpago : 1-268",
            "Ataques por Segundo : 1,60","Nível do Item : 81","Solicitar: Nível 79, 127 Dex, 50 Int",
            "+13% de chance de bloqueio","~b/o 1 Divino","DPS : 494.4","Taxa: 10","Private#0000"));
        check(card.startsWith("Teste Solar\nBastão Aegis"));
        check(card.endsWith("DPS : 494.4")&&!card.contains("Private"));
        String alternate=CardText.select(Arrays.asList("Teste","Bastão de Ataque","Ataques por segundo: 1,65",
            "Solicitar: Nível 77","Santificado","Preço de venda:","1 × Orbe Divino","Taxa: 10","Private#0000"));
        check(alternate.endsWith("1 × Orbe Divino")&&alternate.startsWith("Teste"));
        check(CardText.score(card)>CardText.score(alternate));
        check(CardText.select(Arrays.asList("Mercado","Abrir ExileLab","Selecionar filtros")).isEmpty());
        check(CardText.select(Arrays.asList("Dano de Relâmpago","Private#0000")).isEmpty());
        System.out.println("Portuguese OCR boundaries and fallback OK");
    }
}
