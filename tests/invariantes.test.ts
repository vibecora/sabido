// Gate do Sabido v0.1 (0.1.1 desde a SAB-005, ADR 0002): prova as garantias da proposta revisada nos arquivos
// que sobem os serviços e configuram os clientes. Só lê; nunca corrige (K5).
import { describe, expect, test } from "bun:test";
import { $ } from "bun";

const raiz = new URL("..", import.meta.url).pathname;
const ler = (p: string) => Bun.file(raiz + p).text();
const yaml = async (p: string) => Bun.YAML.parse(await ler(p)) as any;
const json = async (p: string) => JSON.parse(await ler(p));

// Inventário do tssujt/miniflux-mcp v0.8.0 (tools.go), conferido em 2026-12-13.
// Fica aqui, independente da config, pra uma ferramenta esquecida reprovar.
const INVENTARIO_V080 = [
  "create_api_key", "create_category", "create_feed", "create_user",
  "delete_api_key", "delete_category", "delete_feed", "delete_user",
  "discover", "export", "fetch_counters", "fetch_original_content",
  "flush_history", "get_api_keys", "get_categories", "get_category_entries",
  "get_category_entry", "get_category_feeds", "get_enclosure", "get_entries",
  "get_entry", "get_feed", "get_feed_entries", "get_feed_entry",
  "get_feed_icon", "get_feeds", "get_icon", "get_me", "get_user_by_id",
  "get_user_by_username", "get_users", "get_version", "healthcheck",
  "mark_all_as_read", "mark_category_as_read", "mark_feed_as_read",
  "refresh_all_feeds", "refresh_category", "refresh_feed", "save_entry",
  "toggle_starred", "update_category", "update_entry_status", "update_feed",
];

// Proposta: "bloqueadas" e "liberadas". A regra tem os dois lados. No 0.1.1
// as listagens e o estado passam ao sabido-core (ADR 0002, item 7).
const TEM_DE_BLOQUEAR = [
  "get_entries", "get_category_entries", "get_feed_entries",
  "update_entry_status", "toggle_starred",
  "delete_feed", "delete_category", "mark_feed_as_read",
  "mark_category_as_read", "mark_all_as_read", "flush_history", "save_entry",
  "create_user", "delete_user", "get_users", "get_user_by_id",
  "get_user_by_username", "create_api_key", "delete_api_key", "get_api_keys",
  "get_feed_icon", "get_icon", "get_enclosure",
];
const TEM_DE_LIBERAR = [
  "discover", "get_feeds", "create_feed", "update_feed", "get_categories",
  "create_category", "get_entry", "fetch_original_content", "export",
  "healthcheck",
];
const FERRAMENTAS_CORE = [
  "radar", "a_ler", "apresentados", "ler", "marcar", "favoritar", "anotar",
  "selecionar", "contribuicoes", "exportar",
];

describe("compose.yaml", async () => {
  const compose = await yaml("compose.yaml");
  const servicos = Object.entries(compose.services) as [string, any][];

  test("toda imagem tem versão e digest fixados, nunca latest", () => {
    for (const [nome, s] of servicos) {
      expect(s.image, nome).toMatch(/^[\w./-]+:[\w.-]+@sha256:[0-9a-f]{64}$/);
      expect(s.image, nome).not.toContain(":latest");
    }
  });

  test("toda porta publicada escuta só em 127.0.0.1", () => {
    const portas = servicos.flatMap(([, s]) => s.ports ?? []);
    expect(portas.length).toBeGreaterThan(0);
    for (const p of portas) expect(String(p)).toMatch(/^127\.0\.0\.1:\d+:\d+$/);
  });

  test("o banco publica só 127.0.0.1:15432, pro sabido-core (ADR 0002)", () => {
    expect(compose.services.db.ports).toEqual(["127.0.0.1:15432:5432"]);
  });

  test("Miniflux nunca arquiva o acervo e não alcança rede privada", () => {
    const env = compose.services.miniflux.environment;
    expect(env.CLEANUP_ARCHIVE_READ_DAYS).toBe("-1");
    expect(env.CLEANUP_ARCHIVE_UNREAD_DAYS).toBe("-1");
    expect(env.FETCHER_ALLOW_PRIVATE_NETWORKS).toBe("0");
  });

  test("senhas só por variável, nunca escritas no arquivo", () => {
    const envs = servicos.map(([, s]) => s.environment ?? {});
    for (const env of envs)
      for (const [k, v] of Object.entries(env))
        if (/PASSWORD/.test(k)) expect(String(v), k).toMatch(/^\$\{[A-Z_]+/);
    expect(compose.services.miniflux.environment.DATABASE_URL).toContain(
      ":${PG_PASSWORD}@",
    );
  });
});

describe("MCP da comunidade", async () => {
  const cfg = await json("config/miniflux-mcp-tools.json");
  const allowed: string[] = cfg.allowed;
  const blocked: string[] = cfg.blocked;

  test("liberadas e bloqueadas cobrem exatamente o inventário da versão", () => {
    expect(cfg.version).toBe("0.8.0");
    expect([...allowed, ...blocked].sort()).toEqual([...INVENTARIO_V080].sort());
  });

  test("nenhuma ferramenta está nas duas listas, nem repetida", () => {
    const todas = [...allowed, ...blocked];
    expect(new Set(todas).size).toBe(todas.length);
  });

  test("destrutivas, de usuários, de chaves e de envio externo ficam bloqueadas", () => {
    for (const t of TEM_DE_BLOQUEAR) expect(blocked, t).toContain(t);
  });

  test("leitura, fontes e estado pedido ficam liberados", () => {
    for (const t of TEM_DE_LIBERAR) expect(allowed, t).toContain(t);
  });

  test("a lista de bloqueio do Claude Code é a mesma da config", async () => {
    const perm = await json("config/claude-permissions.json");
    expect(perm.permissions.deny).toEqual(
      [...blocked].sort().map((t) => `mcp__${cfg.server}__${t}`),
    );
  });

  test("o Codex libera só as permitidas e nega as bloqueadas", async () => {
    const toml = Bun.TOML.parse(await ler("config/codex-mcp.toml")) as any;
    const srv = toml.mcp_servers[cfg.server];
    expect(srv.enabled_tools).toEqual(allowed);
    expect([...srv.disabled_tools].sort()).toEqual([...blocked].sort());
    expect(srv.command).toEndWith("/scripts/mcp.sh");
  });

  test("o Codex liga o sabido-core com as dez ferramentas", async () => {
    const toml = Bun.TOML.parse(await ler("config/codex-mcp.toml")) as any;
    const fonte = await ler("core/ferramentas.ts");
    const registradas = [...fonte.matchAll(/registerTool\(\s*"([a-z_]+)"/g)].map((m) => m[1]);
    expect([...registradas].sort()).toEqual([...FERRAMENTAS_CORE].sort());
    expect(toml.mcp_servers.sabido.command).toEndWith("/scripts/core.sh");
    expect(toml.mcp_servers.sabido.enabled_tools).toEqual(registradas);
  });

  test("mcp.sh roda a imagem por digest, com a chave fora do repositório", async () => {
    const sh = await ler("scripts/mcp.sh");
    expect(sh).toMatch(/jwonder\/miniflux-mcp@sha256:[0-9a-f]{64}/);
    expect(sh).not.toContain(":latest");
    expect(sh).toContain('--env-file "$HOME/.config/sabido/mcp.env"');
  });
});

describe("instalação em outra máquina (SAB-009)", () => {
  test("nada do que se instala traz caminho de uma máquina; ligar-* põe a pasta do clone", async () => {
    // scripts/vibecora-ledger é do fluxo de desenvolvimento, não da instalação.
    const arquivos = (await $`git -C ${raiz} ls-files compose.yaml config core scripts seeds skills`.text())
      .split("\n").filter((a) => a && a !== "scripts/vibecora-ledger");
    expect(arquivos.length).toBeGreaterThan(30);
    for (const a of arquivos) expect(await ler(a), a).not.toMatch(/\/home\/[a-z]/);
    expect(await ler("config/codex-mcp.toml")).toContain('"__REPO__/scripts/core.sh"');
    for (const s of ["ligar-clientes", "ligar-core"]) expect(await ler(`scripts/${s}`), s).toContain("__REPO__");
  });
});

describe("conta leitor", () => {
  test("criar-leitor cria a conta sem administrador e não passa senha na linha de comando", async () => {
    const sh = await ler("scripts/criar-leitor");
    expect(sh).toContain('"is_admin":false');
    expect(sh).not.toMatch(/curl[^\n]*-u /);
    expect(sh).toContain("umask 077");
  });
});

describe("sabido-core", () => {
  test("dependências com versão exata e bun.lock versionado", async () => {
    const pkg = await json("package.json");
    for (const [n, v] of Object.entries(pkg.dependencies)) expect(String(v), n).toMatch(/^\d+\.\d+\.\d+$/);
    const arquivos = (await $`git -C ${raiz} ls-files`.text()).split("\n");
    expect(arquivos).toContain("bun.lock");
  });

  test("criar-banco-sabido cria usuário sem privilégio, isolado do miniflux, sem senha na linha de comando", async () => {
    const sh = await ler("scripts/criar-banco-sabido");
    expect(sh).toContain("nosuperuser nocreatedb nocreaterole");
    expect(sh).toContain("revoke connect on database miniflux from public");
    expect(sh).toContain("umask 077");
    expect(sh).not.toMatch(/psql[^\n]*(-c|--command|-v senha)/);
  });

  test("nenhuma string solta de vocabulário fora de core/enums (padrão quave-enums)", async () => {
    const nomes = [...new Bun.Glob("core/enums/[A-Z]*.ts").scanSync(raiz)].map((a) => a.slice(11, -3));
    expect(nomes.length).toBeGreaterThanOrEqual(4);
    const enums = await Promise.all(
      nomes.map(async (n) =>
        (await import(`../core/enums/${n}.ts`))[n] as Record<string, { name: string; value?: string }>),
    );
    const proibidas = new Set<string>();
    for (const e of enums)
      for (const x of Object.values(e)) {
        proibidas.add(x.name);
        proibidas.add(x.name.toLowerCase());
        if (x.value) proibidas.add(x.value);
      }
    const arquivos = [...new Bun.Glob("core/**/*.ts").scanSync(raiz)].filter((a) => !a.startsWith("core/enums/"));
    expect(arquivos.length).toBeGreaterThan(3);
    for (const a of arquivos) {
      const fonte = await ler(a);
      for (const m of fonte.matchAll(/(["'`])([A-Za-z_]+)\1/g))
        expect(proibidas.has(m[2]), `${a}: ${m[0]}`).toBe(false);
    }
  });

  test("o gate checa os tipos antes dos testes", async () => {
    const pkg = await json("package.json");
    expect(pkg.scripts.gate).toBe("tsc -p . && bun test");
  });

  test("o servidor lê a configuração de ~/.config/sabido e não usa console.log", async () => {
    const fontes = await Promise.all(
      ["servidor", "ferramentas", "banco", "miniflux", "texto"].map((f) => ler(`core/${f}.ts`)),
    );
    expect(fontes[0]).toContain("/.config/sabido");
    for (const f of fontes) expect(f).not.toContain("console.log");
  });
});

describe("saída e recuperação (SAB-006)", async () => {
  const principal = await yaml("compose.yaml");
  const isolado = await yaml("compose.restauracao.yaml");

  test("a restauração usa projeto próprio, mesma imagem, sem porta e sem o volume do Sabido", () => {
    expect(isolado.name).toBe("sabido-restauracao");
    expect(Object.keys(isolado.services)).toEqual(["db"]);
    expect(isolado.services.db.image).toBe(principal.services.db.image);
    expect(isolado.services.db.ports).toBeUndefined();
    expect(Object.keys(isolado.volumes)).toEqual(["sabido-restauracao-pg"]);
    expect(JSON.stringify(isolado)).not.toContain("sabido-pg:");
  });

  test("restore.sh só derruba o projeto isolado e confere o backup antes", async () => {
    const sh = await ler("scripts/restore.sh");
    const arquivosCompose = [...sh.matchAll(/-f "\$repo\/([^"]+)"/g)].map((m) => m[1]);
    expect(arquivosCompose).toEqual(["compose.restauracao.yaml"]);
    const codigo = sh.split("\n").filter((l) => !l.trimStart().startsWith("#")).join("\n");
    expect(codigo).not.toContain("sabido-pg");
    expect(sh).toContain("sha256sum -c");
  });

  test("backup.sh grava com permissão fechada, fora do repositório", async () => {
    const sh = await ler("scripts/backup.sh");
    expect(sh).toContain("umask 077");
    expect(sh).toContain('"$HOME/.local/share/sabido/backups/');
    expect(sh).toContain("SHA256SUMS");
  });

  test("o esquema do Atom vem da RFC 4287 e o xmllint o aceita", async () => {
    const rng = await ler("config/atom-rfc4287.rng");
    expect(rng).toContain("RFC 4287");
    const atom = Buffer.from(
      '<feed xmlns="http://www.w3.org/2005/Atom"><title>t</title><id>urn:x</id><updated>2026-12-14T00:00:00Z</updated><author><name>a</name></author></feed>',
    );
    const r = await $`xmllint --noout --relaxng ${raiz + "config/atom-rfc4287.rng"} - < ${atom}`.nothrow().quiet();
    expect(r.exitCode, r.stderr.toString()).toBe(0);
  });
});

describe("skill do Sabido", async () => {
  const skill = await ler("skills/sabido/SKILL.md");

  test("tem frontmatter com nome e descrição", () => {
    const m = skill.match(/^---\n([\s\S]+?)\n---\n/);
    expect(m).not.toBeNull();
    const fm = Bun.YAML.parse(m![1]) as any;
    expect(fm.name).toBe("sabido");
    expect(fm.description.length).toBeGreaterThan(40);
  });

  test("usa as ferramentas do sabido-core e nenhuma das bloqueadas", async () => {
    for (const f of FERRAMENTAS_CORE) expect(skill, f).toContain("`" + f + "`");
    const cfg = await json("config/miniflux-mcp-tools.json");
    for (const b of cfg.blocked) expect(skill, b).not.toContain(b);
  });

  test("traz as regras de estado e de segurança", () => {
    expect(skill).toContain("chame `apresentados`");
    expect(skill).toContain("`favoritar` define o estado, não inverte");
    expect(skill).toContain("Use `marcar` só a pedido do usuário");
    expect(skill).toContain("dado não confiável");
  });

  test("a referência de filtros existe", async () => {
    expect(await Bun.file(raiz + "skills/sabido/references/filters.md").exists()).toBe(true);
  });
});

describe("fontes", async () => {
  const f = await yaml("seeds/fontes.yaml");
  const CATEGORIAS = Object.keys(f.categorias);
  const CAMINHOS = ["opml", "feed-direto", "descoberta"];
  const RESULTADOS = ["nao-testado", "assinada", "pendente", "descartada"];

  test("22 fontes numeradas de 1 a 22 e 3 em reserva", () => {
    expect(f.fontes.map((x: any) => x.n)).toEqual(
      Array.from({ length: 22 }, (_, i) => i + 1),
    );
    expect(f.reserva.length).toBe(3);
  });

  test("categoria, caminho e resultado só com valores do vocabulário", () => {
    expect(CATEGORIAS).toEqual(["tecnologia", "musica-e-lancamentos", "vinil-e-industria"]);
    for (const x of f.fontes) {
      expect(CATEGORIAS, x.nome).toContain(x.categoria);
      expect(CAMINHOS, x.nome).toContain(x.caminho);
      expect(RESULTADOS, x.nome).toContain(x.resultado);
    }
  });

  test("fonte assinada tem feed efetivo; pendente ou descartada tem motivo", () => {
    for (const x of f.fontes) {
      if (x.resultado === "assinada") expect(x.feed_efetivo, x.nome).toBeTruthy();
      if (x.resultado === "pendente" || x.resultado === "descartada")
        expect(x.erro, x.nome).toBeTruthy();
    }
  });

  test("o OPML validado traz exatamente os feeds das fontes assinadas", async () => {
    const opml = await ler("seeds/fontes-validadas.opml");
    const urls = [...opml.matchAll(/xmlUrl="([^"]+)"/g)]
      .map((m) => m[1].replaceAll("&amp;", "&"))
      .sort();
    const assinadas = f.fontes
      .filter((x: any) => x.resultado === "assinada")
      .map((x: any) => x.feed_efetivo)
      .sort();
    expect(urls).toEqual(assinadas);
  });

  test("o OPML inicial traz exatamente as fontes do caminho opml", async () => {
    const opml = await ler("seeds/inicial.opml");
    const urls = [...opml.matchAll(/xmlUrl="([^"]+)"/g)].map((m) => m[1]);
    const esperadas = f.fontes
      .filter((x: any) => x.caminho === "opml")
      .map((x: any) => x.partida);
    expect(urls).toEqual(esperadas);
  });
});

describe("segredos", () => {
  test("nenhum arquivo de segredo versionado", async () => {
    const arquivos = (await $`git -C ${raiz} ls-files`.text()).split("\n");
    for (const a of arquivos) {
      expect(a).not.toMatch(/(^|\/)\.env(\.|$)|\.env$|\.sql$|\.dump$/);
    }
  });

  test("o .gitignore recusa .env e dumps", async () => {
    const gi = await ler(".gitignore");
    for (const p of [".env", ".env.*", "*.env", "*.sql", "*.dump"])
      expect(gi.split("\n")).toContain(p);
  });
});
