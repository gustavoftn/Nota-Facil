// Tema editável pelo usuário: cores, fonte, cantos, tamanho, densidade.
import { local } from "./api";

export interface Paleta {
  fundo: string;
  superficie: string;
  texto: string;
}

export interface Tema {
  modo: "auto" | "claro" | "escuro";
  primaria: string;
  sucesso: string;
  alerta: string;
  perigo: string;
  claro: Paleta;
  escuro: Paleta;
  fonte: string;
  raio: number;       // px
  tamanho: number;    // px do texto base
  densidade: "compacta" | "normal" | "espacosa";
  barra: "lisa" | "listrada";
}

export const FONTES = [
  "Sistema",
  "Inter",
  "Roboto",
  "Poppins",
  "Nunito",
  "Lexend",
  "Merriweather",
  "JetBrains Mono",
] as const;

export const PRESETS: Record<string, Tema> = {
  Clássico: {
    modo: "auto", primaria: "#1b3f9e", sucesso: "#11805a", alerta: "#b86e00", perigo: "#c0322b",
    claro: { fundo: "#ffffff", superficie: "#f3f6fc", texto: "#0f1d3a" },
    escuro: { fundo: "#0c1424", superficie: "#142039", texto: "#e7ecf7" },
    fonte: "Inter", raio: 12, tamanho: 16, densidade: "normal", barra: "lisa",
  },
  Grafite: {
    modo: "escuro", primaria: "#e5e5e5", sucesso: "#4ade80", alerta: "#facc15", perigo: "#f87171",
    claro: { fundo: "#fafafa", superficie: "#ededed", texto: "#171717" },
    escuro: { fundo: "#111111", superficie: "#1d1d1d", texto: "#f5f5f5" },
    fonte: "JetBrains Mono", raio: 4, tamanho: 15, densidade: "compacta", barra: "listrada",
  },
  Oceano: {
    modo: "claro", primaria: "#0077b6", sucesso: "#2a9d8f", alerta: "#e9c46a", perigo: "#e76f51",
    claro: { fundo: "#f1fbff", superficie: "#ddf3fb", texto: "#03314b" },
    escuro: { fundo: "#021a29", superficie: "#06293f", texto: "#d8f1ff" },
    fonte: "Nunito", raio: 18, tamanho: 16, densidade: "espacosa", barra: "lisa",
  },
  "Pôr do sol": {
    modo: "claro", primaria: "#d9480f", sucesso: "#2b8a3e", alerta: "#f08c00", perigo: "#c92a2a",
    claro: { fundo: "#fff8f0", superficie: "#ffe8d6", texto: "#3d1c0b" },
    escuro: { fundo: "#1f0f08", superficie: "#2e1810", texto: "#ffe8d6" },
    fonte: "Poppins", raio: 14, tamanho: 16, densidade: "normal", barra: "lisa",
  },
};

const CHAVE = "boletim.tema";
export const temaPadrao = (): Tema => structuredClone(PRESETS["Clássico"]);
export const carregarTema = (): Tema => ({ ...temaPadrao(), ...local.ler<Partial<Tema>>(CHAVE, {}) });
export const salvarTema = (t: Tema) => local.gravar(CHAVE, t);

const ESPACO = { compacta: 0.75, normal: 1, espacosa: 1.3 };

export function escuroAgora(t: Tema): boolean {
  if (t.modo === "auto") return window.matchMedia("(prefers-color-scheme: dark)").matches;
  return t.modo === "escuro";
}

/** Aplica o tema como variáveis CSS na raiz do documento */
export function aplicarTema(t: Tema) {
  const p = escuroAgora(t) ? t.escuro : t.claro;
  const r = document.documentElement;
  const vars: Record<string, string> = {
    "--fundo": p.fundo,
    "--superficie": p.superficie,
    "--texto": p.texto,
    "--primaria": t.primaria,
    "--sucesso": t.sucesso,
    "--alerta": t.alerta,
    "--perigo": t.perigo,
    "--raio": `${t.raio}px`,
    "--tamanho": `${t.tamanho}px`,
    "--esp": String(ESPACO[t.densidade]),
    "--fonte": t.fonte === "Sistema" ? "system-ui, sans-serif" : `"${t.fonte}", system-ui, sans-serif`,
  };
  for (const [k, v] of Object.entries(vars)) r.style.setProperty(k, v);
  r.style.colorScheme = escuroAgora(t) ? "dark" : "light";
  r.dataset.barra = t.barra;
  carregarFonte(t.fonte);
}

function carregarFonte(nome: string) {
  if (nome === "Sistema") return;
  const id = "fonte-" + nome.replace(/\s/g, "-");
  if (document.getElementById(id)) return;
  const link = document.createElement("link");
  link.id = id;
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(nome)}:wght@400;600;700&display=swap`;
  document.head.appendChild(link);
}
