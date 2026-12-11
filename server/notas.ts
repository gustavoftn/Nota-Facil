// Converte os dados crus do Canvas para o formato do app.
import { classificar, criaTesteReavaliacao } from "../shared/calculo.js";
import type { Ajustes, Evento, Materia, NotaAtividade, StatusEvento } from "../shared/types.js";
import type { CanvasAtividade, CanvasCurso } from "./canvas.js";

export function nomeCurto(curso: CanvasCurso): string {
  return (curso.name ?? "").split(" - ")[0].trim() || `Curso ${curso.id}`;
}

function nota(a: CanvasAtividade): number | null {
  if (a.submission?.excused) return null;
  return a.submission?.score ?? null;
}

function paraNota(a: CanvasAtividade): NotaAtividade {
  return {
    id: a.id,
    nome: a.name.trim(),
    valor: a.points_possible ?? 0,
    nota: nota(a),
    prazo: a.due_at,
    tipo: classificar(a.name),
    url: a.html_url,
  };
}

export function montarMateria(curso: CanvasCurso, atividades: CanvasAtividade[], aj: Ajustes): Materia {
  const ehReav = criaTesteReavaliacao(aj.palavrasReavaliacao);
  const contam = atividades.filter((a) => (a.points_possible ?? 0) > 0 && !a.omit_from_final_grade && a.published !== false);
  const matricula = curso.enrollments?.find((e) => e.type === "student");

  return {
    id: curso.id,
    nome: nomeCurto(curso),
    termo: curso.term?.name ?? "",
    comPesos: Boolean(curso.apply_assignment_group_weights),
    notaCanvasPct: matricula?.computed_final_score ?? null,
    notas: contam.filter((a) => !ehReav(a.name)).map(paraNota),
    reavaliacoes: contam.filter((a) => ehReav(a.name)).map(paraNota),
  };
}

function status(a: CanvasAtividade, agora: Date): StatusEvento {
  const s = a.submission;
  if (s?.score != null || s?.excused) return "avaliado";
  if (s && s.workflow_state !== "unsubmitted") return "entregue";
  return a.due_at && new Date(a.due_at) < agora ? "passou" : "pendente";
}

export function eventosDoCurso(curso: CanvasCurso, atividades: CanvasAtividade[], agora = new Date()): Evento[] {
  return atividades
    .filter((a) => a.due_at && a.published !== false)
    .map((a) => ({
      id: `c${a.id}`,
      materiaId: curso.id,
      materia: nomeCurto(curso),
      nome: a.name.trim(),
      data: a.due_at!,
      pontos: a.points_possible ?? 0,
      tipo: classificar(a.name),
      status: status(a, agora),
      url: a.html_url,
    }));
}
