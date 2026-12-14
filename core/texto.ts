// Texto limpo a partir do HTML dos feeds (ADR 0002, item 6). O conteúdo é dado
// não confiável: aqui ele só perde a marcação, nunca é interpretado.

const ENTIDADES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  laquo: "«", raquo: "»", ldquo: "“", rdquo: "”", lsquo: "‘", rsquo: "’",
  ndash: "–", mdash: "—", hellip: "…", middot: "·", copy: "©", reg: "®",
  deg: "°", ordf: "ª", ordm: "º", euro: "€",
};

function decodificar(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
    }
    return ENTIDADES[e.toLowerCase()] ?? m;
  });
}

/** HTML para texto corrido, com parágrafos separados por linha em branco. */
export function htmlParaTexto(html: string | null | undefined): string {
  if (!html) return "";
  const s = html
    .replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<li\b[^>]*>/gi, "\n• ")
    .replace(/<\/?(p|div|section|article|blockquote|figure|figcaption|h[1-6]|ul|ol|li|tr|table|pre|hr)\b[^>]*>/gi, "\n\n")
    .replace(/<[^>]+>/g, " ");
  return decodificar(s)
    .replace(/[ \t\f\v ]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Resumo de uma linha, sem HTML, com no máximo `max` caracteres. */
export function resumo(html: string | null | undefined, max = 280): string {
  const t = htmlParaTexto(html).replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const corte = t.slice(0, max - 1);
  const espaco = corte.lastIndexOf(" ");
  return (espaco > max * 0.6 ? corte.slice(0, espaco) : corte).trimEnd() + "…";
}

/** Para comparar nomes de categoria sem acento nem caixa. */
export function normalizar(s: string): string {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}
