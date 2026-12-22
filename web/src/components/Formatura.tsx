// Aba Formatura: progresso no curso, plano por semestre e grade de horários.
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  GRADE_VAZIA, lerGrade, proximoSemestre, resumir, semestreAtual, somaHoras,
  type Disciplina, type Grade, type SituacaoGrade,
} from "../../../shared/grade";
import { local } from "../api";
import { num } from "../formato";
import EditarDisciplina from "./EditarDisciplina";
import Horario from "./Horario";

const CHAVE = "boletim.grade";
const SITUACOES: Record<SituacaoGrade, string> = { concluida: "Concluída", cursando: "Cursando", falta: "Falta" };
const ETIQUETA: Record<SituacaoGrade, string> = { concluida: "aprovado", cursando: "pendente", falta: "neutra" };

type Visao = "plano" | "periodo" | "horario";
const VISOES: Record<Visao, string> = { plano: "Por semestre", periodo: "Por período da grade", horario: "Horário da semana" };

const nova = (): Disciplina => ({
  id: "d" + Date.now().toString(36), nome: "", horas: 80, periodo: null, situacao: "falta",
  semestre: "", nota: null, conta: true, obs: "", horarios: {},
});

export default function Formatura() {
  const [grade, setGrade] = useState<Grade>(() => lerGrade(local.ler<unknown>(CHAVE, null)) ?? GRADE_VAZIA);
  const [visao, setVisao] = useState<Visao>("plano");
  const [soFaltam, setSoFaltam] = useState(true);
  const [editando, setEditando] = useState<Disciplina | null>(null);
  const [importar, setImportar] = useState<Grade | null>(null);
  const [msg, setMsg] = useState("");
  const arquivo = useRef<HTMLInputElement>(null);

  useEffect(() => local.gravar(CHAVE, grade), [grade]);

  const r = resumir(grade);
  const vazia = grade.disciplinas.length === 0;

  function salvar(d: Disciplina) {
    setGrade((g) => ({
      ...g,
      disciplinas: g.disciplinas.some((x) => x.id === d.id)
        ? g.disciplinas.map((x) => (x.id === d.id ? d : x))
        : [...g.disciplinas, d],
    }));
  }
  const mudar = (id: string, m: Partial<Disciplina>) =>
    setGrade((g) => ({ ...g, disciplinas: g.disciplinas.map((d) => (d.id === id ? { ...d, ...m } : d)) }));

  function baixar() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(grade, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "minha-grade.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function escolher(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setMsg("");
    let g: Grade | null = null;
    try {
      g = lerGrade(JSON.parse(await f.text()));
    } catch {
      /* não é JSON: cai no aviso abaixo */
    }
    if (!g || !g.disciplinas.length) return setMsg("Esse arquivo não tem uma grade. Use um arquivo .json baixado desta aba.");
    if (vazia) setGrade(g);
    else setImportar(g); // já existe grade: pede confirmação antes de trocar
  }

  // Semestres oferecidos nos seletores: os que já estão no plano e os próximos 10
  const semestres = new Set(grade.disciplinas.map((d) => d.semestre).filter(Boolean));
  for (let s = semestreAtual(), i = 0; i < 10; i++, s = proximoSemestre(s)) semestres.add(s);
  const opcoes = [...semestres].sort();

  const lista = soFaltam ? grade.disciplinas.filter((d) => d.situacao !== "concluida") : grade.disciplinas;
  const grupos = new Map<string, Disciplina[]>();
  for (const d of lista) {
    const k = visao === "plano" ? d.semestre || "Sem semestre definido" : d.periodo ? `${d.periodo}º período` : "Sem período definido";
    grupos.set(k, [...(grupos.get(k) ?? []), d]);
  }
  const ordenados = [...grupos].sort(([a], [b]) => a.localeCompare(b, "pt-BR", { numeric: true }));

  return (
    <>
      <input ref={arquivo} type="file" accept=".json,application/json" hidden onChange={escolher} />
      {msg && <p className="aviso perigo" role="alert">{msg}</p>}
      {importar && (
        <div className="aviso sucesso linha">
          <span>Trocar a grade atual ({grade.disciplinas.length} matérias) pela do arquivo ({importar.disciplinas.length} matérias)?</span>
          <button className="primario" onClick={() => { setGrade(importar); setImportar(null); }}>Trocar</button>
          <button onClick={() => setImportar(null)}>Cancelar</button>
        </div>
      )}

      {vazia ? (
        <section className="cartao painel">
          <h2>Quanto falta para formar?</h2>
          <p>Importe um arquivo de grade ou cadastre as matérias do seu curso. Tudo fica salvo só neste navegador.</p>
          <div className="linha">
            <button className="primario" onClick={() => arquivo.current?.click()}>Importar grade</button>
            <button onClick={() => setEditando(nova())}>Adicionar matéria</button>
          </div>
        </section>
      ) : (
        <>
          <section className="cartao progresso">
            <h2>{grade.curso || "Meu curso"}</h2>
            <div className="barra" role="img" aria-label={`${num(r.pct, 0)}% do curso concluído`}>
              <i className="lancado" style={{ width: `${r.pct}%` }} />
            </div>
            <small><b>{num(r.pct, 0)}%</b> concluído · {num(r.horasFeitas)} de {num(r.total)} h</small>
          </section>
          <section className="resumo">
            <div><b>{r.restantes}</b><span>matérias para formar · {num(r.horasRestantes)} h</span></div>
            <div><b>{r.feitas}</b><span>matérias concluídas</span></div>
            <div><b>{num(r.complementaresFaltam)} h</b><span>de atividades complementares faltando</span></div>
            <div>
              <b>{r.previsao ?? "—"}</b>
              <span>{r.previsao ? "último semestre do plano" : "sem semestres definidos"}{r.semPlano > 0 && ` · ${r.semPlano} sem semestre`}</span>
            </div>
          </section>

          <div className="barra-acoes">
            <div className="chips" role="group" aria-label="Como ver as matérias">
              {(Object.keys(VISOES) as Visao[]).map((v) => (
                <button key={v} className={visao === v ? "primario" : ""} aria-pressed={visao === v} onClick={() => setVisao(v)}>{VISOES[v]}</button>
              ))}
            </div>
            <button onClick={() => setEditando(nova())}>Adicionar matéria</button>
          </div>

          {visao === "horario" ? (
            <Horario disciplinas={grade.disciplinas} semestres={opcoes} onMudar={mudar} onEditar={setEditando} />
          ) : (
            <>
              <label className="chip so-faltam">
                <input type="checkbox" checked={soFaltam} onChange={(e) => setSoFaltam(e.target.checked)} />
                Mostrar só o que falta
              </label>
              {!ordenados.length && <p className="vazio">Nenhuma matéria pendente. Desmarque o filtro para ver as concluídas.</p>}
              <div className="grade">
                {ordenados.map(([nome, ds]) => (
                  <section key={nome} className="cartao">
                    <header className="grupo-topo"><h2>{nome}</h2><small>{ds.length} {ds.length === 1 ? "matéria" : "matérias"} · {num(somaHoras(ds))} h</small></header>
                    <ul className="disciplinas">
                      {ds.map((d) => (
                        <li key={d.id}>
                          <button className="disc-nome" onClick={() => setEditando(d)} title="Editar matéria">{d.nome}</button>
                          <small>
                            {num(d.horas)} h{visao === "plano" && d.periodo && ` · ${d.periodo}º período`}
                            {d.nota !== null && ` · nota ${num(d.nota)}`}{!d.conta && " · não conta para formar"}
                          </small>
                          {d.obs && <small className="disc-obs">{d.obs}</small>}
                          {d.situacao === "falta" ? (
                            <select aria-label={`Semestre de ${d.nome}`} value={d.semestre} onChange={(e) => mudar(d.id, { semestre: e.target.value })}>
                              <option value="">Definir semestre</option>
                              {opcoes.map((s) => <option key={s}>{s}</option>)}
                            </select>
                          ) : (
                            <span className={`etiqueta ${ETIQUETA[d.situacao]}`}>{SITUACOES[d.situacao]}{visao === "periodo" && d.semestre && ` · ${d.semestre}`}</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            </>
          )}
        </>
      )}

      {!vazia && (
        <details className="cartao curso">
          <summary>Dados do curso e backup</summary>
          <div className="linha">
            <label>Curso<input value={grade.curso} onChange={(e) => setGrade({ ...grade, curso: e.target.value })} /></label>
            {([["horasCurso", "Carga total (h)"], ["complementaresExigidas", "Complementares exigidas (h)"], ["complementaresFeitas", "Complementares feitas (h)"]] as const).map(([k, rotulo]) => (
              <label key={k}>{rotulo}
                <input type="number" min={0} value={grade[k]} onChange={(e) => setGrade({ ...grade, [k]: Math.max(0, Number(e.target.value)) })} />
              </label>
            ))}
          </div>
          <p><small>A grade fica salva só neste navegador. Baixe uma cópia para não perder ou para abrir em outro aparelho.</small></p>
          <div className="linha">
            <button onClick={baixar}>Baixar cópia</button>
            <button onClick={() => arquivo.current?.click()}>Importar grade</button>
          </div>
        </details>
      )}

      {editando && (
        <EditarDisciplina
          key={editando.id}
          inicial={editando}
          existe={grade.disciplinas.some((d) => d.id === editando.id)}
          semestres={opcoes}
          onSalvar={(d) => { salvar(d); setEditando(null); }}
          onExcluir={() => { setGrade((g) => ({ ...g, disciplinas: g.disciplinas.filter((d) => d.id !== editando.id) })); setEditando(null); }}
          onFechar={() => setEditando(null)}
        />
      )}
    </>
  );
}
