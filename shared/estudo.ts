// Plano de estudo: divide o que falta pelos dias até a prova.
import type { Material } from "./types";

/** Material estudado -> dia em que foi marcado ("AAAA-MM-DD") */
export type Estudados = Record<string, string>;

export interface Plano {
  /** Dias para estudar, contando hoje e sem contar o dia da prova */
  dias: number;
  /** Quantos materiais por dia para terminar na véspera */
  porDia: number;
  feitosHoje: number;
  /** O que ainda falta da meta de hoje, na ordem da matéria */
  hoje: Material[];
}

/** "AAAA-MM-DD" no horário local */
export function diaLocal(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** hoje e prova: "AAAA-MM-DD" */
export function planejar(materiais: Material[], estudados: Estudados, hoje: string, prova: string): Plano {
  const dias = Math.max(1, Math.round((Date.parse(prova) - Date.parse(hoje)) / 864e5));
  const faltam = materiais.filter((m) => !estudados[m.id]);
  // O que foi feito hoje conta na meta de hoje; sem isso a lista se encheria de novo a cada marcação
  const feitosHoje = materiais.filter((m) => estudados[m.id] === hoje).length;
  const porDia = Math.ceil((faltam.length + feitosHoje) / dias);
  return { dias, porDia, feitosHoje, hoje: faltam.slice(0, Math.max(0, porDia - feitosHoje)) };
}
