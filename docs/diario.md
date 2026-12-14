# Diário do experimento

Uma linha por atrito, com a camada onde o problema mora: cada camada se corrige
num lugar diferente. Toda sexta, reler a semana e escolher até 3 ajustes. Falha
de segurança ou perda de dado não espera a sexta.

Camadas: ingestão, MCP, skill, sabido-core ou cliente.

| Data | O que pedi | O que veio | Camada | Ajuste proposto |
|---|---|---|---|---|
| 14/12/2026 | "o que chegou de tecnologia?" (Claude Code) | Radar bom: 15 examinados, 11 mostrados, 4 de fora com motivo. Mas afirmou que "só entram dois feeds" na categoria; o BR-Linux tem 15 não lidos, só mais antigos que os 15 examinados | skill | Afirmar só sobre a amostra examinada, ou conferir `fetch_counters` antes de falar das fontes da categoria |
| 14/12/2026 | "o que chegou de tecnologia?" (Codex) | Radar agrupado por tema, com emojis e sem numeração, e sem dizer quantos examinou, mostrou e deixou de fora; não segue o formato da skill. Contagem por fonte correta (50, 15, 15) | skill ou cliente | Conferir se o Codex carregou a skill; se carregou, deixar o formato numerado mais explícito como obrigatório |
| 14/12/2026 | "aprofunda o 2" (Codex) | Sem numeração, escolheu o ClassicPress e admitiu a dúvida ("se você estava se referindo ao segundo link…"). Texto longo, trouxe fontes de fora do item e uma seção de estratégia pra Vibecora | skill | Radar sempre numerado; aprofundar fica no item e na fonte, e a leitura própria vem curta e separada |
| 14/12/2026 | "aprofunda o 2" (Claude Code e Codex) | Os dois acrescentaram, sem pedido, o que o texto ensina à Vibecora | skill | Decidir se isso é desejado; se não, a skill pede leitura própria só quando o usuário quiser |
| 14/12/2026 | "guarda esse" (Codex) | Favoritou e manteve como não lido, mas não disse se conferiu o estado antes (toggle_starred inverte) | skill | Exigir na resposta o estado antes e depois, como fez o Claude Code |
| 14/12/2026 | Medição: `scripts/medir-listagem` (get_entries, limit 15, unread) | 15 itens, 58.381 bytes, cerca de 14,4 mil tokens (estimativa de 4 caracteres por token). O texto dos artigos é 63% da resposta, com média de 3.851 caracteres por item; o resto é metadado. Cada radar consome isso antes de a IA responder | MCP | Base de comparação pro sabido-core (SAB-005): o radar compacto, de até 280 caracteres de resumo por item, deve ficar perto de um décimo disso |
| 14/12/2026 | "Quais skills você tem? A sabido está entre elas?" (Codex) | A skill está instalada em ~/.agents/skills, mas o Codex não a acionou no radar: usou o MCP direto, por isso sem numeração, sem filtros e sem a contagem. No Claude Code ela foi acionada | skill | Descrição da skill com os pedidos típicos ("o que chegou", "aprofunda o 2", "guarda esse") e a regra de usá-la sempre antes das ferramentas do miniflux |
| 14/12/2026 | "o que chegou de tecnologia?" (Codex, depois do ajuste da descrição) | Skill acionada: lista numerada, contagem (80 examinados, 8 destaques, 71 de fora), mesmo fato agrupado com as duas fontes (Mastodon 5.0), filtros aplicados, nada marcado como lido | skill | Resolvido pela descrição. Observar: examinar os 80 exige várias listagens de 15 (cerca de 14 mil tokens cada); a skill limita cada chamada, não o total. O sabido-core resolve; até lá, avaliar um teto de itens examinados por radar |
| 14/12/2026 | "o que chegou de tecnologia?" (Codex) | Fechou com "minha seleção para você" ligando itens a Vibecora, Poste e Xipox, sem pedido | skill | Mesmo ponto da leitura própria não pedida; decidir na revisão de sexta |
| 14/12/2026 | SAB-004 pela conversa (Claude Code): descobrir e assinar 19 fontes | Funcionou sem abrir o Miniflux: 2 categorias, 17 assinaturas, 2 sem feed (Noize, The Vinyl Factory). O discover do Três Selos indicou dois endereços que não são feed | ingestão | Pendências ficam pra RSS-Bridge ou changedetection, quando houver |
| 14/12/2026 | Data do último item de cada fonte (Claude Code) | Pelo MCP só dá com get_feed_entries, que traz o artigo inteiro: 5 a 8 mil tokens por fonte. Parei em 6 de 20 e passei pro scripts/inventario-fontes | MCP | Mais um caso pro sabido-core: uma visão das fontes com contagem, último item e erro, sem texto |
