import { createEnum } from "./criar.ts";

/** Lido e não lido. O `value` é o formato do Miniflux, que não controlamos. */
export const EstadoLeitura = createEnum({
  LIDO: { value: "read", label: "Lido" },
  NAO_LIDO: { value: "unread", label: "Não lido" },
});

export type EstadoLeituraChave = keyof typeof EstadoLeitura;
export type StatusMiniflux = (typeof EstadoLeitura)[EstadoLeituraChave]["value"];

export const estadoPorStatus = (status: string) =>
  Object.values(EstadoLeitura).find((e) => e.value === status);
