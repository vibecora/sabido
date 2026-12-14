import { createEnum } from "./criar.ts";

/** Saídas do `exportar` (SAB-006). O Atom sai um arquivo por destino de seleção. */
export const FormatoExportacao = createEnum({
  ATOM: { label: "Atom das seleções", extensao: "atom", porDestino: true },
  JSON: { label: "JSON das contribuições", extensao: "json" },
  OPML: { label: "OPML das fontes", extensao: "opml" },
}, { defaultFields: { porDestino: false } });

export type FormatoExportacaoChave = keyof typeof FormatoExportacao;
