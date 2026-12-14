#!/usr/bin/env bun
// sabido-core por stdio. Lê a configuração de ~/.config/sabido/ (fora do Git)
// e nunca escreve segredo em log: o stdout é só do protocolo MCP.
import { SQL } from "bun";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { Banco } from "./banco.ts";
import { criarServidor } from "./ferramentas.ts";
import { Miniflux } from "./miniflux.ts";

async function lerEnv(caminho: string): Promise<Record<string, string>> {
  const arq = Bun.file(caminho);
  if (!(await arq.exists())) throw new Error(`sabido-core: falta ${caminho}`);
  const env: Record<string, string> = {};
  for (const linha of (await arq.text()).split("\n")) {
    const m = linha.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
  }
  return env;
}

const dir = `${process.env.HOME}/.config/sabido`;
const mcp = await lerEnv(`${dir}/mcp.env`);
const core = await lerEnv(`${dir}/core.env`);
if (!mcp.MINIFLUX_URL || !mcp.MINIFLUX_API_KEY) throw new Error("sabido-core: mcp.env incompleto");
if (!core.SABIDO_DATABASE_URL) throw new Error("sabido-core: core.env sem SABIDO_DATABASE_URL");

const sql = new SQL(core.SABIDO_DATABASE_URL);
const banco = new Banco(sql);
await banco.iniciar();
const servidor = criarServidor(new Miniflux(mcp.MINIFLUX_URL, mcp.MINIFLUX_API_KEY), banco, {
  pastaExportacao: `${process.env.HOME}/.local/share/sabido/exports`,
});
await servidor.connect(new StdioServerTransport());
