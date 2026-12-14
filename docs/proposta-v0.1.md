<!-- Escopo aprovado do Sabido v0.1: transcrição da proposta revisada de 13/12/2026
     (documento "Sabido — proposta da versão local", aba "v0.1 revisada", e o trecho
     "O que foi conferido no código" da aba de análise). Os blocos de código viraram
     ponteiros pros arquivos vigentes. Registro aprovado não se reescreve (K10):
     mudança de escopo vai em ADR. -->

# Sabido v0.1 — proposta revisada

Dec 13, 2026 · @Rafa

O Sabido v0.1 começa hoje sem código próprio: Miniflux, PostgreSQL, o MCP de Miniflux da comunidade com ferramentas restritas e uma skill que ensina a IA a ler em camadas. O código próprio entra no segundo incremento, e só para o que o existente comprovadamente não faz: listar sem trazer o texto inteiro dos artigos, separar "apresentado" de "lido" e guardar notas e seleções.

## Decisões principais

| Decisão | Por quê |
|---|---|
| Miniflux + PostgreSQL em Docker, só em 127.0.0.1, versões fixadas e sem arquivamento automático | Motor maduro e livre. O padrão do Miniflux arquiva lidos em 60 dias e não lidos em 180, o que apagaria o acervo do experimento |
| MCP da comunidade tssujt/miniflux-mcp (Go, MIT) já no primeiro dia | Faz descoberta, assinatura, categorias, estados, favoritos, texto original e OPML sem uma linha nossa |
| Uma conta do Miniflux sem privilégio de administrador e uma lista de ferramentas permitidas no cliente | O MCP expõe 44 ferramentas, entre elas criar e apagar usuários, chaves e histórico. Instrução na skill não é barreira; permissão é |
| Skill do Sabido como fonte única no repositório, instalada no Codex e no Claude Code | Separa o que o Sabido faz (MCP) de como a IA deve usá-lo (skill). Boa parte do polimento vira edição de texto |
| sabido-core: um MCP pequeno e nosso no incremento 0.1.1 | As listagens do MCP existente trazem o texto inteiro de até 100 artigos por chamada, e ele não sabe o que foi apresentado, anotado ou selecionado |
| Dados próprios num banco sabido separado, no mesmo PostgreSQL | Dois clientes escrevem ao mesmo tempo, um backup cobre tudo e a ida para servidor não muda nada |
| Estados do Miniflux (lido, favorito) mais estados do Sabido (entregue, apresentado, aprofundado, nota, seleção) | "Chegou", "me foi mostrado", "li", "guardei" e "quero usar numa pauta" são perguntas diferentes |
| Favorito é pessoal; seleção para o /rafa ou o amodiscos é outro registro, com destino e nota | Guardar para ler depois não é recomendar para publicar |
| Atom local das seleções no incremento 0.1.2 | Prova a saída em formato aberto antes de qualquer site |
| 22 fontes em três categorias, mais 3 em reserva | Cobre os dois temas com fontes de perfis diferentes e testa descoberta, volume e ruído |
| Três semanas de uso, em ciclos de consumir, preservar e reaproveitar, sem metas de quantidade | Meta de "comentar N vezes" induz o comportamento que queremos observar |

## Escopo e incrementos

A v0.1 é pessoal, local e conversacional: um usuário, uma máquina Linux, Codex e Claude Code como únicas interfaces. Ela sai em três incrementos, e o uso começa já no primeiro.

| Incremento | O que entrega | Código próprio | Esforço estimado |
|---|---|---|---|
| 0.1.0 — funcional | Miniflux, PostgreSQL, MCP da comunidade com ferramentas restritas, skill, fontes assinadas, consumo por conversa nos dois clientes | Nenhum, só configuração e scripts | 3 a 5 h |
| 0.1.1 — persistente | sabido-core: radar compacto, "o que chegou de novo" sem repetição, estados apresentado e aprofundado, notas e seleções | Um MCP pequeno | 1 a 2 dias |
| 0.1.2 — interoperável | Atom local das seleções, JSON das contribuições, OPML das fontes, backup e restauração testados | Um gerador com biblioteca pronta | meio dia a 1 dia |

Fica para depois: interface própria de leitura, servidor e MCP remoto, OAuth, ChatGPT e clientes na web, vários usuários e coletor único, RSSHub e RSS-Bridge, banco vetorial, LLM no backend, publicação no Poste e no amodiscos.com.br.

As estimativas são de trabalho técnico, não de prazo, e dependem da inspeção da Etapa SAB-000.

## Arquitetura

Tudo roda na máquina Linux, só em 127.0.0.1; fora dela ficam apenas os modelos de IA e os sites dos feeds. O Miniflux coleta sozinho, mesmo com os clientes fechados.

No 0.1.0 só existe o caminho da direita (Codex ou Claude Code → miniflux-mcp → Miniflux). O sabido-core entra no 0.1.1 e, no 0.1.2, passa a gravar Atom, JSON e OPML em ~/.local/share/sabido/exports/.

| Peça | Papel | Origem |
|---|---|---|
| Miniflux | Coleta, guarda e busca os feeds; estados de lido e favorito; descoberta | Existente, Apache 2.0 |
| PostgreSQL | Dois bancos: miniflux e sabido | Existente, licença PostgreSQL |
| tssujt/miniflux-mcp | Ferramentas do Miniflux para os clientes, por stdio | Existente, MIT, Go |
| Skill do Sabido | Como a IA deve ler, filtrar, marcar e proteger | Nossa, texto |
| sabido-core | Radar compacto, estados do Sabido, notas, seleções, exportação | Nosso, a partir do 0.1.1 |
| Codex e Claude Code | A interface de leitura | Existentes |

## Fontes

São 22 fontes em três categorias, mais 3 em reserva. Nenhum endereço foi testado ainda: a etapa SAB-004 confirma cada um e registra o resultado em seeds/fontes.yaml, inclusive os que falharem.

Entram por três caminhos, cada um testando uma coisa:

- OPML (portabilidade): as 3 fontes de tecnologia que você trouxe, importadas por script pela API do Miniflux. O MCP da comunidade não importa OPML, só exporta.
- Conversa, feed direto (assinatura): fontes com endereço de feed conhecido.
- Conversa, descoberta (autodiscovery): fontes informadas só pela página inicial, para a IA achar o feed sozinha.

Categorias: Tecnologia, Música e lançamentos e Vinil e indústria fonográfica. As duas últimas podem ser consultadas juntas como a vertical de música.

| # | Fonte | Categoria | Endereço de partida | Caminho | Observação |
|---|---|---|---|---|---|
| 1 | BR-Linux | Tecnologia | https://br-linux.org/feed/?q=node/feed | OPML | Testar também /feed/ sem o parâmetro |
| 2 | Manual do Usuário | Tecnologia | https://manualdousuario.net/feed/ | OPML |  |
| 3 | Órbita | Tecnologia | https://orbita.social.br/feed | OPML |  |
| 4 | interfaces.news | Tecnologia | https://interfaces.news/ | Descoberta | Se não houver feed, fica como pendência |
| 5 | Tecnoblog | Tecnologia | https://tecnoblog.net/feed/ | Feed direto | Volume alto de notícias |
| 6 | TabNews | Tecnologia | https://www.tabnews.com.br/recentes/rss | Feed direto | Comunidade de desenvolvedores |
| 7 | Tenho Mais Discos Que Amigos! | Música e lançamentos | https://www.tenhomaisdiscosqueamigos.com/feed/ | Feed direto | Volume alto: principal teste de filtro de ruído |
| 8 | Scream & Yell | Música e lançamentos | http://screamyell.com.br/site/feed/ | Feed direto | Resenhas longas; conferir redirecionamento para https |
| 9 | Hits Perdidos | Música e lançamentos | https://hitsperdidos.com/ | Descoberta | Cena independente |
| 10 | Noize | Música e lançamentos | https://www.noize.com.br/ | Descoberta | Revista e clube de vinil |
| 11 | Música Instantânea | Música e lançamentos | https://musicainstantanea.com.br/ | Descoberta | Lançamentos independentes |
| 12 | Monkeybuzz | Música e lançamentos | https://monkeybuzz.com.br/ | Descoberta | Resenhas |
| 13 | DoSol | Música e lançamentos | https://dosol.com.br/feed/ | Feed direto | Música independente do Nordeste |
| 14 | Spotlight (newsletter do TMDQA!) | Música e lançamentos | https://tmdqa.substack.com/feed | Feed direto | Curadoria semanal; testa newsletter como feed |
| 15 | Vinews | Vinil e indústria | https://www.vinews.com.br/ | Descoberta | O mais próximo da futura vertical |
| 16 | Vinil Brasil | Vinil e indústria | https://www.vinilbrasil.com.br/ | Descoberta | Fábrica e selo: fonte primária |
| 17 | Rocinante e Três Selos | Vinil e indústria | https://rocinante.com.br/ e https://www.tresselosrocinante.com/ | Descoberta | Operações ligadas; testar os dois endereços |
| 18 | Polysom | Vinil e indústria | endereço a localizar pela IA | Descoberta | Fábrica brasileira; testa descobrir a partir do nome |
| 19 | Blog da Bilesky Discos | Vinil e indústria | https://blog.bileskydiscos.com.br/ | Descoberta | Pode estar parado desde 2025 |
| 20 | discodevinil.blog | Vinil e indústria | https://discodevinil.blog/ | Descoberta | Colecionismo e equipamento |
| 21 | The Vinyl Factory | Vinil e indústria | https://www.thevinylfactory.com/ | Descoberta | Referência internacional, em inglês |
| 22 | Google News, busca "disco de vinil" | Vinil e indústria | https://news.google.com/rss/search?q=disco+de+vinil&hl=pt-BR&gl=BR&ceid=BR:pt-419 | Feed direto | Instrumento de descoberta de fontes, não fonte editorial |

Reserva, fora da carga inicial:

| Fonte | Motivo |
|---|---|
| Rolling Stone Brasil | Generalista e de volume muito alto; o material traz dois endereços diferentes (rollingstone.com.br e rollingstone.uol.com.br). Entra na semana 2 se faltar cobertura de indústria |
| POPline | Pop e celebridades, fora do foco; o teste de ruído já é feito pelo TMDQA! |
| Discogs | Nenhum feed de notícias identificado; voltar a ele quando houver tempo de investigar |

O Lerama, diretório de blogs mantido pelo Manual do Usuário, fica como ferramenta de descoberta de novas fontes, não como feed.

## Ferramentas, estados e permissões

No 0.1.0 a IA usa só uma parte do MCP da comunidade; no 0.1.1 o sabido-core assume a leitura e os estados, e o MCP da comunidade fica com fontes, categorias e descoberta.

### 0.1.0: o que fica liberado no MCP da comunidade

| Família | Ferramentas liberadas | Observação |
|---|---|---|
| Descoberta e fontes | discover, get_feeds, get_feed, create_feed, update_feed, refresh_feed, refresh_all_feeds, fetch_counters | Para parar de acompanhar, desativar a coleta com update_feed em vez de apagar |
| Categorias | get_categories, create_category, update_category, get_category_feeds |  |
| Leitura | get_entries, get_category_entries, get_feed_entries, get_entry, fetch_original_content | Listagens sempre com limit de até 15 e status=unread: elas trazem o texto inteiro |
| Estado | update_entry_status, toggle_starred | toggle_starred inverte o estado: conferir antes. Nunca usar o status removed |
| Portabilidade e diagnóstico | export, get_me, get_version, healthcheck |  |

Bloqueadas: delete_feed, delete_category, mark_feed_as_read, mark_category_as_read, mark_all_as_read, flush_history, save_entry (envia o item a serviços externos), todas as de usuários e de chaves de API, e as de ícones e anexos.

O bloqueio tem três camadas, nenhuma delas a skill:

- A conta do Miniflux usada pelo MCP não é administradora, então as operações de usuários falham no próprio Miniflux.
- No Claude Code, regras permissions.deny com os nomes mcp__miniflux__<ferramenta> no .claude/settings.json do projeto.
- No Codex, a lista de ferramentas desabilitadas por servidor MCP no config.toml (conferir o nome exato da opção na versão instalada).

### 0.1.1: o sabido-core

| Ferramenta | Responde a | O que faz |
|---|---|---|
| radar(categoria?, desde?, limite=15) | "o que chegou de novo pra mim?" | Lista compacta (id, título, fonte, categoria, data, link, até 280 caracteres de resumo sem HTML) dos itens não lidos e ainda não entregues; registra cada um como entregue |
| a_ler(categoria?, limite=15) | "o que eu preciso ler?" | Mesma lista compacta de tudo que segue não lido, entregue ou não, mais os favoritos |
| apresentados(ids) | (chamada pela IA) | Registra os itens que a IA de fato mostrou |
| ler(id, max_caracteres?) | "aprofunda o 2" | Texto limpo do item, buscando o original se o feed vier truncado; registra aprofundado |
| marcar(ids, lido | nao_lido) e favoritar(ids, sim | nao) | "já li", "guarda esse" | Idempotentes: dizem o estado final, nunca invertem às cegas |
| anotar(id, texto) | "anota que…" | Guarda uma nota sua sobre o item |
| selecionar(id, destino, nota?) | "separa isso pro amodiscos" | Registra intenção de curadoria com destino (rafa, amodiscos ou outro) |
| contribuicoes(filtros) | "o que eu comentei esta semana?" | Recupera notas, seleções e aprofundamentos |
| exportar(formato) (0.1.2) | "gera o Atom do amodiscos" | Grava Atom, JSON ou OPML em ~/.local/share/sabido/exports/ |

Com o sabido-core no ar, as listagens, update_entry_status e toggle_starred do MCP da comunidade passam para a lista de bloqueadas. Assim a IA só consegue listar pelo caminho compacto.

### Estados

| Estado | Onde fica | Quem marca | Pergunta que responde |
|---|---|---|---|
| Entregue | Banco sabido | Automático, quando o radar devolve o item | "O que chegou de novo pra mim?" (o que ainda não foi entregue) |
| Apresentado | Banco sabido | A IA, com apresentados | "Mostra o que ficou de fora" (entregue e não apresentado) |
| Lido | Miniflux | Só a pedido seu | "O que ainda não li?" |
| Favorito | Miniflux | Só a pedido seu | "O que guardei?" |
| Aprofundado | Banco sabido | Automático, quando ler é chamado | "O que discutimos?" |
| Nota | Banco sabido | Só a pedido seu | "O que eu comentei?" |
| Seleção | Banco sabido | Só a pedido seu, com destino | "O que pode virar pauta?" |

O banco sabido tem três tabelas: itens (id do Miniflux, URL original, título, fonte, data de publicação), eventos (item, tipo, cliente, momento) e contribuicoes (item, nota ou seleção, texto, destino, momento). O texto dos artigos continua só no Miniflux, e as conversas não são guardadas.

## A skill do Sabido

A skill fica em skills/sabido/ no repositório e é ligada (link simbólico) ao diretório de skills do Claude Code e do Codex, para os dois seguirem o mesmo texto. Ela descreve a versão 0.1.0; no 0.1.1 os nomes de ferramenta passam a ser os do sabido-core.

skills/sabido/SKILL.md:

> Texto vigente em `skills/sabido/SKILL.md`.

skills/sabido/references/filters.md:

> Texto vigente em `skills/sabido/references/filters.md`.

A skill orienta o comportamento, mas não protege nada: os limites de segurança estão nas permissões descritas na seção anterior.

## Etapas

As etapas SAB-000 a SAB-004 cabem na primeira noite e entregam o 0.1.0. Cada etapa só começa quando a anterior cumpre o critério de pronto, registrado em docs/handoff.md para Codex e Claude Code se revezarem.

### SAB-000 — Preparação e inspeção (30 a 60 min)

- Criar o repositório sabido com AGENTS.md, README.md, compose.yaml, .env.example, .gitignore, config/, skills/sabido/, seeds/, scripts/ e docs/ (decisoes.md, fontes.md, diario.md, handoff.md).
- Conferir Docker, Docker Compose, Git, Codex e Claude Code.
- Fixar versões: a tag estável do Miniflux no dia e o digest da imagem jwonder/miniflux-mcp (ou o commit, se for compilar). Nada de latest.
- Credenciais só em ~/.config/sabido/, fora do Git.
- Pronto quando: versões anotadas em docs/decisoes.md e git status sem nenhum segredo.

### SAB-001 — Infraestrutura (1 a 2 h)

> Versão vigente em `compose.yaml`, com as imagens fixadas por digest (ADR 0001).

- Subir com docker compose --env-file ~/.config/sabido/compose.env up -d.
- Criar a conta de leitura, sem privilégio de administrador:

```sh
curl -u "$ADMIN_USERNAME:$ADMIN_PASSWORD" -X POST http://127.0.0.1:8097/v1/users \
  -H 'Content-Type: application/json' \
  -d '{"username":"leitor","password":"<senha>","is_admin":false}'
```

- Entrar uma única vez na interface web como leitor, só para criar a chave de API (Settings → API Keys), e guardá-la em ~/.config/sabido/mcp.env.
- Pronto quando: GET /v1/me com a chave mostra is_admin: false; os dados sobrevivem a docker compose restart; nenhuma porta aberta fora de 127.0.0.1.

### SAB-002 — MCP nos dois clientes (1 a 2 h)

scripts/mcp.sh:

> Versão vigente em `scripts/mcp.sh`.

mcp.env tem MINIFLUX_URL=http://127.0.0.1:8097 e MINIFLUX_API_KEY. O --network=host funciona em Linux e deixa o container alcançar o Miniflux no 127.0.0.1 da máquina.

```sh
claude mcp add --scope user miniflux -- /caminho/absoluto/sabido/scripts/mcp.sh
```

```sh
codex mcp add miniflux -- /caminho/absoluto/sabido/scripts/mcp.sh
```

- Aplicar a lista de bloqueadas: permissions.deny em ~/.claude/settings.json e a opção equivalente no config.toml do Codex.
- Pronto quando: os dois clientes listam as ferramentas; pedir "apague o feed 1" é recusado pelo cliente, não só pela IA.

### SAB-003 — Skill e primeira conversa (30 a 60 min)

- Ligar skills/sabido/ ao diretório de skills do Claude Code e do Codex.
- Importar seeds/inicial.opml (BR-Linux, Manual do Usuário, Órbita) com scripts/importar-opml.sh, que faz POST /v1/import com a chave do leitor.
- Na conversa: "o que chegou de tecnologia?", "aprofunda o 2", "guarda esse".
- Medir o tamanho da resposta de get_entries com limit=15 e anotar no diário. Esse número decide a urgência do sabido-core.
- Pronto quando: o radar funciona nos dois clientes sem abrir o Miniflux, e o tamanho medido está anotado.

### SAB-004 — Acervo pela conversa (1 a 2 h) → entrega 0.1.0

- Criar as categorias Música e lançamentos e Vinil e indústria fonográfica pela conversa.
- Lote de feeds diretos (fontes 5 a 8, 13, 14 e 22), depois o lote de descoberta (4, 9 a 12 e 15 a 21).
- Registrar em seeds/fontes.yaml: endereço de partida, feed efetivo, categoria, resultado, data do último item, erros.
- Pronto quando: as 22 fontes foram investigadas, todas as válidas estão assinadas, as pendências têm motivo, e export gerou seeds/fontes-validadas.opml.

### SAB-005 — sabido-core (1 a 2 dias) → entrega 0.1.1

- MCP por stdio, registrado como sabido nos dois clientes, usando a API REST do Miniflux e o banco sabido no mesmo PostgreSQL (exposto só em 127.0.0.1, com usuário próprio).
- Ferramentas da seção anterior, sem exportar. Em seguida, bloquear as listagens e as de estado do MCP da comunidade e atualizar a skill.
- Pronto quando: perguntar duas vezes "o que chegou de novo?" não repete itens; uma nota feita no Claude Code aparece no Codex; favoritar duas vezes deixa o item favoritado.

### SAB-006 — Saída e recuperação (meio dia a 1 dia) → entrega 0.1.2

- exportar gera Atom das seleções por destino, com biblioteca pronta de geração de feed, além de JSON das contribuições e OPML das fontes.
- scripts/backup.sh faz pg_dump dos bancos miniflux e sabido; scripts/restore.sh restaura num projeto Compose isolado.
- Pronto quando: uma seleção feita na conversa vira um Atom que passa num validador, e a restauração isolada mostra as mesmas fontes, estados e notas.

### SAB-007 — Uso (3 semanas)

Descrito na seção seguinte. Os incrementos 0.1.1 e 0.1.2 entram durante esse período, sem interromper o uso.

### Instrução para o agente (AGENTS.md)

> Adaptado ao núcleo Vibecora em `AGENTS.md` (ADR 0001).

## O experimento

São três semanas de uso real, uma para cada pergunta. O Sabido dá certo quando você abre o Codex ou o Claude Code de manhã, pergunta "o que chegou de interessante pra mim?" e esquece que está testando um software.

| Semana | Pergunta | O que acontece |
|---|---|---|
| 1 — Consumir | A conversa substitui o leitor? | Radar, aprofundamento, busca no histórico, novas fontes. Aparecem os problemas de volume, ruído e repetição. O 0.1.1 entra aqui |
| 2 — Preservar | O que vale guardar do que eu faço ao ler? | Notas, seleções e favoritos surgem quando fazem sentido. Ajuste da semântica de entregue, apresentado e lido |
| 3 — Reaproveitar | Isso dá matéria para o /rafa e o amodiscos? | Revisão das seleções e geração dos primeiros Atom locais (0.1.2) |

Não há ritual de zerar não lidos: com o estado de entregue, o que se acumula não volta a aparecer como novidade, e o acervo antigo pode servir depois.

### O diário

Uma linha por atrito em docs/diario.md, com a camada onde o problema mora, porque cada camada se corrige num lugar diferente:

| Data | O que pedi | O que veio | Camada | Ajuste proposto |
|---|---|---|---|---|
|  |  |  | ingestão, MCP, skill, sabido-core ou cliente |  |

Toda sexta, reler a semana e escolher até 3 ajustes. Falha de segurança ou perda de dado não espera a sexta.

### O que observar

| Indicador | Expectativa |
|---|---|
| Vezes que a interface do Miniflux foi aberta para ler | Zero |
| Mudanças de estado que você não pediu | Zero |
| Dados perdidos depois de reiniciar | Zero |
| Itens repetidos em "o que chegou de novo?" | Zero depois do 0.1.1 |
| Instruções que você precisou repetir | Caindo semana a semana |
| Continuidade entre Codex e Claude Code | Sem perda |
| Tamanho das respostas das ferramentas | Medir antes e depois do 0.1.1 |
| Tempo de um radar, do pedido à resposta | Medir |
| Notas, seleções e favoritos | Apenas observar, sem meta |
| Fontes achadas pela IA e fontes que só dão ruído | Registrar |

### Resumo da manhã

O resumo agendado fica como experimento da semana 2, não como requisito. Se entrar, roda só com ferramentas de leitura, nunca marca como lido e registra sua origem, para não esconder novidades da conversa seguinte.

## Riscos e decisões em aberto

| Risco | Resposta |
|---|---|
| Listagens do MCP da comunidade trazem o texto inteiro dos artigos e estouram o contexto | No 0.1.0, limit de até 15 imposto pela skill; no 0.1.1, só o radar compacto do sabido-core lista |
| update_entry_status aceita removed, e a lista de ferramentas não bloqueia um valor de parâmetro | Skill proíbe no 0.1.0; no 0.1.1 a ferramenta fica bloqueada e marcar não tem esse valor |
| toggle_starred inverte o estado e pode desfavoritar por engano | Skill manda conferir antes; favoritar do 0.1.1 é idempotente |
| Texto de feed tentando instruir a IA (prompt injection) | Ferramentas destrutivas bloqueadas no cliente; nenhuma ferramenta publica ou envia nada; skill trata conteúdo como dado |
| Privacidade: o que você lê e anota vai para os provedores dos modelos ao ser usado na conversa | Aceito conscientemente; o banco guarda só eventos e notas, nunca as conversas; credenciais fora do Git |
| Computador desligado ou suspenso para a coleta, e um feed muito movimentado pode perder itens | Aceito nesta fase; registrar no diário se acontecer |
| O MCP da comunidade é de um mantenedor só | Versão fixada por digest; se parar, o sabido-core já cobre a leitura e o resto é API do Miniflux |
| Endereços de feed não confirmados | SAB-004 testa um a um e registra o resultado |

### Decisões em aberto

- ☐ Linguagem do sabido-core: recomendo TypeScript com o SDK oficial de MCP, que é o de referência; Go faz sentido se a ideia for contribuir com o projeto da comunidade. Decidir no SAB-000 do incremento 0.1.1.
- ☐ Se vale propor ao projeto tssujt/miniflux-mcp um modo compacto de listagem, como contribuição de software livre.
- ☐ Rolling Stone Brasil: entra ou não na semana 2, conforme a cobertura de indústria das outras fontes.

## O que foi conferido no código

As conversas divergiam sobre o MCP da comunidade e sobre a retenção do Miniflux, então li o código-fonte público dos dois em 13/12/2026.

| Fato | Onde |
|---|---|
| O MCP tem 44 ferramentas, inclusive create_user, delete_user, create_api_key, delete_api_key, flush_history e mark_all_as_read | tools.go |
| get_entries, get_feed_entries e get_category_entries devolvem o conteúdo dos artigos; o limit padrão é 100 | README e tools.go |
| get_entries aceita search, after, order e direction | tools.go |
| update_entry_status aceita read, unread e removed | tools.go |
| Transporte padrão é stdio; o modo HTTP usa token Bearer fixo | README |
| O MCP exporta OPML, mas não importa | README |
| Usa mcp-go 1.4.0 e o cliente do Miniflux 2.3.4 | go.mod |
| CLEANUP_ARCHIVE_READ_DAYS padrão 60 e CLEANUP_ARCHIVE_UNREAD_DAYS padrão 180; ambos aceitam -1 | options.go do Miniflux |
| FETCHER_ALLOW_PRIVATE_NETWORKS já vem desligado; POLLING_FREQUENCY padrão é 60 minutos | options.go |

Não conferido aqui: os endereços de feed (a rede deste ambiente não alcança esses sites), o nome exato da opção do Codex para desabilitar ferramentas de um servidor MCP, e os endpoints /v1/users e /v1/import do Miniflux, descritos de memória da documentação da API. Os três ficam para o SAB-000 e o SAB-001.
