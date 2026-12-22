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
  "Schibsted Grotesk",
  "Inter",
  "Roboto",
  "Poppins",
  "Nunito",
  "Lexend",
  "Merriweather",
  "JetBrains Mono",
] as const;

export const PRESETS: Record<string, Tema> = {
  "Caneta azul": {
    modo: "auto", primaria: "#2438c9", sucesso: "#0b7a57", alerta: "#a85c00", perigo: "#cc1f36",
    claro: { fundo: "#eaeef7", superficie: "#ffffff", texto: "#171d3a" },
    escuro: { fundo: "#141930", superficie: "#1e2542", texto: "#e8ebfa" },
    fonte: "Schibsted Grotesk", raio: 14, tamanho: 16, densidade: "normal", barra: "lisa",
  },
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
const CHAVE_VERSAO = "boletim.tema.versao";
export const temaPadrao = (): Tema => structuredClone(PRESETS["Caneta azul"]);
export const mesmoTema = (a: Tema, b: Tema) => JSON.stringify(a) === JSON.stringify(b);

export function carregarTema(): Tema {
  const salvo = { ...temaPadrao(), ...local.ler<Partial<Tema>>(CHAVE, {}) };
  // O app sempre gravou o tema, mesmo sem ninguém mexer nele. Quem ainda está no
  // padrão antigo recebe o novo uma única vez; quem personalizou fica como está.
  if (local.ler(CHAVE_VERSAO, 1) >= 2) return salvo;
  const tema = mesmoTema(salvo, PRESETS["Clássico"]) ? temaPadrao() : salvo;
  local.gravar(CHAVE, tema);
  local.gravar(CHAVE_VERSAO, 2);
  return tema;
}
export const salvarTema = (t: Tema) => local.gravar(CHAVE, t);

const ESPACO = { compacta: 0.75, normal: 1, espacosa: 1.3 };

export function escuroAgora(t: Tema): boolean {
  if (t.modo === "auto") return window.matchMedia("(prefers-color-scheme: dark)").matches;
  return t.modo === "escuro";
}

// ---------- contraste: qualquer cor escolhida continua legível nos dois modos ----------
type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) || 0) as Rgb;
const hex = (c: Rgb) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
/** Mistura b em a; q = 0 devolve a, q = 1 devolve b */
const misturar = (a: string, b: string, q: number) => {
  const [x, y] = [rgb(a), rgb(b)];
  return hex(x.map((v, i) => v + (y[i] - v) * q) as Rgb);
};
function luminancia(cor: string) {
  const [r, g, b] = rgb(cor).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contraste(a: string, b: string) {
  const [x, y] = [luminancia(a), luminancia(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
/** Aproxima a cor do texto só o necessário para atingir o contraste sobre fundo e cartões */
function legivel(cor: string, p: Paleta, minimo: number) {
  for (let q = 0; q < 1; q += 0.05) {
    const c = misturar(cor, p.texto, q);
    if (Math.min(contraste(c, p.fundo), contraste(c, p.superficie)) >= minimo) return c;
  }
  return p.texto;
}
const sobre = (cor: string) => (contraste(cor, "#ffffff") >= contraste(cor, "#10142b") ? "#ffffff" : "#10142b");

/** Aplica o tema como variáveis CSS na raiz do documento */
export function aplicarTema(t: Tema) {
  const p = escuroAgora(t) ? t.escuro : t.claro;
  const r = document.documentElement;
  const primaria = legivel(t.primaria, p, 3);
  // Menu e capa: a cor principal, a não ser que ela seja clara demais para um bloco grande
  const capa = luminancia(t.primaria) > 0.25 ? p.superficie : escuroAgora(t) ? misturar(t.primaria, p.fundo, 0.55) : misturar(t.primaria, "#000000", 0.12);
  const vars: Record<string, string> = {
    "--fundo": p.fundo,
    "--superficie": p.superficie,
    "--texto": p.texto,
    // cor cheia (barras, botões) e a versão para textos, com contraste maior
    "--primaria": primaria,
    "--sucesso": legivel(t.sucesso, p, 3),
    "--alerta": legivel(t.alerta, p, 3),
    "--perigo": legivel(t.perigo, p, 3),
    "--primaria-texto": legivel(t.primaria, p, 5.2),
    "--sucesso-texto": legivel(t.sucesso, p, 5.2),
    "--alerta-texto": legivel(t.alerta, p, 5.2),
    "--perigo-texto": legivel(t.perigo, p, 5.2),
    "--sobre-primaria": sobre(primaria),
    "--capa": capa,
    "--sobre-capa": capa === p.superficie ? p.texto : sobre(capa),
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
