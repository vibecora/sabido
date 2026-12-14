// sabido-core contra um Miniflux simulado e o banco em SQLite na memória
// (ADR 0002, item 4). Prova os critérios de pronto do SAB-005 com dois
// clientes MCP de verdade: "claude-code" e "codex".
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { SQL } from "bun";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { $ } from "bun";
import { Banco } from "../core/banco.ts";
import { FormatoExportacao } from "../core/enums/FormatoExportacao.ts";
import { EstadoLeitura } from "../core/enums/EstadoLeitura.ts";
import { TipoContribuicao } from "../core/enums/TipoContribuicao.ts";
import { TipoEvento } from "../core/enums/TipoEvento.ts";
import { criarServidor } from "../core/ferramentas.ts";
import { Miniflux } from "../core/miniflux.ts";
import { htmlParaTexto, resumo } from "../core/texto.ts";

const CHAVE = "chave-de-teste";
const OPML = `<?xml version="1.0" encoding="UTF-8"?>\n<opml version="2.0"><head><title>Miniflux</title></head><body><outline text="Tecnologia"><outline title="Fonte Tec" text="Fonte Tec" xmlUrl="https://exemplo.test/feed" htmlUrl="https://exemplo.test/" type="rss"></outline></outline></body></opml>\n`;
const PASTA = process.env.SABIDO_PASTA_TESTE ?? mkdtempSync(join(tmpdir(), "sabido-exports-"));
const ESQUEMA_ATOM = new URL("../config/atom-rfc4287.rng", import.meta.url).pathname;
const CATEGORIAS = [
  { id: 3, title: "Tecnologia" },
  { id: 4, title: "Música e lançamentos" },
];
const longo = "<p>" + "Parágrafo com <b>negrito</b> &amp; entidade. ".repeat(40) + "</p>";

type E = { id: number; title: string; url: string; published_at: string; status: string;
  starred: boolean; content: string; feed: any; author?: string };
const entradas: E[] = [];
for (let i = 1; i <= 130; i++) {
  const cat = i % 2 ? CATEGORIAS[0] : CATEGORIAS[1];
  entradas.push({
    id: i,
    title: `Item ${i}`,
    url: `https://exemplo.test/${i}`,
    published_at: new Date(Date.UTC(2026, 11, 1, 0, i)).toISOString(),
    status: "unread",
    starred: false,
    content: i === 7 ? "<p>Curto.</p>" : `<script>alert(1)</script>${longo}`,
    feed: { id: 100 + (i % 2), title: i % 2 ? "Fonte Tec" : "Fonte Som", category: cat },
  });
}
entradas.push({
  id: 500, title: "Lido e guardado", url: "https://exemplo.test/500",
  published_at: "2026-11-01T00:00:00Z", status: "read", starred: true, content: longo,
  feed: { id: 101, title: "Fonte Tec", category: CATEGORIAS[0] },
});

let servidorHttp: ReturnType<typeof Bun.serve>;
const chamadas: string[] = [];

function rotear(req: Request, corpo: any): Response {
  const u = new URL(req.url);
  chamadas.push(`${req.method} ${u.pathname}`);
  if (req.headers.get("X-Auth-Token") !== CHAVE) return Response.json({ error_message: "x" }, { status: 401 });
  const um = u.pathname.match(/^\/v1\/entries\/(\d+)(\/[a-z-]+)?$/);
  if (req.method === "GET" && u.pathname === "/v1/categories") return Response.json(CATEGORIAS);
  if (req.method === "GET" && u.pathname === "/v1/export") return new Response(OPML, { headers: { "Content-Type": "text/xml" } });
  if (req.method === "GET" && u.pathname === "/v1/entries") {
    const q = u.searchParams;
    let l = entradas.filter((e) =>
      (!q.get("status") || e.status === q.get("status")) &&
      (!q.get("starred") || e.starred) &&
      (!q.get("category_id") || e.feed.category.id === Number(q.get("category_id"))) &&
      (!q.get("published_after") || Date.parse(e.published_at) / 1000 > Number(q.get("published_after"))));
    l = l.sort((a, b) => (a.published_at < b.published_at ? 1 : -1));
    const off = Number(q.get("offset") ?? 0);
    return Response.json({ total: l.length, entries: l.slice(off, off + Number(q.get("limit"))) });
  }
  if (req.method === "PUT" && u.pathname === "/v1/entries") {
    for (const e of entradas) if (corpo.entry_ids.includes(e.id)) e.status = corpo.status;
    return new Response(null, { status: 204 });
  }
  if (um) {
    const e = entradas.find((x) => x.id === Number(um[1]));
    if (!e) return Response.json({ error_message: "entry not found" }, { status: 404 });
    if (req.method === "GET" && !um[2]) return Response.json(e);
    if (req.method === "GET" && um[2] === "/fetch-content") {
      expect(u.searchParams.get("update_content")).toBe("false");
      return Response.json({ content: `<article>${longo}</article>` });
    }
    if (req.method === "PUT" && um[2] === "/bookmark") {
      e.starred = !e.starred;
      return new Response(null, { status: 204 });
    }
  }
  return Response.json({ error_message: "rota" }, { status: 404 });
}

const banco = new Banco(new SQL("sqlite://:memory:"));
const clientes: Record<string, Client> = {};

async function conectar(nome: string) {
  const mf = new Miniflux(`http://127.0.0.1:${servidorHttp.port}`, CHAVE);
  const servidor = criarServidor(mf, banco, { pastaExportacao: PASTA });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await servidor.connect(a);
  const c = new Client({ name: nome, version: "1" });
  await c.connect(b);
  return c;
}

async function chamar(cliente: string, nome: string, args: Record<string, unknown> = {}) {
  const r: any = await clientes[cliente].callTool({ name: nome, arguments: args });
  if (r.isError) throw new Error(r.content[0].text);
  return JSON.parse(r.content[0].text);
}

beforeAll(async () => {
  servidorHttp = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(req) {
      const corpo = req.method === "PUT" ? await req.json().catch(() => null) : null;
      return rotear(req, corpo);
    },
  });
  await banco.iniciar();
  await banco.iniciar(); // idempotente
  clientes["claude-code"] = await conectar("claude-code");
  clientes.codex = await conectar("codex");
});

afterAll(() => servidorHttp.stop(true));

describe("texto limpo", () => {
  test("tira script, tags e entidades", () => {
    const t = htmlParaTexto("<script>x()</script><p>a &amp; b</p><p>c&#233; &nbsp;d</p>");
    expect(t).toBe("a & b\n\ncé d");
  });
  test("resumo tem no máximo 280 caracteres e nenhuma tag", () => {
    const r = resumo(longo);
    expect(r.length).toBeLessThanOrEqual(280);
    expect(r).not.toContain("<");
    expect(r.endsWith("…")).toBe(true);
  });
});

describe("sabido-core", () => {
  test("expõe exatamente as nove ferramentas do 0.1.1", async () => {
    const { tools } = await clientes.codex.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(
      ["a_ler", "anotar", "apresentados", "contribuicoes", "exportar", "favoritar", "ler", "marcar", "radar", "selecionar"],
    );
  });

  test("radar com categoria sem acento devolve ficha compacta só daquela categoria", async () => {
    const r = await chamar("claude-code", "radar", { categoria: "musica", limite: 3 });
    expect(r.itens.length).toBe(3);
    expect(r.nao_lidos_no_filtro).toBe(65);
    expect(r.ha_mais).toBe(true);
    for (const i of r.itens) {
      expect(i.categoria).toBe("Música e lançamentos");
      expect(Object.keys(i).sort()).toEqual(["categoria", "data", "fonte", "id", "link", "resumo", "titulo"]);
      expect(i.resumo.length).toBeLessThanOrEqual(280);
    }
    expect(JSON.stringify(r)).not.toContain("<script>");
  });

  test("perguntar de novo não repete itens, nem de outro cliente, até esgotar", async () => {
    const vistos = new Set<number>();
    const ja = await banco.comEvento(TipoEvento.ENTREGUE.name, entradas.map((e) => e.id));
    for (const id of ja) vistos.add(id);
    let ultima: any;
    for (let i = 0, cliente = "codex"; i < 20; i++, cliente = cliente === "codex" ? "claude-code" : "codex") {
      ultima = await chamar(cliente, "radar");
      for (const it of ultima.itens) {
        expect(vistos.has(it.id)).toBe(false);
        vistos.add(it.id);
      }
      if (!ultima.ha_mais) break;
    }
    expect(vistos.size).toBe(130);
    const vazio = await chamar("codex", "radar");
    expect(vazio.itens).toEqual([]);
    expect(vazio.ha_mais).toBe(false);
  });

  test("ficou de fora: entregues e não apresentados, sem registrar entrega", async () => {
    const mostrados = entradas.filter((e) => e.id <= 128).map((e) => e.id);
    await chamar("codex", "apresentados", { ids: mostrados.slice(0, 100) });
    await chamar("claude-code", "apresentados", { ids: mostrados.slice(100) });
    const r = await chamar("codex", "radar", { ficou_de_fora: true });
    expect(r.itens.map((i: any) => i.id).sort()).toEqual([129, 130]);
  });

  test("uma nota feita no Claude Code aparece no Codex, com a origem", async () => {
    await chamar("claude-code", "anotar", { id: 12, texto: "vale um post sobre prensagem" });
    const r = await chamar("codex", "contribuicoes", { tipo: TipoContribuicao.NOTA.name });
    expect(r.contribuicoes).toHaveLength(1);
    expect(r.contribuicoes[0]).toMatchObject({
      item: 12, titulo: "Item 12", texto: "vale um post sobre prensagem", cliente: "claude-code",
    });
  });

  test("favoritar duas vezes deixa favoritado; desfavoritar é explícito", async () => {
    const um = await chamar("codex", "favoritar", { ids: [20] });
    const dois = await chamar("claude-code", "favoritar", { ids: [20] });
    expect(um.itens[0]).toEqual({ id: 20, favorito: true, mudou: true });
    expect(dois.itens[0]).toEqual({ id: 20, favorito: true, mudou: false });
    const tira = await chamar("codex", "favoritar", { ids: [20, 21], favorito: false });
    expect(tira.itens).toEqual([
      { id: 20, favorito: false, mudou: true },
      { id: 21, favorito: false, mudou: false },
    ]);
  });

  test("ler busca o original quando o feed vem curto e registra aprofundado", async () => {
    const curto = await chamar("codex", "ler", { id: 7 });
    expect(curto.origem).toBe("site original");
    expect(curto.texto).toContain("negrito & entidade");
    const cheio = await chamar("codex", "ler", { id: 9, max_caracteres: 500 });
    expect(cheio.origem).toBe("feed");
    expect(cheio.truncado).toBe(true);
    expect(cheio.texto.length).toBe(500);
    expect(cheio.texto).not.toContain("alert");
    const r = await chamar("claude-code", "contribuicoes", { tipo: TipoEvento.APROFUNDADO.name });
    expect(r.contribuicoes.map((c: any) => c.item).sort()).toEqual([7, 9]);
  });

  test("marcar define o estado e devolve o estado final", async () => {
    const lido = await chamar("codex", "marcar", { ids: [3, 5], estado: EstadoLeitura.LIDO.name });
    expect(lido.itens).toEqual([{ id: 3, estado: EstadoLeitura.LIDO.name }, { id: 5, estado: EstadoLeitura.LIDO.name }]);
    const de_novo = await chamar("codex", "marcar", { ids: [3], estado: EstadoLeitura.LIDO.name });
    expect(de_novo.itens).toEqual([{ id: 3, estado: EstadoLeitura.LIDO.name }]);
    await chamar("codex", "marcar", { ids: [5], estado: EstadoLeitura.NAO_LIDO.name });
    expect(entradas.find((e) => e.id === 5)!.status).toBe("unread");
  });

  test("seleção guarda destino normalizado e filtra por destino", async () => {
    await chamar("codex", "selecionar", { id: 14, destino: "Amodiscos", nota: "reedição" });
    await chamar("codex", "selecionar", { id: 16, destino: "rafa" });
    const r = await chamar("claude-code", "contribuicoes", { destino: "amodiscos" });
    expect(r.contribuicoes).toHaveLength(1);
    expect(r.contribuicoes[0]).toMatchObject({ item: 14, tipo: TipoContribuicao.SELECAO.name, destino: "amodiscos", texto: "reedição" });
  });

  test("exportar ATOM gera um feed válido pela RFC 4287 por destino", async () => {
    await chamar("claude-code", "selecionar", { id: 18, destino: "amodiscos", nota: "prensagem <nova> & rara" });
    const r = await chamar("codex", "exportar", { formato: FormatoExportacao.ATOM.name });
    expect(r.pasta).toBe(PASTA);
    expect(r.arquivos.map((a: any) => [a.destino, a.itens]).sort()).toEqual([["amodiscos", 2], ["rafa", 1]]);
    for (const a of r.arquivos) {
      const v = await $`xmllint --noout --relaxng ${ESQUEMA_ATOM} ${a.caminho}`.nothrow().quiet();
      expect(v.exitCode, v.stderr.toString()).toBe(0);
    }
    const xml = readFileSync(join(PASTA, "selecoes-amodiscos.atom"), "utf8");
    const ids = [...xml.matchAll(/<id>(urn:uuid:[^<]+)<\/id>/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBe(3);
    expect(xml).toContain("prensagem &lt;nova&gt; &amp; rara");
    expect(xml).toContain("Item 18");
    const de_novo = await chamar("codex", "exportar", { formato: FormatoExportacao.ATOM.name, destino: "Amodiscos" });
    expect(de_novo.arquivos).toHaveLength(1);
    expect(readFileSync(join(PASTA, "selecoes-amodiscos.atom"), "utf8").match(/<id>[^<]+<\/id>/)![0]).toBe(
      xml.match(/<id>[^<]+<\/id>/)![0],
    );
  });

  test("exportar JSON traz todas as contribuições e OPML vem do Miniflux", async () => {
    const j = await chamar("codex", "exportar", { formato: FormatoExportacao.JSON.name });
    const corpo = JSON.parse(readFileSync(j.arquivos[0].caminho, "utf8"));
    const tipos = new Set(corpo.contribuicoes.map((c: any) => c.tipo));
    expect([...tipos].sort()).toEqual([TipoContribuicao.NOTA.name, TipoContribuicao.SELECAO.name, TipoEvento.APROFUNDADO.name].sort());
    expect(j.arquivos[0].itens).toBe(corpo.contribuicoes.length);
    const o = await chamar("codex", "exportar", { formato: FormatoExportacao.OPML.name });
    expect(readFileSync(o.arquivos[0].caminho, "utf8")).toBe(OPML);
    expect(o.arquivos[0].itens).toBe(1);
    expect(readdirSync(PASTA).sort()).toEqual(["contribuicoes.json", "fontes.opml", "selecoes-amodiscos.atom", "selecoes-rafa.atom"]);
    const erro: any = await clientes.codex.callTool({ name: "exportar", arguments: { formato: FormatoExportacao.JSON.name, destino: "rafa" } });
    expect(erro.isError).toBe(true);
  });

  test("a_ler traz não lidos e favoritos, inclusive favorito já lido", async () => {
    const r = await chamar("codex", "a_ler", { categoria: "Tecnologia", limite: 5 });
    expect(r.itens.find((i: any) => i.id === 500)).toMatchObject({ lido: true, favorito: true });
    expect(r.itens.filter((i: any) => !i.lido).length).toBe(5);
  });

  test("categoria inexistente responde com as que existem", async () => {
    const r: any = await clientes.codex.callTool({ name: "radar", arguments: { categoria: "Esportes" } });
    expect(r.isError).toBe(true);
    expect(r.content[0].text).toContain("Tecnologia");
  });

  test("nenhuma chamada apaga ou usa rota fora das previstas", () => {
    expect(chamadas.some((c) => c.startsWith("DELETE"))).toBe(false);
    for (const c of chamadas)
      expect(c).toMatch(/^(GET \/v1\/(entries|categories|export)|GET \/v1\/entries\/\d+(\/fetch-content)?|PUT \/v1\/entries(\/\d+\/bookmark)?)$/);
  });
});
