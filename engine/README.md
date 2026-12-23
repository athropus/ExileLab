# ExileLab — motor PoB2
Adapter do motor oficial Path of Building Community PoE2 0.27.0, commit
`fe64d19f40608af7595d4a737441c7651aa33e2f`. Não replica fórmulas de dano.
O código e licenças upstream são obtidos no build e incluídos no runtime.
As imagens da interface PoB2 são omitidas; o cálculo headless não precisa delas.

## Deploy
`vercel.json` chama `bash engine/build.sh` e gera a Build Output API v3
com o site estático e a função /api/calculate. Precisa de ambiente Linux x64,
git, gcc, make e acesso aos repositórios públicos oficiais durante o build.
O motor recebe XML e overrides permitidos; responde com os outputs, condições,
versão/commit, hash SHA-256 e breakdown limitado sem referências internas.
A função tem limites de entrada, saída e tempo. O site não exige login; não
compartilhe XML com informações pessoais desnecessárias. Nenhum arquivo de
build de jogador é incluído no repositório.

## Uso
Laboratório → Simular combate → cenário e habilidade principal → condições
→ calcular → relatório completo. A fonte é o XML original; hipóteses de itens
feitas apenas no Lab exigem reimportação do PoB2.
Nome de boss é uma etiqueta; o PoB2 0.27.0 fornece categorias genéricas de
inimigos. Os presets de ataques de bosses encontrados no código incluem
dados legados de PoE1 e não são usados como se fossem bosses do PoE2.
Condições de Freeze, Shock e cargas forçadas não demonstram uptime real.

## Local (Linux/WSL)
Execute `bash engine/build.sh` e depois
`EXILE_ENGINE_ROOT="$PWD/.vercel/output/functions/api/calculate.func/runtime" node engine/local.cjs`.
Abra http://127.0.0.1:8765 e importe o backup JSON.
O histórico é mantido no armazenamento local do navegador. Exporte backup
regularmente; se o limite de armazenamento for atingido, a interface avisa.

Caso a API hospedada esteja indisponível, baixe o pedido na etapa 3 e execute:
`EXILE_ENGINE_ROOT="$PWD/.vercel/output/functions/api/calculate.func/runtime" node engine/run-request.cjs pedido.json relatorio.json`.
Importe o relatório pela opção no histórico do Laboratório.

## v0.7 — diagnóstico completo
Laboratório → Coleta completa: selecione o nível/tipo de alvo, condições e
habilidades. O adapter identifica skills internas, partes e stat sets do PoB2;
cada variante tem uma execução independente (limite de 48 por coleta). Um
relatório contém o XML inteiro uma única vez, seu SHA-256, parâmetros,
metadados de seleção, saída principal e de Calcs, breakdown e erros/parciais.
A seleção efetiva é auditada no servidor. A interface conserva o backup
antigo e adiciona diagnósticos (IndexedDB para não saturar localStorage).
Seleções de variantes são opcionais, validadas e não alteram o XML.
Não confunda o DPS de uma explosão/projétil, buff ou golpe de uma sequência
com o dano total simultâneo. Os relatórios não medem drops, tempo real de
Freeze, fontes de carga nem uptime de arautos; registre os valores
observados em jogo, separadamente. O painel Economia é um registro manual,
sem cotações de mercado integradas.

## v0.7.1 — Mercado e comparação
Equipamentos ou Economia → Buscar melhorias. Selecione slot, orçamento,
nível de uso, objetivo, habilidade e cenário. O Lab gera uma consulta
ponderada para o comércio oficial, com filtros obrigatórios/excluídos e
pesos editáveis. O catálogo inicial contém modificadores selecionados;
a calibração opcional usa o ganho marginal de cada modificador na build
atual, não uma estimativa exata para todas as combinações de mods.
O navegador abre o comércio oficial; não há captura automática de
listagens, autenticação GGG no Lab ou compra automatizada.
Cole o texto original (em inglês) de até oito itens e informe o preço
na mesma moeda da comparação. O motor PoB2 recalcula uma troca por vez,
mantendo o XML original e os outros equipamentos; o relatório JSON
contém XML, cenário, item, resultados e avisos. O score é uma métrica
própria ponderada, não uma porcentagem de DPS; os preços são manuais.
O motor permanece fixado na versão 0.27.0; validar dados de versões
posteriores antes de assumir compatibilidade total.

## v0.7.2 — Busca manual em primeiro plano
Mercado → Buscar equipamentos: primeiro escolha posição/tipo, preço e
prefixos/sufixos. O catálogo de 458 modificadores explícitos comuns deriva
das bases, pesos de geração e identificadores de TradeSiteStats do PoB2
fixado; o rótulo em português é descritivo e o nome inglês original pode
ser exibido. A disponibilidade se refere a pelo menos uma base normal da
categoria, não a todos os tipos específicos de base; o filtro explícito
do comércio não distingue a origem de uma mesma estatística compartilhada
por prefixos e sufixos. Modificadores exclusivos/especiais podem não constar.
O nível de uso é opcional em Mais filtros; sem pesos automáticos por padrão.
Comparar itens é uma aba independente, com configurações de combate
recolhidas. A consulta de ofertas permanece no comércio oficial.

## v0.8.0 — Otimizador de passivas e diagnóstico compacto

Motor atualizado para PoB2 0.27.0, commit fixo `fe64d19f40608af7595d4a737441c7651aa33e2f`.
A versão inclui o reconhecimento do modificador de ataques críticos inevitáveis
do Hinekora's Sight. As referências estáticas antigas de progressão e o
catálogo original de comércio continuam identificados como dados da versão
anterior; o novo otimizador obtém a árvore diretamente do motor.

Laboratório → Otimizar passivas:
1. Selecione a habilidade, o cenário, o número de pontos adicionais e o objetivo.
2. Pesquise destinos pelo nome/modificador em inglês, inclusive keystones distantes.
   A lista apresenta rotas candidatas nativas do PoB. Cada cálculo valida novamente
   o caminho e a quantidade efetiva de pontos. Não há estimativa de ganho pela descrição.
3. Informe metas mínimas de Força, Destreza e Inteligência adicionais aos requisitos
   calculados pelo motor. Troque atributos de nós já alocados, selecione um atributo
   para novos nós de caminho ou marque reembolsos isolados permitidos. Uma sugestão de
   trocas simples usa somente bônus explícitos dos nós para propor a hipótese;
   o PoB valida o resultado completo considerando equipamentos e gemas.
4. Recalcule a alteração ou compare até oito rotas indicadas pelo objetivo.
   A classificação considera viabilidade dos requisitos e ganho ponderado por ponto.
   Não é uma busca exaustiva de todas as combinações nem garante ótimo global.
5. Compare dano, defesa, mana, requisitos e caminho. Exporte a comparação JSON
   juntamente com o XML original e hash para reprodução.

A árvore original não é gravada nem modificada no navegador. Cada chamada carrega
novamente o XML e só altera a cópia em memória. O orçamento pode representar
pontos futuros; não se presume que estejam disponíveis no personagem atual.
O cálculo é para a habilidade e conjunto de armas selecionados; outros conjuntos
devem ser verificados separadamente. Rotas especiais de ascendência, escolha
múltipla, mastery, desbloqueios condicionais e modos exclusivos de armas não são
editadas na primeira versão. Reembolsos são restritos a nós isolados permitidos
pela análise nativa de dependências. Chaos Inoculation é analisada como keystone,
não implica imunidade universal a sangramento.

Coleta completa passa a enviar/guardar métricas escalares, saídas por mão e
breakdown no modo compacto por padrão; o usuário pode optar por tabelas internas
completas antes da coleta. Exportações antigas podem ser reduzidas sem destruir
o registro original. A versão compacta não permite recuperar as tabelas omitidas.
Arquivos privados de builds não integram o repositório.

Testes: `node engine/passives.test.cjs` valida os pedidos, ranking, requisitos,
compactação e sugestões de troca. O build de deploy roda um smoke test de
alocação e recálculo real com uma build sintética sem dados de jogadores.

### v0.9.1 — cenários combinados

A requisição `scenario` permite `equipment` (até nove substituições de
slots diferentes), `gems` (nível/qualidade/habilitação de gemas existentes) e
`passive` (modo evaluate, com um ou vários destinos, reembolsos e trocas de
atributos). O motor carrega o XML original, calcula a base, aplica todas as
alterações no mesmo objeto de build PoB e recalcula a saída. Não soma deltas e
não grava o personagem. A seleção `selection` continua separada, permite
escolher o stat set, por exemplo Normal Strikes/Third Strike de Ice Strike ou
Impact/Shockwave de Tempest Bell. Não somar o DPS dos stat sets entre si.

Exemplo de corpo (junto a xml, group, overrides, detail):

```json
{"scenario":{"equipment":[{"slot":"Body Armour","item":"Rarity: Rare\nTest Robe\nVile Robe\n--------\n+83 to maximum Energy Shield"}],"passive":{"mode":"evaluate","budget":5,"targets":[116,29408,31888]},"gems":[{"group":7,"index":1,"level":15}]}}
```

`scenario.baseline` e `scenario.after` são saídas escalares nativas da mesma
habilidade/configuração; `scenario.warnings` inclui modificadores não
interpretados, requisitos de nível/atributos, reservas e resistências.
Os valores que violam requisitos são hipóteses, não builds equipáveis.
O comparador não simula progressão temporal, geração/consumo real de cargas,
posicionamento, acertos sobre o sino, status aplicados no tempo, fases
invulneráveis, IA de chefes ou rotas ótimas exaustivas. Flicker Strike com
bypass de recarga pressupõe recursos disponíveis. O XML importado pode conter
parâmetros hipotéticos, como Pinnacle abaixo do nível 82; o relatório deve
avisar, não apresentar esse cenário como chefe de endgame real.

O teste de implantação executa a validação Node e uma prova real de
alocação/equipamento no runtime PoB. A execução local utiliza
`EXILE_ENGINE_ROOT` apontando ao runtime criado pelo build; o servidor local
serve os scripts e os dados da árvore.

## Arena de combate · Imperial Edition
Abra **Combate & Lab → Simular batalha completa**. Selecione a build atual,
pretendida ou experimental. Se não existir snapshot de uma versão, a Arena
usa explicitamente uma cópia da atual. Equipamentos colados, nível 1–100,
gemas e as alterações na árvore são enviados em um cenário isolado de PoB2.
O orçamento experimental aceita até 100 pontos **adicionais**, independentemente
do nível; o relatório mostra pontos usados, adicionados e reembolsados.
A árvore mantém as restrições estruturais nativas, e o reembolso de ramos
é permitido apenas se todos os nós dependentes forem regulares e seguros.
Ascendência, conjuntos de arma especiais e sockets com joias não são editados.

A Arena usa o HP/ES, armadura e resistências base de Lumerius, Oriana e The
Beast, conforme as tabelas das respectivas áreas do PoE2DB (links no painel).
Os níveis seguem a convenção do monstro chefe +2 ao nível da área, editável.
Para mapas e outros chefes, o HP inicialmente exibido é uma hipótese,
não uma estatística de um encontro verificado. Multiplicador de vida, perfil
de dano bruto por elemento, intervalo de ataques, uptime, esquiva e duração
da luta são parâmetros explícitos. O PoB calcula mitigação do perfil informado;
a camada temporal não tenta reproduzir IA de chefes, fases, DOTs externos,
charmes/flasks, bloqueio reativo ou geração automática de cargas.
Ailments estimados não mudam o DPS nativo ou a agenda dos inimigos; as condições
escolhidas no cálculo permanecem fixas. “Maior golpe” significa golpe médio
modelado, não máximo possível de RNG. A rotação usa grupos/variantes nativos,
custos de mana, cargas manualmente ajustáveis e dano de burst. O sino opcional
usa um pulso por ataque principal dentro de uma janela e limite escolhidos.
Se a luta acabar pelo limite de tempo, o resultado é inconclusivo, não derrota.

O relatório na tela e a exportação JSON derivam dos mesmos dados: resultado,
vida do chefe, recursos, dano por tipo, eventos, entradas e saídas nativas,
XML, versão do motor, mudanças, seed e ressalvas. O histórico fica no IndexedDB;
rascunhos de edição ficam no localStorage. Não há dados privados no Git.
`node engine/battle.test.cjs` testa o modelo e limites da API.
