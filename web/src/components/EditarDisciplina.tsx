// Janela para criar ou editar uma matéria da grade, com o horário de um semestre.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { DIAS, aulaValida, type Aula, type Disciplina, type SituacaoGrade } from "../../../shared/grade";

interface Props {
  inicial: Disciplina;
  existe: boolean;
  semestres: string[];
  onSalvar: (d: Disciplina) => void;
  onExcluir: () => void;
  onFechar: () => void;
}

export default function EditarDisciplina({ inicial, existe, semestres, onSalvar, onExcluir, onFechar }: Props) {
  const [d, setD] = useState(inicial);
  const [erro, setErro] = useState("");
  const [confirma, setConfirma] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  const mudar = (m: Partial<Disciplina>) => setD((x) => ({ ...x, ...m }));
  const aulas = d.horarios[d.semestre] ?? [];
  const setAulas = (a: Aula[]) => mudar({ horarios: { ...d.horarios, [d.semestre]: a } });

  function enviar(e: FormEvent) {
    e.preventDefault();
    if (!d.nome.trim()) return setErro("Dê um nome para a matéria.");
    if (aulas.some((a) => !aulaValida(a))) return setErro("Confira os horários: o fim precisa ser depois do início.");
    onSalvar({ ...d, nome: d.nome.trim() });
  }

  return (
    <dialog ref={ref} className="janela" onClose={onFechar} aria-labelledby="titulo-disciplina">
      <form onSubmit={enviar}>
        <h2 id="titulo-disciplina">{existe ? "Editar matéria" : "Nova matéria"}</h2>
        <label>Nome<input value={d.nome} onChange={(e) => mudar({ nome: e.target.value })} required /></label>
        <div className="linha">
          <label>Carga (h)<input type="number" min={0} value={d.horas} onChange={(e) => mudar({ horas: Math.max(0, Number(e.target.value)) })} /></label>
          <label>Período na grade<input type="number" min={1} value={d.periodo ?? ""} onChange={(e) => mudar({ periodo: Number(e.target.value) || null })} /></label>
        </div>
        <div className="linha">
          <label>Situação
            <select value={d.situacao} onChange={(e) => mudar({ situacao: e.target.value as SituacaoGrade })}>
              <option value="falta">Falta</option>
              <option value="cursando">Cursando</option>
              <option value="concluida">Concluída</option>
            </select>
          </label>
          <label>Semestre
            <select value={d.semestre} onChange={(e) => mudar({ semestre: e.target.value })}>
              <option value="">Sem semestre</option>
              {semestres.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
          {d.situacao === "concluida" && (
            <label>Nota<input type="number" min={0} step="any" value={d.nota ?? ""} onChange={(e) => mudar({ nota: e.target.value === "" ? null : Number(e.target.value) })} /></label>
          )}
        </div>
        <label className="chip"><input type="checkbox" checked={d.conta} onChange={(e) => mudar({ conta: e.target.checked })} />Conta para formar</label>
        <label className="campo-obs">Observação<input value={d.obs} onChange={(e) => mudar({ obs: e.target.value })} /></label>

        {d.semestre && (
          <fieldset>
            <legend>Aulas em {d.semestre}</legend>
            {aulas.map((a, i) => {
              const trocar = (m: Partial<Aula>) => setAulas(aulas.map((x, j) => (j === i ? { ...x, ...m } : x)));
              return (
                <div key={i} className="aula">
                  <select aria-label="Dia" value={a.dia} onChange={(e) => trocar({ dia: Number(e.target.value) })}>
                    {DIAS.map((n, dia) => dia > 0 && <option key={dia} value={dia}>{n}</option>)}
                  </select>
                  <input type="time" aria-label="Início" value={a.inicio} onChange={(e) => trocar({ inicio: e.target.value })} />
                  <input type="time" aria-label="Fim" value={a.fim} onChange={(e) => trocar({ fim: e.target.value })} />
                  <button type="button" aria-label="Remover aula" onClick={() => setAulas(aulas.filter((_, j) => j !== i))}>×</button>
                </div>
              );
            })}
            <button type="button" onClick={() => setAulas([...aulas, { dia: 1, inicio: "19:00", fim: "20:40" }])}>Adicionar aula</button>
          </fieldset>
        )}

        {erro && <p className="aviso perigo" role="alert">{erro}</p>}
        <div className="linha janela-acoes">
          <button className="primario">Salvar</button>
          <button type="button" onClick={onFechar}>Cancelar</button>
          {existe && (confirma
            ? <button type="button" className="perigo" onClick={onExcluir}>Confirmar exclusão</button>
            : <button type="button" className="perigo" onClick={() => setConfirma(true)}>Excluir</button>)}
        </div>
      </form>
    </dialog>
  );
}
