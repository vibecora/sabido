import { createEnum } from "./criar.ts";

/** O que o usuário pede para guardar sobre um item, guardado pela chave. */
export const TipoContribuicao = createEnum({
  NOTA: { label: "Nota", exigeDestino: false },
  SELECAO: { label: "Seleção", exigeDestino: true },
});

export type TipoContribuicaoChave = keyof typeof TipoContribuicao;
