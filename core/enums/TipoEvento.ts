import { createEnum } from "./criar.ts";

/** Eventos que o sabido-core registra sozinho, guardados pela chave. */
export const TipoEvento = createEnum({
  ENTREGUE: { label: "Entregue", descricao: "o radar devolveu o item" },
  APRESENTADO: { label: "Apresentado", descricao: "a IA mostrou o item ao usuário" },
  APROFUNDADO: { label: "Aprofundado", descricao: "o item foi lido com `ler`", ehContribuicao: true },
}, { defaultFields: { ehContribuicao: false } });

export type TipoEventoChave = keyof typeof TipoEvento;
