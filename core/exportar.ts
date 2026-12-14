// Saída em formatos abertos (proposta v0.1, SAB-006): Atom das seleções por
// destino, JSON das contribuições e OPML das fontes, gravados numa pasta local.
// Nada é publicado nem enviado: o arquivo fica na máquina.
import { createHash } from "node:crypto";
import { mkdir, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Feed } from "feed";
import type { Banco } from "./banco.ts";
import { FormatoExportacao, type FormatoExportacaoChave } from "./enums/FormatoExportacao.ts";
import { TipoContribuicao } from "./enums/TipoContribuicao.ts";
import type { Miniflux } from "./miniflux.ts";

export interface ArquivoExportado {
  formato: FormatoExportacaoChave;
  caminho: string;
  itens: number;
  destino?: string;
}

const TODAS = 1_000_000;

/** A biblioteca marca título e resumo como HTML; nota e título são texto puro. */
const comoHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** UUID estável (formato v5, SHA-1) para ids de feed que não mudam entre exportações. */
export function uuidEstavel(nome: string): string {
  const h = createHash("sha1").update(`sabido:${nome}`).digest("hex");
  const variante = ((parseInt(h[16], 16) & 0x3) | 0x8).toString(16);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-${variante}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** Nome de arquivo a partir do destino: só letras, números e hífen. */
export const nomeSeguro = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "sem-nome";

async function gravar(pasta: string, nome: string, conteudo: string): Promise<string> {
  await mkdir(pasta, { recursive: true, mode: 0o700 });
  const final = join(pasta, nome);
  const tmp = `${final}.tmp-${process.pid}`;
  await writeFile(tmp, conteudo, { mode: 0o600 });
  await rename(tmp, final);
  return final;
}

export async function exportarAtom(banco: Banco, pasta: string, destino?: string): Promise<ArquivoExportado[]> {
  const selecoes = await banco.contribuicoes({ tipo: TipoContribuicao.SELECAO.name, destino, limite: TODAS });
  const porDestino = new Map<string, any[]>();
  for (const s of selecoes) porDestino.set(s.destino, [...(porDestino.get(s.destino) ?? []), s]);
  if (destino && !porDestino.has(destino)) porDestino.set(destino, []);
  const saidas: ArquivoExportado[] = [];
  for (const [d, lista] of porDestino) {
    const recentes = [...lista].sort((a, b) => (a.momento < b.momento ? 1 : -1));
    const feed = new Feed({
      id: `urn:uuid:${uuidEstavel(`selecoes:${d}`)}`,
      title: `Sabido — seleções para ${d}`,
      description: `Itens separados na conversa para ${d}. Gerado localmente pelo sabido-core.`,
      updated: new Date(recentes[0]?.momento ?? Date.now()),
      generator: "sabido-core",
      author: { name: "Sabido" },
      language: "pt-BR",
    });
    for (const s of recentes) {
      feed.addItem({
        id: `urn:uuid:${s.id}`,
        title: comoHtml(s.titulo),
        link: s.url,
        date: new Date(s.momento),
        description: s.texto ? comoHtml(s.texto) : undefined,
        category: s.fonte ? [{ name: s.fonte, term: s.fonte }] : undefined,
      });
    }
    const nome = `selecoes-${nomeSeguro(d)}.${FormatoExportacao.ATOM.extensao}`;
    saidas.push({ formato: FormatoExportacao.ATOM.name, caminho: await gravar(pasta, nome, feed.atom1()), itens: lista.length, destino: d });
  }
  return saidas;
}

export async function exportarJson(banco: Banco, pasta: string): Promise<ArquivoExportado[]> {
  const contribuicoes = await banco.contribuicoes({ limite: TODAS });
  const corpo = { gerado_em: new Date().toISOString(), gerador: "sabido-core", contribuicoes };
  const nome = `contribuicoes.${FormatoExportacao.JSON.extensao}`;
  const caminho = await gravar(pasta, nome, JSON.stringify(corpo, null, 2) + "\n");
  return [{ formato: FormatoExportacao.JSON.name, caminho, itens: contribuicoes.length }];
}

export async function exportarOpml(mf: Miniflux, pasta: string): Promise<ArquivoExportado[]> {
  const opml = await mf.opml();
  const nome = `fontes.${FormatoExportacao.OPML.extensao}`;
  const itens = (opml.match(/<outline[^>]*xmlUrl=/g) ?? []).length;
  return [{ formato: FormatoExportacao.OPML.name, caminho: await gravar(pasta, nome, opml), itens }];
}
