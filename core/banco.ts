// Banco sabido: itens, eventos e contribuições (proposta v0.1, "Estados").
// O texto dos artigos fica só no Miniflux; as conversas não são guardadas.
// SQL que roda igual no PostgreSQL e no SQLite (ADR 0002, item 4). Tipos de
// evento e de contribuição guardados pela chave do enum (adendo da SAB-005b).
import type { SQL } from "bun";
import { listaSql } from "./enums/criar.ts";
import { TipoContribuicao, type TipoContribuicaoChave } from "./enums/TipoContribuicao.ts";
import { TipoEvento, type TipoEventoChave } from "./enums/TipoEvento.ts";

export interface Item {
  id: number;
  url: string;
  titulo: string;
  fonte: string;
  categoria: string;
  publicado_em: string;
}

/** Versão do esquema; cada passo de MIGRACOES leva da versão anterior a esta. */
export const VERSAO_ESQUEMA = 2;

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
     tipo text not null constraint eventos_tipo_check check (tipo in (${listaSql(TipoEvento)})),
     cliente text not null,
     momento text not null)`,
  `create index if not exists eventos_tipo_item on eventos (tipo, item)`,
  `create table if not exists contribuicoes (
     id text primary key,
     item integer not null references itens(id),
     tipo text not null constraint contribuicoes_tipo_check check (tipo in (${listaSql(TipoContribuicao)})),
     texto text,
     destino text,
     cliente text not null,
     momento text not null)`,
  `create index if not exists contribuicoes_momento on contribuicoes (momento)`,
  `create table if not exists esquema (versao integer not null)`,
];

/**
 * Passos para bancos criados antes. Só o PostgreSQL da máquina tem bancos
 * antigos; o SQLite dos testes nasce na versão atual e nunca roda estes passos.
 */
const MIGRACOES: Record<number, string[]> = {
  // 1 -> 2 (SAB-005b): tipos em minúsculas viram a chave do enum.
  2: [
    `alter table eventos drop constraint if exists eventos_tipo_check`,
    `update eventos set tipo = upper(tipo) where tipo <> upper(tipo)`,
    `alter table eventos add constraint eventos_tipo_check check (tipo in (${listaSql(TipoEvento)}))`,
    `alter table contribuicoes drop constraint if exists contribuicoes_tipo_check`,
    `update contribuicoes set tipo = upper(tipo) where tipo <> upper(tipo)`,
    `alter table contribuicoes add constraint contribuicoes_tipo_check check (tipo in (${listaSql(TipoContribuicao)}))`,
  ],
};

const agora = () => new Date().toISOString();

export class Banco {
  constructor(private readonly sql: SQL) {}

  private async existe(tabela: string): Promise<boolean> {
    try {
      await this.sql.unsafe(`select 1 from ${tabela} limit 1`);
      return true;
    } catch {
      return false;
    }
  }

  async iniciar(): Promise<void> {
    const bancoAntigo = (await this.existe("itens")) && !(await this.existe("esquema"));
    for (const ddl of ESQUEMA) await this.sql.unsafe(ddl);
    const [linha] = await this.sql`select versao from esquema`;
    let versao = linha ? Number(linha.versao) : bancoAntigo ? 1 : VERSAO_ESQUEMA;
    if (!linha) await this.sql`insert into esquema (versao) values (${versao})`;
    while (versao < VERSAO_ESQUEMA) {
      const proxima = versao + 1;
      await this.sql.begin(async (tx) => {
        for (const passo of MIGRACOES[proxima]) await tx.unsafe(passo);
        await tx`update esquema set versao = ${proxima}`;
      });
      versao = proxima;
    }
  }

  async versao(): Promise<number> {
    const [linha] = await this.sql`select versao from esquema`;
    return Number(linha.versao);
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

  async comEvento(tipo: TipoEventoChave, ids: number[]): Promise<Set<number>> {
    if (!ids.length) return new Set();
    const r = await this.sql`select distinct item from eventos
      where tipo = ${tipo} and item in ${this.sql(ids)}`;
    return new Set(r.map((x: any) => Number(x.item)));
  }

  async registrar(tipo: TipoEventoChave, ids: number[], cliente: string): Promise<void> {
    if (!ids.length) return;
    const momento = agora();
    const linhas = ids.map((item) => ({ id: crypto.randomUUID(), item, tipo, cliente, momento }));
    await this.sql`insert into eventos ${this.sql(linhas)}`;
  }

  /** Entregues e nunca apresentados, da entrega mais recente para a mais antiga. */
  async foraDoQueFoiMostrado(categoria?: string): Promise<number[]> {
    const r = await this.sql`
      select e.item, max(e.momento) as ultimo from eventos e join itens i on i.id = e.item
      where e.tipo = ${TipoEvento.ENTREGUE.name}
        and (cast(${categoria ?? null} as text) is null or i.categoria = ${categoria ?? null})
        and not exists (select 1 from eventos a
                        where a.item = e.item and a.tipo = ${TipoEvento.APRESENTADO.name})
      group by e.item order by ultimo desc, e.item desc`;
    return r.map((x: any) => Number(x.item));
  }

  async contribuir(c: {
    item: number;
    tipo: TipoContribuicaoChave;
    texto: string | null;
    destino: string | null;
    cliente: string;
  }): Promise<string> {
    const id = crypto.randomUUID();
    await this.sql`insert into contribuicoes ${this.sql({ id, ...c, momento: agora() })}`;
    return id;
  }

  /** Notas, seleções e aprofundamentos; `tipo` aceita as contribuições e os eventos que contam como uma. */
  async contribuicoes(f: {
    tipo?: TipoContribuicaoChave | TipoEventoChave;
    destino?: string;
    desde?: string;
    item?: number;
    limite: number;
  }): Promise<any[]> {
    const desde = f.desde ?? null;
    const item = f.item ?? null;
    const destino = f.destino ?? null;
    const doEvento = f.tipo && f.tipo in TipoEvento ? TipoEvento[f.tipo as TipoEventoChave] : null;
    const linhas: any[] = [];
    if (!doEvento) {
      linhas.push(
        ...(await this.sql`
          select c.id, c.tipo, c.texto, c.destino, c.cliente, c.momento,
                 i.id as item, i.titulo, i.fonte, i.url
          from contribuicoes c join itens i on i.id = c.item
          where (cast(${f.tipo ?? null} as text) is null or c.tipo = ${f.tipo ?? null})
            and (cast(${destino} as text) is null or c.destino = ${destino})
            and (cast(${desde} as text) is null or c.momento >= ${desde})
            and (cast(${item} as integer) is null or c.item = ${item})
          order by c.momento desc limit ${f.limite}`),
      );
    }
    const eventos = doEvento ? [doEvento] : f.tipo ? [] : Object.values(TipoEvento).filter((e) => e.ehContribuicao);
    if (destino === null) {
      for (const ev of eventos) {
        linhas.push(
          ...(await this.sql`
            select e.id, e.tipo, null as texto, null as destino, e.cliente, e.momento,
                   i.id as item, i.titulo, i.fonte, i.url
            from eventos e join itens i on i.id = e.item
            where e.tipo = ${ev.name}
              and (cast(${desde} as text) is null or e.momento >= ${desde})
              and (cast(${item} as integer) is null or e.item = ${item})
            order by e.momento desc limit ${f.limite}`),
        );
      }
    }
    return linhas
      .map((l) => ({ ...l, item: Number(l.item) }))
      .sort((a, b) => (a.momento < b.momento ? 1 : -1))
      .slice(0, f.limite);
  }
}
