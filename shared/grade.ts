// Grade curricular: o que já foi feito, o que falta e em que semestre cursar.
// Só cálculo, sem tela nem armazenamento.

export type SituacaoGrade = "concluida" | "cursando" | "falta";

/** Uma aula na semana. dia: 1 = segunda … 6 = sábado; horas em "HH:mm" */
export interface Aula {
  dia: number;
  inicio: string;
  fim: string;
}

export interface Disciplina {
  id: string;
  nome: string;
  horas: number;
  /** Período sugerido pela grade do curso */
  periodo: number | null;
  situacao: SituacaoGrade;
  /** Semestre em que foi ou será cursada, ex.: "2027/1". Vazio = ainda sem plano */
  semestre: string;
  nota: number | null;
  /** false = feita, mas não abate horas do curso (extracurricular) */
  conta: boolean;
  obs: string;
  /** Horário ofertado em cada semestre: { "2027/1": [aulas] } */
  horarios: Record<string, Aula[]>;
}

export interface Grade {
  curso: string;
  /** Carga horária total para formar, já com as complementares */
  horasCurso: number;
  complementaresExigidas: number;
  complementaresFeitas: number;
  disciplinas: Disciplina[];
}

export const GRADE_VAZIA: Grade = {
  curso: "",
  horasCurso: 0,
  complementaresExigidas: 0,
  complementaresFeitas: 0,
  disciplinas: [],
};

export const DIAS = ["", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

const SEMESTRE = /^\d{4}\/[12]$/;
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

export const semestreValido = (s: string) => SEMESTRE.test(s);

export function semestreAtual(d = new Date()): string {
  return `${d.getFullYear()}/${d.getMonth() < 6 ? 1 : 2}`;
}

export function proximoSemestre(s: string): string {
  const [ano, n] = s.split("/").map(Number);
  return n === 1 ? `${ano}/2` : `${ano + 1}/1`;
}

export const aulaValida = (a: Aula) =>
  Number.isInteger(a.dia) && a.dia >= 1 && a.dia <= 6 && HORA.test(a.inicio) && HORA.test(a.fim) && a.inicio < a.fim;

const batem = (a: Aula, b: Aula) => a.dia === b.dia && a.inicio < b.fim && b.inicio < a.fim;

export const aulasEm = (d: Disciplina, semestre: string): Aula[] => d.horarios[semestre] ?? [];

/** Quais disciplinas da lista têm aula no mesmo horário que esta, neste semestre */
export function choques(d: Disciplina, outras: Disciplina[], semestre: string): Disciplina[] {
  const minhas = aulasEm(d, semestre);
  return outras.filter((o) => o.id !== d.id && aulasEm(o, semestre).some((x) => minhas.some((y) => batem(x, y))));
}

export const somaHoras = (ds: Disciplina[]) => ds.reduce((t, d) => t + d.horas, 0);

export function resumir(g: Grade) {
  const contam = g.disciplinas.filter((d) => d.conta);
  const feitas = contam.filter((d) => d.situacao === "concluida");
  const restantes = contam.filter((d) => d.situacao !== "concluida");
  const complementares = Math.min(g.complementaresFeitas, g.complementaresExigidas);
  const horasFeitas = somaHoras(feitas) + complementares;
  // Sem total informado, usa a soma do que está cadastrado
  const total = g.horasCurso || somaHoras(contam) + g.complementaresExigidas;
  const semPlano = restantes.filter((d) => !d.semestre).length;
  const ultimo = restantes.map((d) => d.semestre).filter(Boolean).sort().at(-1) ?? null;
  return {
    total,
    horasFeitas,
    pct: total ? Math.min(100, (horasFeitas / total) * 100) : 0,
    feitas: feitas.length,
    restantes: restantes.length,
    horasRestantes: somaHoras(restantes),
    complementaresFaltam: g.complementaresExigidas - complementares,
    semPlano,
    /** Último semestre do plano; null se não há nada planejado */
    previsao: ultimo,
  };
}

/** Lê uma grade de fora (arquivo ou navegador). Devolve null se não parecer uma grade */
export function lerGrade(x: unknown): Grade | null {
  if (typeof x !== "object" || x === null || !Array.isArray((x as Grade).disciplinas)) return null;
  const o = x as Partial<Grade>;
  const numero = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
  const texto = (v: unknown) => (typeof v === "string" ? v.slice(0, 500) : "");
  const usados = new Set<string>();
  const disciplinas: Disciplina[] = [];

  for (const bruto of o.disciplinas as unknown[]) {
    if (typeof bruto !== "object" || bruto === null) continue;
    const d = bruto as Partial<Disciplina>;
    const nome = texto(d.nome).trim();
    if (!nome) continue;
    let id = texto(d.id) || `d${disciplinas.length + 1}`;
    while (usados.has(id)) id += "_";
    usados.add(id);
    const horarios: Record<string, Aula[]> = {};
    if (typeof d.horarios === "object" && d.horarios !== null)
      for (const [s, aulas] of Object.entries(d.horarios))
        if (semestreValido(s) && Array.isArray(aulas))
          horarios[s] = aulas
            .filter((a) => a && aulaValida(a))
            .map(({ dia, inicio, fim }) => ({ dia, inicio, fim }));
    disciplinas.push({
      id,
      nome,
      horas: numero(d.horas),
      periodo: numero(d.periodo) || null,
      situacao: d.situacao === "concluida" || d.situacao === "cursando" ? d.situacao : "falta",
      semestre: semestreValido(texto(d.semestre)) ? texto(d.semestre) : "",
      nota: typeof d.nota === "number" && Number.isFinite(d.nota) ? d.nota : null,
      conta: d.conta !== false,
      obs: texto(d.obs),
      horarios,
    });
  }
  return {
    curso: texto(o.curso),
    horasCurso: numero(o.horasCurso),
    complementaresExigidas: numero(o.complementaresExigidas),
    complementaresFeitas: numero(o.complementaresFeitas),
    disciplinas,
  };
}
