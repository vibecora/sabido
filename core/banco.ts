// Banco sabido: itens, eventos e contribuições (proposta v0.1, "Estados").
// O texto dos artigos fica só no Miniflux; as conversas não são guardadas.
// SQL que roda igual no PostgreSQL e no SQLite (ADR 0002, item 4).
import type { SQL } from "bun";

export type TipoEvento = "entregue" | "apresentado" | "aprofundado";
export type TipoContribuicao = "nota" | "selecao";

export interface Item {
  id: number;
  url: string;
  titulo: string;
  fonte: string;
  categoria: string;
  publicado_em: string;
}

const ESQUEMA = [
  `create table if not exists itens (
     id integer primary key,
     url text not null,
     titulo text not null,
     fonte text not null,
     categoria text not null,
     publicado_em text not null)`,
  `create table if not exists eventos (
     id text primary key,
     item integer not null references itens(id),
     tipo text not null check (tipo in ('entregue', 'apresentado', 'aprofundado')),
     cliente text not null,
     momento text not null)`,
  `create index if not exists eventos_tipo_item on eventos (tipo, item)`,
  `create table if not exists contribuicoes (
     id text primary key,
     item integer not null references itens(id),
     tipo text not null check (tipo in ('nota', 'selecao')),
     texto text,
     destino text,
     cliente text not null,
     momento text not null)`,
  `create index if not exists contribuicoes_momento on contribuicoes (momento)`,
];

const agora = () => new Date().toISOString();

export class Banco {
  constructor(private readonly sql: SQL) {}

  async iniciar(): Promise<void> {
    for (const ddl of ESQUEMA) await this.sql.unsafe(ddl);
  }

  async guardarItens(itens: Item[]): Promise<void> {
    if (!itens.length) return;
    await this.sql`insert into itens ${this.sql(itens)}
      on conflict (id) do update set titulo = excluded.titulo, url = excluded.url,
        fonte = excluded.fonte, categoria = excluded.categoria`;
  }

  async existentes(ids: number[]): Promise<Set<number>> {
    if (!ids.length) return new Set();
    const r = await this.sql`select id from itens where id in ${this.sql(ids)}`;
    return new Set(r.map((x: any) => Number(x.id)));
  }

  async comEvento(tipo: TipoEvento, ids: number[]): Promise<Set<number>> {
    if (!ids.length) return new Set();
    const r = await this.sql`select distinct item from eventos
      where tipo = ${tipo} and item in ${this.sql(ids)}`;
    return new Set(r.map((x: any) => Number(x.item)));
  }

  async registrar(tipo: TipoEvento, ids: number[], cliente: string): Promise<void> {
    if (!ids.length) return;
    const momento = agora();
    const linhas = ids.map((item) => ({ id: crypto.randomUUID(), item, tipo, cliente, momento }));
    await this.sql`insert into eventos ${this.sql(linhas)}`;
  }

  /** Entregues e nunca apresentados, da entrega mais recente para a mais antiga. */
  async foraDoQueFoiMostrado(categoria?: string): Promise<number[]> {
    const r = await this.sql`
      select e.item, max(e.momento) as ultimo from eventos e join itens i on i.id = e.item
      where e.tipo = 'entregue'
        and (cast(${categoria ?? null} as text) is null or i.categoria = ${categoria ?? null})
        and not exists (select 1 from eventos a where a.item = e.item and a.tipo = 'apresentado')
      group by e.item order by ultimo desc, e.item desc`;
    return r.map((x: any) => Number(x.item));
  }

  async contribuir(c: {
    item: number;
    tipo: TipoContribuicao;
    texto: string | null;
    destino: string | null;
    cliente: string;
  }): Promise<string> {
    const id = crypto.randomUUID();
    await this.sql`insert into contribuicoes ${this.sql({ id, ...c, momento: agora() })}`;
    return id;
  }

  async contribuicoes(f: {
    tipo?: TipoContribuicao | "aprofundado";
    destino?: string;
    desde?: string;
    item?: number;
    limite: number;
  }): Promise<any[]> {
    const desde = f.desde ?? null;
    const item = f.item ?? null;
    const destino = f.destino ?? null;
    const linhas: any[] = [];
    if (f.tipo !== "aprofundado") {
      linhas.push(
        ...(await this.sql`
          select c.tipo, c.texto, c.destino, c.cliente, c.momento,
                 i.id as item, i.titulo, i.fonte, i.url
          from contribuicoes c join itens i on i.id = c.item
          where (cast(${f.tipo ?? null} as text) is null or c.tipo = ${f.tipo ?? null})
            and (cast(${destino} as text) is null or c.destino = ${destino})
            and (cast(${desde} as text) is null or c.momento >= ${desde})
            and (cast(${item} as integer) is null or c.item = ${item})
          order by c.momento desc limit ${f.limite}`),
      );
    }
    if ((f.tipo === undefined || f.tipo === "aprofundado") && destino === null) {
      linhas.push(
        ...(await this.sql`
          select 'aprofundado' as tipo, null as texto, null as destino, e.cliente, e.momento,
                 i.id as item, i.titulo, i.fonte, i.url
          from eventos e join itens i on i.id = e.item
          where e.tipo = 'aprofundado'
            and (cast(${desde} as text) is null or e.momento >= ${desde})
            and (cast(${item} as integer) is null or e.item = ${item})
          order by e.momento desc limit ${f.limite}`),
      );
    }
    return linhas
      .map((l) => ({ ...l, item: Number(l.item) }))
      .sort((a, b) => (a.momento < b.momento ? 1 : -1))
      .slice(0, f.limite);
  }
}
