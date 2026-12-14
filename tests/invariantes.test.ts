// Gate do Sabido v0.1.0: prova as garantias da proposta revisada nos arquivos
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

// Proposta: "bloqueadas" e "liberadas" no 0.1.0. A regra tem os dois lados.
const TEM_DE_BLOQUEAR = [
  "delete_feed", "delete_category", "mark_feed_as_read",
  "mark_category_as_read", "mark_all_as_read", "flush_history", "save_entry",
  "create_user", "delete_user", "get_users", "get_user_by_id",
  "get_user_by_username", "create_api_key", "delete_api_key", "get_api_keys",
  "get_feed_icon", "get_icon", "get_enclosure",
];
const TEM_DE_LIBERAR = [
  "discover", "get_feeds", "create_feed", "update_feed", "get_categories",
  "create_category", "get_entries", "get_entry", "fetch_original_content",
  "update_entry_status", "toggle_starred", "export", "healthcheck",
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

  test("o banco não publica porta nenhuma no 0.1.0", () => {
    expect(compose.services.db.ports).toBeUndefined();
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

  test("mcp.sh roda a imagem por digest, com a chave fora do repositório", async () => {
    const sh = await ler("scripts/mcp.sh");
    expect(sh).toMatch(/jwonder\/miniflux-mcp@sha256:[0-9a-f]{64}/);
    expect(sh).not.toContain(":latest");
    expect(sh).toContain('--env-file "$HOME/.config/sabido/mcp.env"');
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

describe("skill do Sabido", async () => {
  const skill = await ler("skills/sabido/SKILL.md");

  test("tem frontmatter com nome e descrição", () => {
    const m = skill.match(/^---\n([\s\S]+?)\n---\n/);
    expect(m).not.toBeNull();
    const fm = Bun.YAML.parse(m![1]) as any;
    expect(fm.name).toBe("sabido");
    expect(fm.description.length).toBeGreaterThan(40);
  });

  test("traz as regras que o código do MCP exige", () => {
    expect(skill).toContain("`limit` de até 15");
    expect(skill).toContain("Nunca use o status `removed`");
    expect(skill).toContain("Antes de `toggle_starred`, confira o estado atual");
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
