// Calendário mensal com provas, trabalhos e eventos pessoais; exporta .ics.
import { useMemo, useState, type FormEvent } from "react";
import type { Evento } from "../../../shared/types";
import { num, ROTULO_TIPO } from "../formato";
import type { EstadoBoletim } from "../useBoletim";
import ListaPendencias from "./ListaPendencias";

const SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const chaveDia = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
type Filtro = "todos" | Evento["tipo"];

export default function Calendario({ b }: { b: EstadoBoletim }) {
  const hoje = new Date(b.agora);
  const [mes, setMes] = useState(() => new Date(hoje.getFullYear(), hoje.getMonth(), 1));
  const [selecionado, setSelecionado] = useState<string>(chaveDia(hoje));
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [materia, setMateria] = useState("todas");

  const materias = useMemo(() => [...new Set(b.eventos.map((e) => e.materia))].sort(), [b.eventos]);
  const visiveis = b.eventos.filter((e) => (filtro === "todos" || e.tipo === filtro) && (materia === "todas" || e.materia === materia));

  const porDia = useMemo(() => {
    const mapa = new Map<string, Evento[]>();
    for (const e of visiveis) {
      const k = chaveDia(new Date(e.data));
      mapa.set(k, [...(mapa.get(k) ?? []), e]);
    }
    return mapa;
  }, [visiveis]);

  // 6 semanas a partir do domingo antes do dia 1
  const inicio = new Date(mes);
  inicio.setDate(1 - mes.getDay());
  const celulas = Array.from({ length: 42 }, (_, i) => new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + i));
  const doDia = porDia.get(selecionado) ?? [];
  const diaSel = celulas.find((c) => chaveDia(c) === selecionado) ?? hoje;

  const mudarMes = (delta: number) => setMes(new Date(mes.getFullYear(), mes.getMonth() + delta, 1));

  return (
    <>
      <div className="cal-topo">
        <div className="linha">
          <button onClick={() => mudarMes(-1)} aria-label="Mês anterior">‹</button>
          <h2>{(() => { const t = mes.toLocaleDateString("pt-BR", { month: "long", year: "numeric" }); return t[0].toUpperCase() + t.slice(1); })()}</h2>
          <button onClick={() => mudarMes(1)} aria-label="Próximo mês">›</button>
          <button onClick={() => { setMes(new Date(hoje.getFullYear(), hoje.getMonth(), 1)); setSelecionado(chaveDia(hoje)); }}>Hoje</button>
        </div>
        <div className="linha">
          <select value={filtro} onChange={(e) => setFiltro(e.target.value as Filtro)} aria-label="Tipo">
            <option value="todos">Todos os tipos</option>
            <option value="prova">Provas</option>
            <option value="trabalho">Trabalhos</option>
            <option value="outro">Outras atividades</option>
            <option value="pessoal">Pessoais</option>
          </select>
          <select value={materia} onChange={(e) => setMateria(e.target.value)} aria-label="Matéria">
            <option value="todas">Todas as matérias</option>
            {materias.map((m) => <option key={m}>{m}</option>)}
          </select>
          <button onClick={() => baixarIcs(visiveis)}>Exportar .ics</button>
        </div>
      </div>

      <div className="cal" role="grid">
        {SEMANA.map((s) => <div key={s} className="cal-cab">{s}</div>)}
        {celulas.map((c) => {
          const k = chaveDia(c);
          const evs = porDia.get(k) ?? [];
          const fora = c.getMonth() !== mes.getMonth();
          return (
            <button
              key={k}
              className={`cal-dia${fora ? " fora" : ""}${k === chaveDia(hoje) ? " hoje" : ""}${k === selecionado ? " sel" : ""}`}
              onClick={() => setSelecionado(k)}
              aria-label={`${c.toLocaleDateString("pt-BR")}: ${evs.length} eventos`}
            >
              <span className="cal-num">{c.getDate()}</span>
              <span className="cal-evs">
                {evs.slice(0, 3).map((e) => (
                  <span key={e.id} className={`cal-ev t-${e.tipo} st-${b.feitos[e.id] ? "avaliado" : e.status}`}>{e.nome}</span>
                ))}
                {evs.length > 3 && <span className="cal-mais">+{evs.length - 3}</span>}
              </span>
              {evs.length > 0 && <span className="cal-pontos">{evs.slice(0, 4).map((e) => <i key={e.id} className={`ponto t-${e.tipo}`} />)}</span>}
            </button>
          );
        })}
      </div>

      <p className="legenda">
        {(["prova", "trabalho", "outro", "pessoal"] as const).map((t) => (
          <span key={t}><i className={`ponto t-${t}`} />{ROTULO_TIPO[t]}</span>
        ))}
        <span><s>riscado</s> = entregue, avaliado ou feito</span>
      </p>

      <div className="duas-colunas">
        <section className="cartao">
          <h2>{diaSel.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}</h2>
          {doDia.length === 0 ? <p className="vazio">Nada neste dia.</p> : (
            <ul className="dia-lista">
              {doDia.map((e) => (
                <li key={e.id}>
                  <i className={`ponto t-${e.tipo}`} />
                  <div>
                    {e.url ? <a href={e.url} target="_blank" rel="noreferrer">{e.nome}</a> : <b>{e.nome}</b>}
                    <small>
                      {new Date(e.data).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} · {e.materia}
                      {e.pontos > 0 && ` · ${num(e.pontos)} pts`} · {STATUS[e.status]}
                    </small>
                  </div>
                  {e.tipo === "pessoal" && <button className="perigo" onClick={() => b.removerPessoal(e.id)}>Remover</button>}
                </li>
              ))}
            </ul>
          )}
          <NovoEvento materias={materias} dia={diaSel} onAdicionar={b.adicionarPessoal} />
        </section>

        <section className="cartao">
          <h2>Próximas entregas</h2>
          <ListaPendencias eventos={b.aFazer.slice(0, 8)} feitos={b.feitos} agora={b.agora} onAlternar={b.alternarFeito} />
        </section>
      </div>
    </>
  );
}

const STATUS: Record<Evento["status"], string> = { pendente: "pendente", entregue: "entregue", avaliado: "avaliado", passou: "prazo passou" };

function NovoEvento({ materias, dia, onAdicionar }: { materias: string[]; dia: Date; onAdicionar: EstadoBoletim["adicionarPessoal"] }) {
  const [nome, setNome] = useState("");
  const [hora, setHora] = useState("19:00");
  const [materia, setMateria] = useState("");

  function enviar(e: FormEvent) {
    e.preventDefault();
    if (!nome.trim()) return;
    const p = (n: number) => String(n).padStart(2, "0");
    onAdicionar({ nome: nome.trim(), materia, data: `${dia.getFullYear()}-${p(dia.getMonth() + 1)}-${p(dia.getDate())}T${hora}` });
    setNome("");
  }

  return (
    <form className="novo-evento" onSubmit={enviar}>
      <small>Adicionar lembrete pessoal neste dia (estudar, grupo, prova presencial…)</small>
      <div className="linha">
        <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="O quê?" aria-label="Nome do lembrete" />
        <input type="time" value={hora} onChange={(e) => setHora(e.target.value)} aria-label="Hora" style={{ maxWidth: 130 }} />
        <select value={materia} onChange={(e) => setMateria(e.target.value)} aria-label="Matéria">
          <option value="">Sem matéria</option>
          {materias.filter((m) => m !== "Pessoal").map((m) => <option key={m}>{m}</option>)}
        </select>
        <button className="primario">Adicionar</button>
      </div>
    </form>
  );
}

/** Gera um arquivo .ics (Google Agenda, Outlook, Apple Calendário) */
function baixarIcs(eventos: Evento[]) {
  const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/[,;]/g, (c) => "\\" + c).replace(/\n/g, "\\n");
  const agora = fmt(new Date());
  const linhas = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Boletim Canvas//PT-BR", "CALSCALE:GREGORIAN",
    ...eventos.flatMap((e) => {
      const fim = new Date(e.data);
      const ini = new Date(fim.getTime() - 60 * 60 * 1000);
      return [
        "BEGIN:VEVENT",
        `UID:${e.id}@boletim-canvas`,
        `DTSTAMP:${agora}`,
        `DTSTART:${fmt(ini)}`,
        `DTEND:${fmt(fim)}`,
        `SUMMARY:${esc(`${ROTULO_TIPO[e.tipo]}: ${e.nome} (${e.materia})`)}`,
        ...(e.url ? [`URL:${e.url}`] : []),
        "BEGIN:VALARM", "TRIGGER:-P1D", "ACTION:DISPLAY", `DESCRIPTION:${esc(e.nome)}`, "END:VALARM",
        "END:VEVENT",
      ];
    }),
    "END:VCALENDAR",
  ];
  const url = URL.createObjectURL(new Blob([linhas.join("\r\n")], { type: "text/calendar" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "boletim-prazos.ics";
  a.click();
  URL.revokeObjectURL(url);
}
