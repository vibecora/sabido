// Cliente mínimo da API REST do Miniflux, com a chave da conta leitor.
// Só as chamadas que o sabido-core usa; nada de usuários, chaves ou exclusão.
import type { StatusMiniflux } from "./enums/EstadoLeitura.ts";

export interface Entrada {
  id: number;
  title: string;
  url: string;
  author?: string;
  published_at: string;
  // "removed" existe no Miniflux, mas o Sabido nunca o usa (proposta v0.1).
  status: StatusMiniflux | "removed";
  starred: boolean;
  content: string;
  feed: { id: number; title: string; category?: { id: number; title: string } };
}

export interface Pagina {
  total: number;
  entries: Entrada[];
}

export interface FiltroEntradas {
  status?: StatusMiniflux;
  starred?: boolean;
  category_id?: number;
  published_after?: number;
  limit: number;
  offset?: number;
}

export class ErroMiniflux extends Error {
  constructor(readonly status: number, mensagem: string) {
    super(mensagem);
  }
}

export class Miniflux {
  constructor(private readonly url: string, private readonly chave: string) {}

  private async pedir(metodo: string, caminho: string, corpo?: unknown, bruto = false): Promise<any> {
    const r = await fetch(this.url.replace(/\/$/, "") + caminho, {
      method: metodo,
      headers: {
        "X-Auth-Token": this.chave,
        ...(corpo === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      signal: AbortSignal.timeout(30_000),
    });
    if (r.status === 204) return null;
    const texto = await r.text();
    if (!r.ok) {
      let msg = texto.slice(0, 200);
      try {
        msg = JSON.parse(texto).error_message ?? msg;
      } catch {}
      throw new ErroMiniflux(r.status, `Miniflux ${metodo} ${caminho.split("?")[0]}: ${r.status} ${msg}`);
    }
    if (bruto) return texto;
    return texto ? JSON.parse(texto) : null;
  }

  entradas(f: FiltroEntradas): Promise<Pagina> {
    const q = new URLSearchParams({ order: "published_at", direction: "desc", limit: String(f.limit) });
    if (f.status) q.set("status", f.status);
    if (f.starred) q.set("starred", "true");
    if (f.category_id) q.set("category_id", String(f.category_id));
    if (f.published_after) q.set("published_after", String(f.published_after));
    if (f.offset) q.set("offset", String(f.offset));
    return this.pedir("GET", `/v1/entries?${q}`);
  }

  entrada(id: number): Promise<Entrada> {
    return this.pedir("GET", `/v1/entries/${id}`);
  }

  /** Conteúdo do site original, sem gravar por cima do que veio no feed. */
  async original(id: number): Promise<string> {
    const r = await this.pedir("GET", `/v1/entries/${id}/fetch-content?update_content=false`);
    return r?.content ?? "";
  }

  marcar(ids: number[], status: StatusMiniflux): Promise<null> {
    return this.pedir("PUT", "/v1/entries", { entry_ids: ids, status });
  }

  /** Inverte o favorito no Miniflux. Só chamar depois de conferir o estado. */
  inverterFavorito(id: number): Promise<null> {
    return this.pedir("PUT", `/v1/entries/${id}/bookmark`);
  }

  /** OPML das fontes assinadas, como o próprio Miniflux exporta. */
  opml(): Promise<string> {
    return this.pedir("GET", "/v1/export", undefined, true);
  }

  categorias(): Promise<{ id: number; title: string }[]> {
    return this.pedir("GET", "/v1/categories");
  }
}
