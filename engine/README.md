# ExileLab — motor PoB2
Adapter do motor oficial Path of Building Community PoE2 0.25.0, commit
`9a094f80853e72e5ca4a71530363dd5ea478dcb0`. Não replica fórmulas de dano.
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
Nome de boss é uma etiqueta; o PoB2 0.25.0 fornece categorias genéricas de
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
O motor permanece fixado na versão 0.25.0; validar dados de versões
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
