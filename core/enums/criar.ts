// createEnum do @quave/enum com tipos: cada entrada ganha `name` (a chave) e
// `index`, e o TypeScript conhece as chaves. Padrão da skill quave-enums:
// nada de string solta; compare e guarde sempre `.name` (ou `.value`, quando
// um sistema externo dita o formato). ADR 0002, adendo da SAB-005b.
import { createEnum as criarQuave } from "@quave/enum";

export type Entrada<K extends string, V> = { readonly name: K; readonly index: number } & V;
export type Enum<T extends Record<string, object>, D extends object = {}> = {
  readonly [K in keyof T & string]: Entrada<K, Omit<D, keyof T[K]> & T[K]>;
};

export function createEnum<const T extends Record<string, object>, D extends object = {}>(
  entradas: T,
  opcoes?: { defaultFields?: D },
): Enum<T, D> {
  return Object.freeze(criarQuave(entradas, opcoes)) as Enum<T, D>;
}

/** Chaves do enum como tupla não vazia, para z.enum e checks do SQL. */
export function chaves<E extends Record<string, { name: string }>>(e: E) {
  return Object.keys(e) as [keyof E & string, ...(keyof E & string)[]];
}

/** Lista SQL das chaves, para `check (coluna in (...))`. Chaves são constantes do código. */
export function listaSql(e: Record<string, { name: string }>): string {
  return Object.keys(e).map((k) => `'${k}'`).join(", ");
}
