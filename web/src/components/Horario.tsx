// Horário da semana de um semestre, com aviso de choque e o que ainda cabe.
import { useState } from "react";
import { DIAS, aulasEm, choques, semestreAtual, somaHoras, type Disciplina } from "../../../shared/grade";
import { num } from "../formato";

interface Props {
  disciplinas: Disciplina[];
  semestres: string[];
  onMudar: (id: string, m: Partial<Disciplina>) => void;
  onEditar: (d: Disciplina) => void;
}

const nomes = (ds: Disciplina[]) => ds.map((d) => d.nome).join(", ");

export default function Horario({ disciplinas, semestres, onMudar, onEditar }: Props) {
  // Abre no primeiro semestre, de hoje em diante, que tenha matéria a cursar
  const [semestre, setSemestre] = useState(
    () => semestres.find((s) => s >= semestreAtual() && disciplinas.some((d) => d.semestre === s && d.situacao !== "concluida")) ?? semestreAtual(),
  );

  const doSemestre = disciplinas.filter((d) => d.semestre === semestre);
  const comAula = doSemestre.filter((d) => aulasEm(d, semestre).length);
  const semAula = doSemestre.filter((d) => !aulasEm(d, semestre).length);
  const emChoque = comAula.filter((d) => choques(d, comAula, semestre).length);
  const outras = disciplinas
    .filter((d) => d.situacao === "falta" && d.semestre !== semestre && aulasEm(d, semestre).length)
    .map((d) => ({ d, bate: choques(d, comAula, semestre) }))
    .sort((a, b) => a.bate.length - b.bate.length);

  const inicios = [...new Set(comAula.flatMap((d) => aulasEm(d, semestre).map((a) => a.inicio)))].sort();
  const dias = comAula.some((d) => aulasEm(d, semestre).some((a) => a.dia === 6)) ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5];

  return (
    <>
      <div className="linha horario-topo">
        <label>Semestre
          <select value={semestre} onChange={(e) => setSemestre(e.target.value)}>
            {semestres.map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <p><b>{num(somaHoras(doSemestre))} h</b> em {doSemestre.length} {doSemestre.length === 1 ? "matéria" : "matérias"}</p>
      </div>

      {emChoque.length > 0 && <p className="aviso perigo"><b>Choque de horário:</b> {nomes(emChoque)}</p>}

      {comAula.length ? (
        <div className="horario-rolagem" tabIndex={0} role="region" aria-label={`Horário de ${semestre}`}>
          <table className="horario">
            <thead><tr><th scope="col">Hora</th>{dias.map((d) => <th key={d} scope="col">{DIAS[d]}</th>)}</tr></thead>
            <tbody>
              {inicios.map((h) => (
                <tr key={h}>
                  <th scope="row">{h}</th>
                  {dias.map((dia) => (
                    <td key={dia}>
                      {comAula.flatMap((d) => aulasEm(d, semestre).filter((a) => a.dia === dia && a.inicio === h).map((a, i) => (
                        <button key={d.id + i} className={`aula-bloco ${emChoque.includes(d) ? "choque" : ""}`} onClick={() => onEditar(d)}>
                          {d.nome}<small>até {a.fim}</small>
                        </button>
                      )))}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="vazio">Nenhum horário cadastrado para {semestre}. Abra uma matéria desse semestre e adicione as aulas.</p>
      )}
      {semAula.length > 0 && <p><small><b>Sem horário cadastrado:</b> {nomes(semAula)}</small></p>}

      {outras.length > 0 && (
        <section className="cartao">
          <h2>Outras matérias com aula em {semestre}</h2>
          <ul className="disciplinas">
            {outras.map(({ d, bate }) => (
              <li key={d.id}>
                <b>{d.nome}</b>
                <small>{aulasEm(d, semestre).map((a) => `${DIAS[a.dia].slice(0, 3)} ${a.inicio}`).join(" · ")} · {num(d.horas)} h</small>
                <small className={`disc-obs ${bate.length ? "bate" : "cabe"}`}>{bate.length ? `Bate com ${nomes(bate)}` : "Cabe no seu horário"}</small>
                <button onClick={() => onMudar(d.id, { semestre })}>Colocar em {semestre}</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
