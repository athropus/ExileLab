# ExileLab para Android • prévia 0.3

## Comparar de uma a três peças

1. Na versão 0.2, guarde à parte o link da pesquisa que quiser preservar. As assinaturas das duas prévias são diferentes. Desinstale a 0.2 antes de instalar a 0.3. Mantenha os dados do navegador para preservar as builds.
2. Abra o Lab no mesmo navegador do aparelho. Confira se a build do PoB2 está carregada na [prévia do mercado](https://exilelab-git-feat-mercado-pob2-rcc6.vercel.app/?lab_app=android). A Vercel pode solicitar login.
3. Toque em **Escolher prints** ou compartilhe as imagens com o ExileLab. Use uma peça por imagem, com o nome, a base, os requisitos, os modificadores, o preço e o DPS visíveis. Escolha peças para a mesma posição. Pode usar a tela inteira.
4. Revise o texto e toque em **Comparar na minha build**. Confira qual habilidade o Lab usou. Você pode mudar a habilidade ou a posição pelo painel de ajustes.
5. Se uma leitura falhar no Lab, abra **Corrigir print**, ajuste o campo apontado ou escolha a base e toque em **Comparar de novo**. Os demais itens continuam disponíveis na mesma tela. Confira os requisitos e as limitações antes de comprar.

A taxa em ouro e a disponibilidade continuam no Trade. O DPS da arma ajuda a conferir a leitura. O ranking usa o cálculo da habilidade escolhida pelo PoB2. Uma peça que deixaria requisitos pendentes pode exibir DPS hipotético e fica fora do ranking. Efeitos vinculados inativos ficam separados dos modificadores ativos sem suporte.

## Leitura e limites

O [leitor local](../android/src/Capture.java) usa ML Kit 16.0.1 empacotado. Procura a moldura do item raro, amplia o texto e tenta outra leitura quando faltam sinais do anúncio. As imagens são processadas em sequência. O app dispensa acesso amplo à galeria e permissão de internet. As imagens permanecem no aparelho. Confira se o texto está livre de informações pessoais.

O lote tem até três textos e até 6.000 bytes UTF-8 no total. A prévia recebe o texto revisado no fragmento do link e o retira da barra de endereço. Essa codificação é reversível. A simulação envia os itens normalizados e o XML ao motor do Lab. Nenhuma compra é realizada.

O [importador](../market-capture.js) aceita texto estruturado do PoB2 em inglês e um subconjunto de bastões raros. A prévia 0.3 inclui Bastão Sinistro, Bastão Aegis e Bastão de Ataque. Distingue o dano de relâmpago do cabeçalho do modificador local, preserva o implícito e reconhece o par de linhas de dano físico e precisão de um prefixo híbrido. Identifica também as runas de Saqawal e Farrul pelos respectivos pares de efeitos. Quando a qualidade está ausente, usa o único valor inteiro de 0% a 20% compatível com o DPS exibido para as bases cobertas, ou 0% se não for possível estimar. A qualidade simulada pode diferir da peça anunciada.

O [teste Android 0.3](https://github.com/athropus/ExileLab/actions/runs/52284122776) usa imagens sintéticas no emulador. A galeria e as capturas de cada fabricante podem produzir resultados diferentes. Os [testes do comparador](../engine/market-capture.test.cjs) cobrem erros de leitura, modificadores quebrados em duas linhas, inconsistências e lotes. A prévia da web também executa [simulações nativas](../engine/market-native.test.cjs) e [testes de tela](../engine/market-browser.test.cjs).

SHA-256 do APK 0.3

`31096ae7b160918b6a1bbe1321f9eb6de106d7d2a11c818052e56a5dc2be99f1`

---

## Histórico da prévia 0.2

[Compilação Android 0.2](https://github.com/athropus/ExileLab/actions/runs/52076877573) com Gradle 8.9, JDK 17 e SDK 35. O teste no emulador reconhece texto sintético e intercepta a abertura da aba. A validação no aparelho físico e com a galeria do fabricante segue pendente.

SHA-256 do APK 0.2

`f442044056200408472b3048879a128471a3bb40e8fcad728a93147a1f5f2fd2`

---

## Histórico da prévia 0.1

O aplicativo abre o Lab e a pesquisa do Trade em abas do navegador do aparelho. A pessoa escolhe quando abrir cada página e pode fechar a aba do Trade para continuar no Lab. No navegador que não reconhece Custom Tabs, a experiência depende do manipulador de links do Android.

## Teste no celular

1. Instale somente o APK de prévia cujo SHA-256 consta no arquivo SHA256SUMS da mesma compilação. O pacote é `app.exilelab.market`. Requer Android 8 ou superior e navegador atualizado. Não há publicação em loja.
2. Toque em **Abrir ExileLab**. A [prévia da branch](https://exilelab-git-feat-mercado-pob2-rcc6.vercel.app/?lab_app=android) pode exigir o login da equipe Vercel. A build fica no armazenamento do navegador dessa origem. Se o Lab estiver vazio, importe o XML uma vez.
3. Entre em **Pesquisar no mercado**. Com uma build já carregada na entrada pelo aplicativo, o painel abre diretamente. Confira posição, liga, tipo, habilidade, golpe, moeda e orçamento.
4. Selecione **Raros · busca guiada no Trade** e **Preparar busca de raros**. Ao tocar no resultado, o app encaminha o endereço público validado ao navegador. **Abrir direto no navegador** continua disponível se a passagem entre aplicativos não funcionar. Filtros, login, verificação de acesso e negociação pertencem ao site oficial.
5. Feche a aba do Trade para retomar a comparação. Se o navegador recriar a página, o Lab tenta recuperar os campos da pesquisa na mesma aba por até 12 horas, verificando o hash do XML. O app não reenvia o cálculo sozinho. Arquivos locais devem ser escolhidos novamente.
6. Para guardar uma pesquisa, use **Compartilhar → ExileLab** no navegador e confirme **Guardar pesquisa**. O link de pesquisa anterior será substituído. **Levar a busca ao Lab** mostra o link em um painel separado com a liga original. **Remover pesquisa** apaga o registro do app. O histórico normal do navegador é independente.

## Limites da integração

A seção 7, item 6 dos [termos da GGG](https://www.pathofexile.com/legal/terms-of-use-and-privacy-policy) exige autorização prévia por escrito para enquadrar conteúdo do site. O teste com a página oficial em iframe foi descartado na verificação de permissões. O uso de uma aba de navegação normal não autoriza coleta de dados.

A integração troca **uma URL de pesquisa**, sem extrair anúncios. Guardar um link não confirma estoque, não identifica uma oferta individual e não transfere rolagens para o PoB2. O comparador do Lab mantém os modelos de únicos com preços agregados, itens salvos e o contrato para lotes autorizados. A fonte remota de anúncios continua desligada.

- [MainActivity](../android/src/MainActivity.java) mantém uma única pesquisa em preferências privadas com backup automático desabilitado. A gravação requer confirmação. Não há permissão de leitura da área de transferência, armazenamento geral ou Internet solicitada pelo APK. O navegador faz as requisições.
- [Tab](../android/src/Tab.java) usa o [contrato público das Custom Tabs](https://developer.android.com/reference/androidx/browser/customtabs/CustomTabsIntent#EXTRA_SESSION) com sessão nula, sem callbacks de conteúdo. [OpenTrade](../android/src/OpenTrade.java) valida o destino e encerra a atividade de transição. Não há WebView ou ponte de JavaScript para a conta.
- [Search](../android/src/Search.java) e [market-app.js](../market-app.js) aceitam somente URLs HTTPS do Trade de PoE2 nos domínios da lista explícita. Rejeitam portas, credenciais, parâmetros de sessão, fragmentos e destinos externos. O [intent do Chrome](https://developer.chrome.com/docs/android/intents) especifica o pacote do app e inclui o endereço oficial de reserva.
- O retorno ao Lab usa um fragmento da URL em base64url. É codificação reversível, não um segredo. O navegador remove o fragmento da barra ao recebê-lo. Não são passados XML, cookies, credenciais ou conteúdo da página. A simulação no site continua enviando o XML ao motor do ExileLab quando acionada pelo usuário.

## Reproduzir e validar

A [rotina Android](../.github/workflows/android-preview.yml) executa em branch isolada, com acesso de leitura ao repositório. O artefato contém o APK e SHA256SUMS. O APK é assinado com uma chave efêmera de teste. Outra compilação pode requerer desinstalar a anterior, o que apaga a pesquisa guardada no app. Para distribuir atualizações será preciso adotar uma chave de lançamento protegida e um endereço de produção aprovado.

Em Linux com JDK 17+, Android SDK Platform 35+ e Build Tools recentes, configure `ANDROID_HOME` e rode na raiz do repositório. O último comando usa um emulador descartável já iniciado.

```bash
node --test engine/market.test.cjs engine/market-app.test.cjs
ANDROID_INSTRUMENTATION=1 bash android/build.sh
bash android/test/emulator.sh
```

O [teste nativo](../android/test/TabTest.java) foi executado no Android 15, API 35. Intercepta as intenções HTTPS no processo de teste antes de qualquer acesso externo. Verifica abertura inicial, link do app, compartilhamento de uma pesquisa de teste, gravação, reabertura, retorno e remoção. O [teste de navegador](../engine/market-browser.test.cjs) usa Chromium emulado, PoB2 local e rede externa bloqueada. Verifica os endereços, o caminho alternativo no navegador e a recuperação do formulário. O teste web completo usa `EXILE_MARKET_BROWSER_TEST=1 bash engine/build.sh`.

A homologação em dispositivo físico ainda deve conferir como o navegador instalado trata o login da prévia, a página oficial da GGG, o botão Voltar e o compartilhamento. Nenhum desses serviços externos foi automatizado pelos testes.

## Compilação validada em 27/12/2026

[Revisão a84f5ee](https://github.com/athropus/ExileLab/tree/a84f5eeab2673e3644f86187c896b27c77187a84) · [execução Android](https://github.com/athropus/ExileLab/actions/runs/52073839917) · [prévia web](https://exilelab-616nqofsc-rcc6.vercel.app/?lab_app=android)

Foram aprovados os 24 testes de domínio e integração, o contrato Java, a instalação e instrumentação no emulador, a simulação do PoB2 e o teste de navegador com recuperação do formulário em 320 px. Assinaturas do APK verificadas nos esquemas v2 e v3.

SHA-256 do APK entregue em 27/12/2026

`6941cbdfddede0c9e914fd8adbe94b7b460450e609e90debb0a43529d1465754`
