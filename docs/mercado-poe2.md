# ExileLab · Mercado de equipamentos do Path of Exile 2

## Comparar itens no PC

1. Abra **Mercado** na barra superior. Se for o primeiro acesso neste navegador, importe o código ou arquivo do PoB2 e volte ao Mercado.
2. No anúncio do Trade, use **Copiar item** na extensão. Prefira o texto completo em inglês ou no formato do PoB2. O link da busca não contém os atributos da peça.
3. Em **Colar item**, use **Ctrl + V**. Repita para incluir até oito peças. Se vier um preço no texto, ele aparece ao lado do nome. A comparação funciona também sem preço.
4. Confira **Equipamento** e **Habilidade**. Ao colar dois tipos de peça, selecione uma na lista para trocar de grupo. Para anéis, confira qual dos dois será substituído.
5. Pressione **Ctrl + Enter** para comparar. O Lab envia o XML e o texto das peças selecionadas ao motor de cálculo, sem alterar a build original.

O ranking considera apenas trocas sem pendências. **DPS parcial** indica que o motor não conseguiu simular algum modificador. **DPS hipotético** pode indicar requisitos de equipamento que o personagem ainda não cumpre. Confira o aviso de cada peça e as perdas de resistência.

Use **Voltar aos itens** para mudar a prioridade ou comparar outra peça. A lista e as escolhas ficam na memória da aba para cada build. Recarregar a página limpa a lista. Para montar uma busca, abra **Buscar no Trade**. Os filtros manuais continuam ali.

**Atualização para Android** · [Aplicativo de prévia, instalação, permissões e testes](android-mercado.md). A seção 7, item 6 dos termos da GGG exige autorização prévia por escrito para enquadrar conteúdo do site. A integração usa abas do navegador e compartilhamento voluntário de links de pesquisa.

**Relatório de engenharia • 27 de dezembro de 2026 • Prévia em `feat/mercado-pob2`**
Base da auditoria em [78c344c](https://github.com/athropus/ExileLab/tree/78c344cf9dab092c679224c7e0e3b25e0f89ba3b). Produção preservada. As conclusões valem para as revisões, regras e respostas consultadas nesta data.

## A. O que foi confirmado

O ExileLab já consegue consultar **preços agregados reais** por liga, encontrar modelos de equipamentos únicos e calcular trocas no Path of Building Community para PoE2. Na prévia, uma consulta a *Conquerors of Wraeclast* retornou **191 referências de armas únicas, 16 com base de Quarterstaff**. São linhas de um catálogo da liga. Várias podem representar variantes do mesmo único. Uma linha não identifica o vendedor, as rolagens de uma peça à venda ou a disponibilidade para compra.

| O que a pessoa quer fazer | Resultado nesta versão | Confiança |
|---|---|---|
| Buscar únicos dentro do Lab | Filtrar catálogo, orçamento e nível, simular o modelo do PoB2, ordenar e abrir a pesquisa oficial pelo nome e base | Preço de referência real. Valores dos modificadores teóricos |
| Buscar um bastão raro sem traduzir afixos | O Lab mede modificadores no PoB2 e prepara uma busca ponderada para abrir no Trade | Link gerado e decodificado em teste. Aceitação externa sujeita ao site e à conta |
| Comparar itens guardados | Usa as versões atual, experimental e alvo que têm itens PoB2 compatíveis | Sem preço de mercado |
| Receber dezenas de itens estruturados | Importação de lote JSON e adaptador para provedor autorizado, com o mesmo contrato | Integração testada com dados de laboratório |
| Ver raros individuais à venda, com preço e destino do anúncio, sem sair do Lab | Pendente de um provedor com direito de fornecer os dados | Adaptador remoto desligado. Nenhuma oferta de vendedor foi inventada |

A distinção central é entre **recuperar anúncios** e **calcular o efeito de cada peça**. O PoB2 resolve a segunda parte. O endpoint de abas públicas da GGG está documentado para PoE1. O histórico de câmbio traz agregados por hora. Não encontrei na referência pública da GGG um serviço de busca de anúncios de equipamentos de PoE2 com autorização transferível ao ExileLab. A página de desenvolvedores informava que novos cadastros estavam suspensos na consulta. Isso pode mudar.

O [poe.ninja](https://poe.ninja/docs/api) permite o uso externo dos recursos econômicos documentados. Esse caminho entrou na prévia. A presença de uma integração em outro aplicativo, um pacote MIT, uma sessão pessoal ou um servidor próprio não dá permissão para redistribuir resultados do Trade. A possibilidade de parceria continua aberta.

## B. Evidências, versões e método

- **GGG** · [Política de aplicações e recursos disponíveis](https://www.pathofexile.com/developer/docs), [referência por jogo](https://www.pathofexile.com/developer/docs/reference), [dados oficiais](https://www.pathofexile.com/developer/docs/data) e [termos, especialmente seções 7, 22, 23 e 24](https://www.pathofexile.com/legal/terms-of-use-and-privacy-policy). Conferir novamente antes de habilitar qualquer origem. A política distingue recursos documentados de interfaces internas e trata de identificação, limites e acesso.
- **Economia** · [API do poe.ninja](https://poe.ninja/docs/api). Permite as rotas econômicas listadas, recomenda backend com identificação, validação condicional e cache. Atualização dos dados de PoE2 aproximadamente horária. Não há garantia de estabilidade. Perfis, builds e autenticação internos estão excluídos.
- **Exile Companion** · [Google Play](https://play.google.com/store/apps/details?id=com.poe2companion.app), [App Store](https://apps.apple.com/us/app/exile-companion-poe-1-2/id6742854786), [consulta de preço](https://exilecompanion.com/price-checker), [planejador](https://exilecompanion.com/build-planner), [privacidade](https://exilecompanion.com/privacy), [termos](https://exilecompanion.com/terms) e [relato do desenvolvedor sobre upgrades](https://www.reddit.com/r/pathofexile2builds/comments/1xzifnq/update_my_mobile_build_planner_now_finds_trade/). As páginas descrevem o produto. Elas não revelam um contrato de integração.
- **Código** · A seção C referencia arquivos de cada projeto em um commit fixo. A seção E usa a versão do ExileLab anterior à alteração. A seção H separa testes sintéticos, resposta de rede e validação local de um backup.
- **Limites do método** · Leitura de material público, código licenciado e dados do próprio projeto. Nenhum binário proprietário desmontado, tráfego privado interceptado, cookie requisitado, desafio automatizado ou endpoint interno do Trade consultado. Não houve contato externo em nome do projeto.

## C. Comparação entre os projetos

| Projeto e responsáveis | Cliente e serviços | Caminho dos dados | Cálculo, cache e limites |
|---|---|---|---|
| Exile Companion · AES Tech AB | Android e iOS. OCR local por padrão, Google Cloud Vision opcional, Sentry, AdMob e RevenueCat declarados | O produto diz exibir resultados do comércio oficial, reconhecer afixos e abrir a pesquisa. O fornecedor declara que a sessão fica no aparelho | Servidor próprio para câmbio, oportunidades e PoB. Builds em memória durante a edição. Limite por IP declarado. Versão do motor, fila, TTL e rota exata de cada oferta desconhecidos |
| [Sidekick](https://github.com/Sidekick-Poe/Sidekick/tree/7b9dce288bbfcb5138f752be57651735d9d3767f) · Sidekick-Poe, crédito MIT a Dominique Alexandre | C# e .NET, Avalonia, WebView, serviços injetados e clientes HTTP | Texto do equipamento passa por estágios de parsing, normalização de estatísticas e montagem da pesquisa. O cliente obtém identificadores e busca objetos em seguida | Controle sincronizado com respostas do servidor. Há infraestrutura de cache de arquivos. O trecho de preço não demonstra recálculo integral por build |
| [Exiled Exchange 2](https://github.com/Kvan7/Exiled-Exchange-2/tree/a025aebee21c7cda8076186806df482bba791204) · Kvan7, linhagem de Alexander Drozdov | Electron com processo principal e sobreposição, Vue 3, TypeScript, Vite e internacionalização | Parser de texto, estatísticas, aumentos e filtros. O processo principal oferece uma ponte HTTP local. O renderer trata consultas, IDs e resultados | Cache em memória com hash, TTL de 300 s quando há limitadores e zero caso contrário. Limpeza por moeda e espera coordenada. Comparação de preço não prova simulação da build |
| [Path of Building Community PoE2](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/tree/fe64d19f40608af7595d4a737441c7651aa33e2f) · comunidade, crédito a David Gowor | Lua e ambiente nativo. Execução sem interface via HeadlessWrapper | Interpreta XML, gemas, base e modificadores. Módulos próprios geram pesos de busca e coordenam requisições e detalhes | Motor de efeitos, requisitos e substituição. Limitação e fila separadas da parte de cálculo. A prévia usa somente o motor e os metadados necessários |
| [Xiletrade](https://github.com/maxensas/xiletrade/tree/7f3041dcc4631f704f7387263054bc3f8edb2dc6) · maxensas, Michaël Rosell | C# e .NET, frontends WPF e Avalonia, biblioteca com injeção de dependências, CommunityToolkit.Mvvm, SharpCompress e Raffinert.FuzzySharp | Serviço de consulta e hidratação em páginas com até 10 elementos na revisão examinada | Rastreador de limites próprio. Sem evidência suficiente de TTL global de anúncios, servidor de revenda ou cálculo individual com PoB2 nesse fluxo |

### O que os arquivos comprovam

**Exile Companion 6.4.2.** O histórico público do iOS consultado mostrava 6.4.1. A página Android confirmou produto, pacote e empresa, sem comprovação pública da revisão 6.4.2. Não localizei repositório-fonte oficial atribuível a essa versão. O relato do desenvolvedor descreve a seleção de posição e orçamento, ponderação pelo PoB, busca e recálculo das trocas. Também relata uma busca mais simples sem login. São declarações do fornecedor. É plausível que o dispositivo faça parte das consultas, mas a existência de `api.exilecompanion.com` só confirma os serviços declarados. Framework do cliente, banco, protocolo privado, cache e termos de autorização do fornecedor continuam sem verificação. Tratar como proprietário.

**Sidekick.** [Dependências da interface](https://github.com/Sidekick-Poe/Sidekick/blob/7b9dce288bbfcb5138f752be57651735d9d3767f/src/Sidekick.Avalonia/Sidekick.Avalonia.csproj), [pipeline de leitura](https://github.com/Sidekick-Poe/Sidekick/blob/7b9dce288bbfcb5138f752be57651735d9d3767f/src/Sidekick.Game.Parser/ItemParser.cs#L32-L50), [estatísticas](https://github.com/Sidekick-Poe/Sidekick/blob/7b9dce288bbfcb5138f752be57651735d9d3767f/src/Sidekick.Game.Parser/StatParser.cs), [serviço de trade](https://github.com/Sidekick-Poe/Sidekick/blob/7b9dce288bbfcb5138f752be57651735d9d3767f/src/Sidekick.Apis.Poe.Trade/ItemTradeService.cs#L37-L150), [handler HTTP](https://github.com/Sidekick-Poe/Sidekick/blob/7b9dce288bbfcb5138f752be57651735d9d3767f/src/Sidekick.Apis.Poe.Trade/Clients/TradeApiHandler.cs), [limite sincronizado](https://github.com/Sidekick-Poe/Sidekick/blob/7b9dce288bbfcb5138f752be57651735d9d3767f/src/Sidekick.Apis.Common/Limiter/ServerSynchronizedRateLimiter.cs) e [cache](https://github.com/Sidekick-Poe/Sidekick/blob/7b9dce288bbfcb5138f752be57651735d9d3767f/src/Sidekick.Common/Cache/CacheProvider.cs). A separação entre parsing, busca e detalhes permite rejeitar uma peça sem perder o lote. A existência de clientes econômicos separados não comprova que redistribuam anúncios.

**Exiled Exchange 2.** [Processo principal](https://github.com/Kvan7/Exiled-Exchange-2/blob/a025aebee21c7cda8076186806df482bba791204/main/package.json), [renderer](https://github.com/Kvan7/Exiled-Exchange-2/blob/a025aebee21c7cda8076186806df482bba791204/renderer/package.json), [ponte](https://github.com/Kvan7/Exiled-Exchange-2/blob/a025aebee21c7cda8076186806df482bba791204/main/src/proxy.ts), [parser](https://github.com/Kvan7/Exiled-Exchange-2/blob/a025aebee21c7cda8076186806df482bba791204/renderer/src/parser/Parser.ts), [modificadores](https://github.com/Kvan7/Exiled-Exchange-2/blob/a025aebee21c7cda8076186806df482bba791204/renderer/src/parser/modifiers.ts), [traduções](https://github.com/Kvan7/Exiled-Exchange-2/blob/a025aebee21c7cda8076186806df482bba791204/renderer/src/parser/stat-translations.ts), [aumentos](https://github.com/Kvan7/Exiled-Exchange-2/blob/a025aebee21c7cda8076186806df482bba791204/renderer/src/parser/augment-builder.ts), [construção da busca](https://github.com/Kvan7/Exiled-Exchange-2/blob/a025aebee21c7cda8076186806df482bba791204/renderer/src/web/price-check/trade/pathofexile-trade.ts#L576), [recepção](https://github.com/Kvan7/Exiled-Exchange-2/blob/a025aebee21c7cda8076186806df482bba791204/renderer/src/web/price-check/trade/pathofexile-trade.ts#L1295), [cache](https://github.com/Kvan7/Exiled-Exchange-2/blob/a025aebee21c7cda8076186806df482bba791204/renderer/src/web/price-check/trade/Cache.ts) e [limites](https://github.com/Kvan7/Exiled-Exchange-2/blob/a025aebee21c7cda8076186806df482bba791204/renderer/src/web/price-check/trade/RateLimiter.ts). Um processo Electron local explica capacidades que a página web isolada não tem. Não foi verificado um servidor remoto licenciando o catálogo.

**PoB2 v0.27.0.** [Inicialização](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/fe64d19f40608af7595d4a737441c7651aa33e2f/src/HeadlessWrapper.lua#L56-L67), [pesos](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/fe64d19f40608af7595d4a737441c7651aa33e2f/src/Classes/TradeQueryGenerator.lua#L177), [busca](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/fe64d19f40608af7595d4a737441c7651aa33e2f/src/Classes/TradeQuery.lua#L898), [fila](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/fe64d19f40608af7595d4a737441c7651aa33e2f/src/Classes/TradeQueryRequests.lua), [limites](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/fe64d19f40608af7595d4a737441c7651aa33e2f/src/Classes/TradeQueryRateLimiter.lua#L116), [calculador](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/fe64d19f40608af7595d4a737441c7651aa33e2f/src/Modules/Calcs.lua#L91), [requisitos](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/fe64d19f40608af7595d4a737441c7651aa33e2f/src/Modules/CalcPerform.lua#L2124), [flags do efeito ativo](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/fe64d19f40608af7595d4a737441c7651aa33e2f/src/Modules/CalcActiveSkill.lua#L178-L187), [implícitos](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/fe64d19f40608af7595d4a737441c7651aa33e2f/src/Classes/Item.lua#L1400), [runas](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/fe64d19f40608af7595d4a737441c7651aa33e2f/src/Classes/Item.lua#L2337) e [variações de forja](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/fe64d19f40608af7595d4a737441c7651aa33e2f/src/Modules/ItemTools.lua#L209). O mesmo mecanismo de cálculo que lê o item é usado para validar a troca. Os arquivos de consulta são evidência de arquitetura. O ExileLab não invoca a rede de Trade deles.

**Xiletrade.** [Dependências](https://github.com/maxensas/xiletrade/blob/7f3041dcc4631f704f7387263054bc3f8edb2dc6/src/Xiletrade.Library/Xiletrade.Library.csproj), [serviço](https://github.com/maxensas/xiletrade/blob/7f3041dcc4631f704f7387263054bc3f8edb2dc6/src/Xiletrade.Library/Services/PoeApiService.cs), [controle de frequência](https://github.com/maxensas/xiletrade/blob/7f3041dcc4631f704f7387263054bc3f8edb2dc6/src/Xiletrade.Library/Models/Poe/Domain/RateLimitTracker.cs) e [estrutura do projeto](https://github.com/maxensas/xiletrade/blob/7f3041dcc4631f704f7387263054bc3f8edb2dc6/README.md). O tamanho da página é uma decisão local do cliente, sem garantia para o ExileLab.

## D. Reutilização e permissões

| Material | Decisão de engenharia |
|---|---|
| [MIT do PoB2](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/fe64d19f40608af7595d4a737441c7651aa33e2f/LICENSE.md) e dependências | Manter avisos e licenças. O build fixa o PoB2, LuaJIT e lua-utf8 por revisão e inclui os avisos no runtime. Há uma cópia pública da licença do PoB2 na prévia. Auditar separadamente o conteúdo de jogo antes de distribuir |
| [MIT do Sidekick](https://github.com/Sidekick-Poe/Sidekick/blob/7b9dce288bbfcb5138f752be57651735d9d3767f/LICENSE) e [MIT do Exiled Exchange 2](https://github.com/Kvan7/Exiled-Exchange-2/blob/a025aebee21c7cda8076186806df482bba791204/LICENSE) | Partes cobertas podem ser adaptadas preservando os avisos aplicáveis. Avaliar a licença de cada dependência, tradução, arquivo de dados e ativo. A implementação desta branch é própria |
| Xiletrade | [Interface GPLv3](https://github.com/maxensas/xiletrade/blob/7f3041dcc4631f704f7387263054bc3f8edb2dc6/licenses/LICENSE_Xiletrade), [biblioteca LGPLv3](https://github.com/maxensas/xiletrade/blob/7f3041dcc4631f704f7387263054bc3f8edb2dc6/licenses/LICENSE_XiletradeLibrary). O README classifica o gerador como GPLv3, enquanto [o arquivo específico](https://github.com/maxensas/xiletrade/blob/7f3041dcc4631f704f7387263054bc3f8edb2dc6/licenses/LICENSE_XiletradeJson) contém MIT. Esclarecer com o mantenedor antes de copiar. Não incluído |
| Companion e bancos de terceiros | Sem licença de integração confirmada. Negociar um contrato explícito de pesquisa, uso de resultados, cache, atribuição e expiração. Termos do Companion vedam automação do serviço |
| Nome, arte e dados de jogo | Direitos independentes da licença do código. Sem novas imagens de equipamentos extraídas ou espelhadas. Usar arte própria ou de origem com licença confirmada. A interface existente de inventário permanece separada |

Esta é uma triagem técnica de permissões. Antes de um lançamento público, validar a cadeia de direitos da origem, dos dados derivados e do uso pretendido com os respectivos titulares.

## E. Auditoria do ExileLab

Base examinada em [index.html](https://github.com/athropus/ExileLab/blob/78c344cf9dab092c679224c7e0e3b25e0f89ba3b/index.html), [workspace.js](https://github.com/athropus/ExileLab/blob/78c344cf9dab092c679224c7e0e3b25e0f89ba3b/workspace.js#L330-L387), [adaptador Lua](https://github.com/athropus/ExileLab/blob/78c344cf9dab092c679224c7e0e3b25e0f89ba3b/engine/calculate.lua#L115-L196), [validação da função](https://github.com/athropus/ExileLab/blob/78c344cf9dab092c679224c7e0e3b25e0f89ba3b/engine/handler.cjs), [empacotamento](https://github.com/athropus/ExileLab/blob/78c344cf9dab092c679224c7e0e3b25e0f89ba3b/engine/build.sh) e [servidor local](https://github.com/athropus/ExileLab/blob/78c344cf9dab092c679224c7e0e3b25e0f89ba3b/engine/local.cjs). A tabela distingue falhas reproduzidas de riscos do desenho. O fluxo manual continua disponível como compatibilidade. As garantias abaixo se referem ao painel novo.

| Variável | Causa encontrada na base | Resposta na branch e risco residual |
|---|---|---|
| Backup grande | [Escolha e decodificação](https://github.com/athropus/ExileLab/blob/78c344cf9dab092c679224c7e0e3b25e0f89ba3b/index.html#L162-L170) aceitavam até 160 milhões de bytes na seleção, mas recusavam texto com mais de 80 milhões de caracteres | Para o formato reconhecido, lê no máximo os primeiros 4 MB e isola o XML da build atual. Mostra aviso. O modo leve não restaura cenários, edições e históricos. Outras ordens de campos podem exigir um export menor |
| Build e habilidade | [Seleção de grupos](https://github.com/athropus/ExileLab/blob/78c344cf9dab092c679224c7e0e3b25e0f89ba3b/index.html#L380) depende do grupo marcado pelo XML. É possível exportar o ataque básico como principal e ter a habilidade real em outro grupo | No conjunto ativo, ignora grupos desabilitados, removidos e de outro conjunto. Preserva a escolha válida, exceto ataque padrão. Sugestão visível por tags, nível, qualidade, suportes e inclusão no DPS. A escolha é editável. Habilidades acionadas e grupos com múltiplos efeitos exigem conferir o seletor |
| Etapa do golpe | [Código do motor](https://github.com/athropus/ExileLab/blob/78c344cf9dab092c679224c7e0e3b25e0f89ba3b/engine/calculate.lua#L117-L128) consultava flags no objeto da habilidade. Na revisão fixada os sinalizadores pertencem ao conjunto de estatísticas do efeito | Resolve o conjunto efetivo e confere o ID, a parte, o conjunto de armas e a etapa antes e depois. Mantém a configuração do XML ou seleciona a etapa explicitamente |
| Base desconhecida | [Mapa móvel](https://github.com/athropus/ExileLab/blob/78c344cf9dab092c679224c7e0e3b25e0f89ba3b/index.html#L681-L695) enumerava quatro famílias de bastões e seus apelidos. O [formulário](https://github.com/athropus/ExileLab/blob/78c344cf9dab092c679224c7e0e3b25e0f89ba3b/index.html#L628) iniciava com categoria e liga fixas | Classifica pelo catálogo gerado pelo PoB2. A base é resolvida outra vez pelo motor. Base divergente, desconhecida ou ambígua sai da recomendação. A cobertura continua dependente da versão do PoB e do mapeamento de categorias |
| PT-BR e inglês | [Normalizador legado](https://github.com/athropus/ExileLab/blob/78c344cf9dab092c679224c7e0e3b25e0f89ba3b/index.html#L695-L785) usa grafias, expressões regulares e contexto. Uma tradução parcial altera o significado de uma linha | As consultas trabalham com IDs de estatísticas e rótulos localizados disponíveis. O contrato exige linhas canônicas em inglês preparadas pela origem. O usuário não traduz. Um texto arbitrário em português continua fora desse contrato |
| Implícitos, explícitos, híbridos e encantamentos | Contar linhas como afixos confunde um híbrido com dois mods. Uma propriedade exibida da arma pode já incluir bônus locais | A origem declara tipo e linhas de cada grupo. Preserva a ordem interna, calcula a seção de implícitos e verifica as contagens por tipo no PoB2. Não infere tier, prefixos ou sufixos livres pela contagem de linhas |
| Runas, núcleos de alma, efeitos vinculados | [Leitor móvel](https://github.com/athropus/ExileLab/blob/78c344cf9dab092c679224c7e0e3b25e0f89ba3b/index.html#L723-L785) tentava deduzir a origem dos efeitos pela posição e pelo texto | Encaixes, nomes de aumentos e efeitos são campos separados. Efeito vinculado fora de runa é recusado. Linha incompreendida pelo motor vai para revisão. Identidade de cada efeito e ativação condicional ainda dependem da origem e do motor |
| Qualidade, corrupção, espelhamento, raridade e nível | Inferir qualidade com dano físico ou raridade por linhas mistura propriedades finais, base e modificadores. Nível do item e nível para equipar têm usos distintos | Campos estruturados obrigatórios e comparação do resultado nativo. Modelos de únicos usam nome e base correspondentes. Corrupção ou variante agregada sem modelo seguro é excluída. Raros individuais precisam dos valores reais |
| Atributos e habilidades desativadas | [Alertas anteriores](https://github.com/athropus/ExileLab/blob/78c344cf9dab092c679224c7e0e3b25e0f89ba3b/index.html#L955-L969) consideravam totais e moviam avisos no ranking. Um DPS positivo pode coexistir com gemas inviáveis | Consulta requisitos por fonte, multiplicadores e exceções, compara efeitos ativos e marca perdas. Falta de atributo, habilidade perdida, nível inválido, linha incompatível ou reserva negativa deixa o item sem nota. Suportes com o mesmo efeito e exceções raras precisam de testes adicionais |
| Dano da arma e dano da build | [Nota antiga](https://github.com/athropus/ExileLab/blob/78c344cf9dab092c679224c7e0e3b25e0f89ba3b/index.html#L941-L954) usava TotalDPS e outros termos, com teto de resistência fixo de 75. O DPS local da arma é insuficiente para prever a troca | Recalcula CombinedDPS da habilidade escolhida com a mesma configuração e expõe dano de acerto, velocidade, crítico e recursos. Usa limites de resistência retornados quando disponíveis. O resultado depende dos buffs, alvo e condições do XML |
| Preço, moeda e decimais | [Orçamento legado](https://github.com/athropus/ExileLab/blob/78c344cf9dab092c679224c7e0e3b25e0f89ba3b/index.html#L846) usa conversão numérica e separa moedas. Uma vírgula ou cotação estrangeira pode remover candidatos corretos | Aceita ponto ou vírgula decimal, até seis casas, sem separadores de milhar. Divine, Exalted e Chaos. Usa a mesma liga, moeda primária e hora da consulta. Descarte individual sem cotação. Ouro de retirada e taxas não entram sem fonte |
| Liga, patch, URL e filtros | [Link legado](https://github.com/athropus/ExileLab/blob/78c344cf9dab092c679224c7e0e3b25e0f89ba3b/index.html#L674) valida domínio e início de caminho sem comparar a liga. [Gerador](https://github.com/athropus/ExileLab/blob/78c344cf9dab092c679224c7e0e3b25e0f89ba3b/index.html#L898-L926) produz um endereço de pesquisa, sem retorno de anúncios | Lê lastLeague, valida o catálogo de preços, exige realm poe2 e árvore 1_0 no lote, verifica revisão do motor. Diferencia pesquisa de oferta. O patch exato do servidor de jogo continua a exigir homologação independente |
| Rede, CORS, limites e tempo | A página não tem um serviço autorizado de resultados do Trade. A política de origem do navegador e o controle de acesso do fornecedor são questões distintas. A espera antiga do cliente e o corte do processo Lua divergiam | Mesma origem para a interface. Destinos fixos no servidor. Cancelamento, limites de tamanho, deduplicação, Retry-After e erros parciais. O processo tem 25 s e a tela aguarda até 36 s por cálculo. O cancelamento no cliente pode não interromper processamento já iniciado |
| Execução local e regressões | [Rotas locais](https://github.com/athropus/ExileLab/blob/78c344cf9dab092c679224c7e0e3b25e0f89ba3b/engine/local.cjs) e cópia explícita de arquivos no build podiam divergir. A URL com parâmetros de versão podia falhar localmente | Servidor local separa parâmetros e caminho. Empacotamento inclui scripts, catálogo e endpoints. Testes de regressão e do navegador rodam durante a construção da prévia |

### Um caso que altera a recomendação

Um export real, mantido fora deste repositório, indicava o ataque padrão no grupo 1. A heurística selecionou a habilidade de ataque ativa com suportes no grupo 6, Tempest Flurry. A tela explica a sugestão e deixa o XML intacto. Não há regra que procure um nome específico. O teste sintético altera a escolha explícita e desliga grupos para verificar que o resultado muda com a entrada. Uma pessoa pode priorizar outra habilidade mesmo com menos suportes. A configuração manual prevalece.

## F. Arquitetura recomendada e alternativas

```mermaid
flowchart TD
    A["Build e posição"] --> B["Perfil e orçamento"]
    B --> C{"Origem escolhida"}
    C --> D["Economia agregada"]
    C --> E["Lote ou provedor autorizado"]
    C --> F["Itens salvos"]
    C --> G["Busca guiada"]
    D --> H["Modelo de único do PoB2"]
    E --> I["Validação e câmbio"]
    G --> J["Pesos por modificador"]
    J --> K["Pesquisa no Trade"]
    F --> L["Troca individual no PoB2"]
    I --> L
    H --> L
    L --> M{"Requisitos e efeito válidos"}
    M -->|Sim| N["Ranking e comparação"]
    M -->|Não| O["Revisão com motivo"]
```

Separar o leitor de build, o contrato de mercado, o avaliador e a apresentação possibilita trocar a origem sem reimplementar o cálculo. A disponibilidade de um serviço de preços não habilita automaticamente o serviço de anúncios.

| Alternativa | Viabilidade, permissão e dependências | Desempenho, custos e operação |
|---|---|---|
| API oficial da GGG | Útil para dados documentados, inclusive histórico de moedas. Reavaliar se surgir escopo para anúncios de PoE2 ou autorização específica | Sem custo de licença presumido. Requer identidade do cliente quando exigida, limites dinâmicos, rotação de segredos e adaptação às alterações. Escala limitada pela cota |
| Economia do poe.ninja | Integrada para indicadores por liga e únicos. Respeitar política e atribuição. Outros agregadores, como PoE2Scout, exigem confirmar cobertura e termos de redistribuição de cada campo | Poucas chamadas com cache por liga e categoria. Baixo custo marginal e defasagem esperada. Revalidar o esquema porque não há SLA |
| Provedor com contrato ou parceria | Caminho recomendado para rolagens, preço e disponibilidade por peça. Exigir direito de origem, uso para cálculo, apresentação e link. Propor integração a mantenedores sem compartilhar conta | Custo contratual desconhecido. Buscar índices na origem, impor cotas, autenticação no backend, descarte rápido e trilha de revogação. Escala depende do fornecedor |
| Bibliotecas abertas e PoB2 | Adotado o motor na versão fixa. Parsers abertos úteis para estudar formatos e testes. Dependências C# ou Electron não são intercambiáveis com uma página web | Custo por lote de simulação e por atualização do jogo. Isolar processos, limitar tempo e memória, preservar avisos e validar cada nova versão |
| Arquivo estruturado ou integração local | Viável para export de fonte com direitos e dados próprios. Não requer copiar cada item. Usuário controla o arquivo e sua proveniência | Sem custo de inventário no servidor. Limites por tamanho e prazo. Arquivo pode ser adulterado e servir como ensaio. Não comprova disponibilidade |
| Aplicativo local ou extensão | Possível para importar material próprio e executar PoB2 localmente. Sem autorização para automação do Trade. OCR de imagem fornecida voluntariamente seria auxiliar | Distribuição, assinatura, atualizações e suporte por plataforma. Reduz envio de XML, mas aumenta consumo do dispositivo e é menos adequado para Android |
| Backend próprio e fila de cálculo | Backend de mesma origem implantado em prévia. Worker persistente útil se o carregamento do PoB dominar. Uma máquina extra não altera as permissões de dados | Comparar instâncias sob demanda com fila por usuário e trabalhadores aquecidos. Limitar concorrência, isolar builds e limpar estado entre usuários. Custo fixo só se justifica com métricas |
| Pesquisa assistida com navegação oficial | Implementada como opção imediata para raros. Gera localmente o link filtrado e deixa a abertura com a pessoa | Baixo custo, uma calibração quando aplicável. Filtros e login dependem do Trade. Sem extração automática ou ranking de anúncios por essa via |

**Decisão.** Manter funções sob demanda na fase piloto, com lotes sequenciais de até oito trocas por execução. O adaptador aceita até 40 anúncios por consulta. Para os modelos teóricos, a seleção inicial começa pelos mais observados e simula 16 por página. O ranking reúne as páginas já avaliadas. A indicação do total evita apresentar uma amostra como o melhor item de toda a liga.

## G. Prova de conceito e protocolo de integração

[Prévia protegida da implementação testada](https://exilelab-1ygesg1g7-rcc6.vercel.app/) · [Revisão de código e55845d](https://github.com/athropus/ExileLab/tree/e55845dc7e28d793bb08423fb92ea0130b5096b0) · [Diferenças desde a auditoria](https://github.com/athropus/ExileLab/compare/78c344cf9dab092c679224c7e0e3b25e0f89ba3b...e55845dc7e28d793bb08423fb92ea0130b5096b0)

### Como experimentar

1. Abrir a prévia com acesso à equipe da Vercel. A prévia tem armazenamento separado da produção. Importar um XML do PoB2 ou um backup do Lab. Manter a versão importada sem alterações manuais para garantir a correspondência do XML.
2. Abrir **Pesquisar no mercado** no painel de equipamentos ou entrar pelo equipamento desejado. Conferir liga, posição, tipo, habilidade, golpe e equipamento atual.
3. Definir orçamento e prioridade. Em **Únicos · preços de referência**, tocar em **Pesquisar e simular**. Expandir a comparação para ver valores atuais, valores da troca, variações e os dois itens. O link do único abre uma pesquisa por nome e base.
4. Para bastões raros, escolher **Arma principal**, **Bastão de combate** e **Raros · busca guiada no Trade**. A ação **Preparar busca de raros** exibe pesos calculados ou sugeridos e permite abrir o Trade. Quando o site não aceita pesos, a pesquisa simples permanece disponível.
5. Para avaliar um lote de uma fonte própria, escolher **Lote de ofertas em JSON**. A opção **Anúncios autorizados** aparece somente se o servidor comunicar um conector configurado. A opção **Filtros manuais** preserva o acesso ao comparador anterior.

### O que mudou

| Arquivo | Responsabilidade |
|---|---|
| [market-core.js](../market-core.js) | Importação limitada, perfil, montagem de item, custo, rejeições, pontuação e ranking |
| [market-ui.js](../market-ui.js), [market.css](../market.css), [index.html](../index.html), [workspace.js](../workspace.js) | Formulário responsivo, controles de fonte, explicação de habilidade, links, cancelamento, estado por consulta e comparação expansível |
| [engine/economy.cjs](../engine/economy.cjs) | Rotas econômicas permitidas, câmbio e catálogo resumido, cache, limites e validação |
| [engine/listings.cjs](../engine/listings.cjs) | Contrato de parceiro, origem exclusiva configurada no servidor, envio de filtros e validação de lotes |
| [engine/market.lua](../engine/market.lua), [engine/calculate.lua](../engine/calculate.lua), [engine/handler.cjs](../engine/handler.cjs) | Execução headless, modelos de únicos, substituição individual, requisitos e verificação da seleção |
| [engine/tree-export.lua](../engine/tree-export.lua), [engine/build.sh](../engine/build.sh), [engine/local.cjs](../engine/local.cjs) | Catálogo derivado do mesmo motor, empacotamento, rotas e testes |

### Fronteiras de dados

- `GET /api/economy` lista ligas. Com `league`, retorna moeda primária e taxas. Com `kind`, agrega as referências da categoria. Somente os três tipos de rota econômica necessários foram implementados. O navegador não faz consultas autenticadas a sites externos.
- `GET /api/listings` expõe apenas o estado do conector. Sem fonte, retorna `{"active":false}`. O POST desabilitado responde 503. O cliente não recebe token nem pode escolher um domínio.
- `POST /api/calculate` recebe XML, grupo, seleção e um lote. O XML vai para o motor do próprio Lab, inclusive quando se escolhem itens salvos. Não é um modo offline. O código não persiste nem imprime o XML no servidor. Qualquer observabilidade futura deve excluir os corpos das requisições. O navegador rejeita resultados de outra revisão, hash de build, grupo, conjunto, posição, ordem ou cenário.
- `POST /api/listings` repassa somente a consulta validada para `/v1/listings/search` da origem autorizada. O provedor não recebe XML, nome da conta, credenciais do jogador ou o histórico de comparações.

**Contrato de consulta.** Tipos simplificados para documentar o protocolo próprio. A autoridade de validação está em `filters`, `normalizeFeed` e `encodeItem`. O [teste do contrato](../engine/market.test.cjs) contém exemplos sintéticos executáveis.

```ts
type Currency = 'divine' | 'exalted' | 'chaos'
type Query = {
  schema: 'exilelab/query/1'
  realm: 'poe2'
  treeVersion: '1_0'
  league: string
  slot: string
  category: string
  maxLevel: number
  currency: Currency
  cap: number | null
  weights: Array<{ id: string, weight: number }>
  limit: 40
}
type Batch = {
  schema: 'exilelab/listings/1'
  realm: 'poe2'
  league: string
  treeVersion: '1_0'
  listings: Array<{
    id: string
    slot: string
    category: string
    observedAt: string
    available: true
    url: string
    price: { amount: number | string, currency: Currency }
    item: {
      name: string
      baseType: string
      baseId?: string
      rarity: 'NORMAL' | 'MAGIC' | 'RARE' | 'UNIQUE'
      quality: number
      itemLevel: number
      sockets: number
      augments: string[]
      requirements: { level: number, Str?: number, Dex?: number, Int?: number }
      mods: Array<{kind: 'implicit' | 'explicit' | 'rune' | 'enchant', lines: string[]}>
      corrupted: boolean
      mirrored: boolean
      complete: true
    }
  }>
}
```

A origem deve ser capaz de declarar item completo, efeitos de encaixes, grupo de linhas de cada afixo, nível, disponibilidade e horário ISO com fuso. O lote é limitado a 1,1 MB e 40 registros. Tolerância de relógio de 60 s no futuro e idade máxima de 15 min na entrada. ID repetido, nível excessivo, categoria divergente, preço inválido ou orçamento ultrapassado produzem descartes com motivo. A validade se refere ao instante da consulta. O link HTTPS de pesquisa oficial deve pertencer à liga. O link de oferta do parceiro deve pertencer à origem configurada e ter caminho `/offers/{identificador}`. Um arquivo local só aceita o destino oficial de pesquisa. Confirmar disponibilidade no destino antes de negociar.

**Operação do conector.** O operador registra primeiro o direito de integração e os limites contratuais. Somente então configura `EXILE_LISTINGS_ORIGIN` como origem HTTPS sem caminho, `EXILE_LISTINGS_GRANT` como referência interna da permissão e, se necessário, `EXILE_LISTINGS_TOKEN` como segredo do servidor. A referência não valida juridicamente o contrato. Sem autorização, manter as variáveis ausentes. Bloquear redirecionamentos e revisar a origem no processo de implantação. O contrato é do ExileLab. Nenhum parceiro foi apresentado como já compatível.

**Cache e falhas.** Cliente econômico identificado, cache de até 60 chaves por instância, ETag, Age, Cache-Control e 300 s por padrão. Até três consultas econômicas distintas em andamento. O conector agrupa consultas idênticas simultâneas, espera pelo menos dois segundos entre inícios diferentes e permite até duas em paralelo. As fontes podem impor pausas por 429 ou 503. Não há repetição automática. Tempo por chamada externa de 6,5 s para economia e 7 s para anúncios. Falhas de câmbio preservam itens na moeda solicitada quando há um lote. Fechar o painel ou mudar filtros invalida respostas antigas. Uma nova instância de função não compartilha os limites da anterior.

### Como o resultado é calculado

1. O catálogo identifica bases e tags de gemas, com revisão fixada. O perfil reprioriza uma seleção dos 37 modificadores de busca legados conforme tipo, tags, defesas, atributos e prioridade. Até 12 modificadores são testados individualmente quando há item de referência e a busca é guiada ou de provedor. O incremento medido por unidade orienta os pesos positivos. Sem medição útil, aparecem pesos sugeridos ou apenas categoria, nível e teto.
2. O custo convertido é `quantidade × referência da moeda de origem ÷ referência da moeda de destino`. A cotação deve pertencer à liga e ter sido consultada há no máximo uma hora. O horário de coleta não comprova a idade exata do preço subjacente. O teto vale por equipamento e usa o número antes da formatação.
3. Para cada peça, o motor cria um ambiente de cálculo com a troca em uma só posição. Confere se a peça realmente entrou, preserva a habilidade e compara requisitos. Um erro fica restrito à peça. O modelo de único usa a definição do PoB2 e suas seleções padrão. Na segunda etapa de forja, exige caminho único, implícitos coincidentes e base final confirmada. Uma linha de preço nunca fornece rolagens individuais.
4. O painel exige DPS combinado positivo como referência e após a troca. A lista de revisão mantém motivos e comparações possíveis, sem nota. Os demais recebem uma nota relativa. Valores negativos descrevem perdas. O DPS local da arma não é usado como substituto do dano da habilidade.

| Prioridade | Dano | Defesa | Recursos | Utilidade |
|---|---:|---:|---:|---:|
| Equilíbrio e custo-benefício | 49% | 29% | 13% | 9% |
| Dano | 81% | 7% | 6% | 6% |
| Defesa | 12% | 70% | 13% | 5% |
| Mana e Spirit | 18% | 12% | 65% | 5% |

Os pesos são uma decisão ajustável de produto. A nota é expressa em pontos. Dano mede a variação percentual de CombinedDPS. Velocidade, crítico, níveis, efeitos de dano e sinergias contribuem pelo cálculo nativo. Defesa agrega ES, vida, EHP e resistências com teto. Recursos agregam regeneração, dreno, ganho por acerto, gasto, mana total e Spirit livre. Utilidade pondera choque, acúmulo de congelamento e eletrocussão e movimento. Os termos usam escalas e limites descritos em `score`. Custo-benefício ordena ganhos positivos por unidade da moeda selecionada. Atributos funcionam como requisitos e influenciam o motor. Não há bonificação arbitrária pelo número bruto de atributos.

Riscos de interpretação incluem sobreposição entre vida e EHP, resistência já refletida no EHP, afecções condicionais, consumo de mana sustentado e tempo real de buffs. A pontuação é heurística. As colunas de valores antes e depois são o instrumento para conferir cada recomendação.

## H. Testes, dados observados e reprodução

**Validação da revisão e55845d.** A execução da prévia terminou com sucesso. Os exemplos de preço do navegador e os equipamentos dos testes de paridade são sintéticos e estão restritos aos arquivos de teste. A interface publicada na prévia não contém uma fonte de demonstração.

| Ensaio | Resultado observado |
|---|---|
| [Testes de domínio e integração](../engine/market.test.cjs) | 21 aprovados, zero falhas. Preço decimal, ligas, cotação e idade, arquivo grande, grupos ativos, híbridos, runas, corrupção, links, erros parciais, seleção, privacidade, duplicação de requisições, ETag, 429, formato, limites e ranking |
| [PoB2 nativo](../engine/market-native.test.cjs) | Anel raro, Andvarius, bastão corrompido com núcleo, qualidade 20 e perda de requisitos, três bases de Pillar of the Caged God e The Sentry. Item em posição errada e base inventada foram rejeitados isoladamente. Um item repetido produziu resultados iguais |
| Teste de perda de atributo | Retirar o bastão de controle deixou 11 de Destreza e 11 de Inteligência com exigência de 46 de cada para Tempest Flurry. O motor identificou as duas faltas |
| [Navegador](../engine/market-browser.test.cjs) | Playwright com Chromium e toque emulado. Importação pelo assistente, mercado, quarto golpe, teto de 1,5, descarte de candidato, comparação expandida, link por nome e base, lote com raro e registro inválido, seleção automática do tipo da arma, busca ponderada e retorno ao modo manual. Rede externa bloqueada nesse ensaio |
| Responsividade | Larguras de 320, 360, 390, 768 e 1.440 px. Sem transbordamento horizontal no modal, formulário e área de resultados. Altura da ação principal de 59, 59, 44, 44 e 44 px. Sem erro JavaScript capturado. Não substitui aparelhos físicos |
| Regressão | Testes de passivas, cenário combinado, batalha e arena automática aprovados. Testes nativos de passivas e cenário concluídos. Árvore com 5.009 nós exportada |
| Catálogo e backup | 1.842 nomes de base e 1.244 entradas de gema no catálogo gerado. No teste local do backup de 150.585.481 bytes, os 51.449 caracteres do XML extraído coincidiram integralmente com o original. A build e o arquivo pessoal ficaram fora do Git |
| Rede real em prévia | Em 27/12/2026 às 03h56 de Brasília, HTTP 200 para verificação do motor 0.27.0, estado de anúncios inativo e preços de UniqueWeapons. A resposta econômica trouxe 191 referências na liga Conquerors of Wraeclast, 16 com Quarterstaff. Esses totais são variáveis |
| Desempenho pontual | Na máquina de build com dois núcleos, o primeiro ensaio nativo com quatro entradas levou 5,837 s. O conjunto dos testes nativos de mercado levou 49,532 s com várias inicializações do PoB. Tempo de parede, sem extrapolação para latência em produção |

### Paridade do cálculo

Monge sintético de nível 90, gema Tempest Flurry nível 12, arma de controle e inclusão de um Gold Ring raro com dano de raio e mana. Cada resultado da substituição foi comparado à aplicação do item pelo caminho de cenário completo, no mesmo commit do PoB2. A tolerância automatizada é de `1e-6 × max(1, |referência|)`. A primeira configuração também verifica TotalDPS, mana, velocidade, crítico e ES.

| Etapa | DPS combinado por troca | DPS combinado no cenário completo | Diferença observada |
|---|---:|---:|---:|
| Golpes normais | 24,05205495 | 24,05205495 | 0 |
| Terceiro golpe | 15,6338357175 | 15,6338357175 | 0 |
| Quarto golpe | 46,50063957 | 46,50063957 | 0 |

O valor inicial dos golpes normais era 9,47505195. Os números não medem o personagem do usuário. São uma verificação de consistência de dois caminhos do motor. Ainda falta comparar com a instalação gráfica de referência usando o mesmo XML real, alvo, cargas, gemas, condições, inimigo e efeitos ativos. Não se deve somar as três linhas como uma rotação.

### Como reproduzir

Em Linux com Git, Bash, GCC, make, Node.js 22 ou superior, npm, tar e acesso às dependências públicas fixadas pelo build, executar na raiz da branch. O build regenera o diretório de saída da Vercel. O navegador e suas dependências de teste ficam em diretório temporário.

```bash
node --test engine/market.test.cjs
node engine/passives.test.cjs
node engine/battle.test.cjs
node engine/auto-battle.test.cjs
EXILE_MARKET_BROWSER_TEST=1 bash engine/build.sh
EXILE_ENGINE_ROOT="$PWD/.vercel/output/functions/api/calculate.func/runtime" node engine/local.cjs
```

O servidor local escuta em [127.0.0.1:8765](http://127.0.0.1:8765/). Consultar [estado do motor](http://127.0.0.1:8765/api/calculate), [estado do provedor](http://127.0.0.1:8765/api/listings) e [referências da liga](http://127.0.0.1:8765/api/economy?league=Conquerors%20of%20Wraeclast&kind=UniqueWeapons). Para repetir a comparação sintética, o script de build já executa o teste nativo. Nenhuma credencial de jogador é necessária.

**Falhas corrigidas durante a homologação.** O primeiro teste do navegador encontrou bibliotecas NSS ausentes no Linux de build. O script agora extrai as dependências do pacote do Chromium na pasta temporária. Um registro nulo disparou uma consulta de câmbio indevida. A origem e a interface passaram a conferir se existe outra moeda suportada no lote. Também foram corrigidas a leitura das flags de habilidade e a identificação da segunda etapa de forja. As verificações correspondentes foram mantidas.

## I. Custos estimados

Referências oficiais consultadas em 27/12/2026 em [Vercel Functions](https://vercel.com/docs/functions/usage-and-pricing), [planos Vercel](https://vercel.com/pricing) e [Upstash Redis](https://upstash.com/pricing/redis). Valores em dólares, antes de impostos e câmbio. Não houve contratação de serviço.

**Hipótese de orçamento.** Um lote de até oito itens utiliza 5 s de CPU ativa e 2 GB por 6 s de duração. São premissas para dimensionar o piloto. A medição de tempo de parede do build não mede CPU faturável. Um lote de 40 ofertas pode precisar de cinco execuções de troca, mais uma de calibração e chamadas de dados.

| Uso mensal hipotético | CPU ativa | Memória | Custo bruto de CPU e memória em iad1 | São Paulo, gru1 |
|---|---:|---:|---:|---:|
| 1.000 execuções | 1,39 h | 3,33 GB·h | US$ 0,21 | US$ 0,37 |
| 10.000 execuções | 13,89 h | 33,33 GB·h | US$ 2,13 | US$ 3,68 |

- Cálculo por região com CPU a US$ 0,128/h e memória a US$ 0,0106/GB·h em iad1. Em gru1, US$ 0,221/h e US$ 0,0183/GB·h.
- Hobby para projeto pessoal elegível inclui 4 h de CPU, 360 GB·h e um milhão de invocações mensais. O primeiro cenário pode custar US$ 0 adicionais se houver franquia livre. O segundo excede a cota de CPU do Hobby. Não contar com excedente automático nesse plano.
- Pro a partir de US$ 20/mês, com crédito de uso conforme o plano. Cobrança de invocações sob demanda de US$ 0,60 por milhão. Os valores brutos da tabela não são uma fatura nem devem ser somados novamente quando o crédito cobre o consumo.
- Limitador distribuído opcional com Redis a US$ 0,20 por 100 mil comandos no modelo consultado. A implementação atual dispensa esse serviço. Custos de transferência, builds, logs, armazenamento, espera, picos e licença de dados estão fora da tabela. A licença de anúncios precisa de proposta comercial ou parceria documentada.

## J. Limitações abertas

1. **Inventário de vendedores.** Falta uma fonte autorizada de anúncios individuais de PoE2 com cobertura suficiente de raros. Não foi realizada compra, contato com vendedor, validação de estoque ou busca automática no Trade. O endereço gerado foi inspecionado localmente. O site pode alterar, recusar ou exigir autenticação para filtros.
2. **Motor e personagem real.** O XML real foi verificado localmente quanto a importação e seleção. A paridade numérica usa um cenário sintético. A etapa escolhida não prevê uma luta completa, uptime, rotação do sino, consumo de cargas ou disponibilidade de frascos. Builds sem DPS próprio positivo, grupos de lacaios e suportes auxiliares merecem métricas específicas.
3. **Versão.** O catálogo deriva do PoB2 0.27.0 e a árvore aceita é 1_0. Não há garantia de compatibilidade com toda atualização do jogo. A identificação da etapa e da base reduz divergências, mas não prova que todos os mods condicionais estejam modelados.
4. **Cobertura.** A tradução livre do comparador anterior continua limitada. O novo contrato evita tradução pelo comprador, exige dados canônicos da origem e descarta casos inseguros. Contagens iguais de mods não garantem que todas as combinações tenham a semântica correta. Modelos de únicos não reconstroem valores reais de uma rolagem.
5. **Operação.** O cache e o controle de frequência são por instância. A validação de origem HTTP não substitui autenticação e cotas por usuário. Permanecem pendentes testes concorrentes, processo isolado sob carga, revogação da origem, aparelhos Android e iOS reais e verificação da privacidade dos logs do provedor de infraestrutura.
6. **Acesso à prévia.** O endereço pode solicitar autenticação da equipe Vercel. O armazenamento da página é isolado por origem. Nenhuma migração de dados pessoais ou publicação em produção foi feita.

## K. Plano para implantação

| Etapa | Trabalho | Critério de saída |
|---|---|---|
| 1. Homologar o recálculo | Reproduzir o XML do personagem no PoB2 gráfico fixado. Comparar três etapas da Tempest Flurry, outra habilidade, armas alternativas, mana, Spirit, afecções, conversões e passivas especiais | Guardar cenários anonimizados com valores antes e depois. Resolver divergência acima da tolerância definida para cada métrica |
| 2. Confirmar uma fonte | Acompanhar a documentação da GGG e solicitar, quando admissível, o escopo adequado. Consultar possíveis parceiros sobre procedência, autorização de exibição, preço, retenção, revogação, limites, IDs estáveis e destino oficial | Documento verificável cobrindo o uso pelo ExileLab e amostras autorizadas de itens reais. Sem essa etapa, manter desativado |
| 3. Adaptar e validar | Mapear estatísticas por ID, idioma e versão. Homologar ofertas de diferentes ligas, vencidas e duplicadas, raros híbridos, corrompidos, únicas variantes, runas e núcleos. Comparar preço na origem e recálculo por item | Entradas divergentes ficam fora do ranking com motivo. Dados de vendedor só quando estritamente necessários e autorizados |
| 4. Preparar operação | Autenticação do piloto, cota distribuída por usuário e fonte, tempos máximos, monitoramento de erros e latência, limites de CPU e memória, testes em celulares e política de retenção | Validar falha parcial, recuperação após 429, indisponibilidade, custo real e ausência de XML ou tokens em telemetria |
| 5. Liberar por etapas | Revisar a branch, abrir revisão de código, disponibilizar primeiro a um grupo pequeno e só então avaliar produção. Separar a liberação de modelos da de anúncios | Aprovação explícita, comparação com a versão estável, capacidade de desativar a fonte e reverter a implantação sem perder builds |

A próxima decisão depende de evidência de procedência e permissão para anúncios individuais. A evolução do simulador, dos testes e da busca guiada pode prosseguir de forma independente.
