// Cartões por matéria com simulador de notas.
import { calcular, type Simulacao } from "../../../shared/calculo";
import type { Materia, NotaAtividade } from "../../../shared/types";
import { num, ROTULO_SITUACAO } from "../formato";
import type { EstadoBoletim } from "../useBoletim";

export default function Materias({ b, onEstudar }: { b: EstadoBoletim; onEstudar: (materiaId: number) => void }) {
  const d = b.dados!;
  if (!d.materias.length) return <p className="vazio">Nenhuma matéria com notas nos períodos escolhidos. Confira a aba Ajustes.</p>;
  return (
    <div className="grade">
      {d.materias.map((m) => (
        <CartaoMateria
          key={m.id}
          m={m}
          escala={d.ajustes.escala}
          minPct={d.ajustes.notaMinimaPct}
          sim={b.simulacoes[m.id] ?? {}}
          onSimular={(id, v) => b.simular(m.id, id, v)}
          onLimpar={() => b.limparSimulacao(m.id)}
          onEstudar={() => onEstudar(m.id)}
        />
      ))}
    </div>
  );
}

interface Props {
  m: Materia;
  escala: number;
  minPct: number;
  sim: Simulacao;
  onSimular: (atividadeId: number, valor: number | undefined) => void;
  onLimpar: () => void;
  onEstudar: () => void;
}

function CartaoMateria({ m, escala, minPct, sim, onSimular, onLimpar, onEstudar }: Props) {
  const r = calcular(m, minPct, sim);
  const fator = escala / 100;
  /** converte pontos da matéria para a escala escolhida */
  const pts = (p: number) => num((p / r.totalPts) * 100 * fator);
  const pct = (p: number) => num(p * fator);

  const pendentes = m.notas.filter((a) => a.nota === null);
  const reavs = m.reavaliacoes.filter((a) => a.nota === null);
  const simulando = Object.values(sim).some((v) => v !== undefined);
  const situacaoSim = r.simuladoPct >= minPct;

  // Preenche todas as pendentes com o mesmo aproveitamento
  function preencher(aprov: number) {
    for (const a of pendentes) onSimular(a.id, Math.round(a.valor * aprov * 100) / 100);
  }

  return (
    <article className="cartao materia">
      <header>
        <h3>{m.nome}</h3>
        <span className={`etiqueta ${r.situacao}`}>{ROTULO_SITUACAO[r.situacao]}</span>
      </header>

      <p className="materia-nota"><b>{pct(r.lancadoPct)}</b> de {escala}</p>
      <div className={`barra s-${r.situacao}`} role="img" aria-label={`${pct(r.lancadoPct)} de ${escala}`}>
        {r.maximoPct !== null && <i className="max" style={{ width: `${r.maximoPct}%` }} />}
        {simulando && <i className="simulado" style={{ width: `${r.simuladoPct}%` }} />}
        <i className="lancado" style={{ width: `${Math.min(100, r.lancadoPct)}%` }} />
        <em style={{ left: `${minPct}%` }} />
      </div>
      <small>
        {simulando && <>Simulado <b>{pct(r.simuladoPct)}</b> · </>}
        {r.maximoPct !== null ? `Máximo possível ${pct(r.maximoPct)}` : "Curso com pesos (nota do Canvas)"}
        {r.aproveitamentoPct !== null && ` · aproveitamento ${num(r.aproveitamentoPct, 0)}%`}
      </small>

      {/* Quanto precisa */}
      {!m.comPesos && r.situacao !== "aprovado" && (
        <p className="precisa">
          {r.precisaPct === null
            ? reavs.length
              ? r.situacao === "risco"
                ? <>Faltam <b>{pts(r.faltamPts)}</b>. Mesmo com nota máxima na reavaliação, chega a {pct(r.maximoPct ?? 0)} — vale conversar com o professor.</>
                : <>Não há mais atividades regulares. Faltam <b>{pts(r.faltamPts)}</b>; só a reavaliação pode ajudar.</>
              : <>Faltam <b>{pts(r.faltamPts)}</b> e não há mais atividades com nota no Canvas.</>
            : r.precisaPct > 100
              ? <>Faltam <b>{pts(r.faltamPts)}</b>, mas só restam {pts(r.restantePts)} em atividades{reavs.length ? " — a reavaliação é a chance" : ""}.</>
              : <>Você precisa de <b>{pts(r.faltamPts)}</b> dos {pts(r.restantePts)} que restam: <b>{num(r.precisaPct, 0)}% de aproveitamento</b>.</>}
        </p>
      )}

      {/* Simulador */}
      {!m.comPesos && (pendentes.length > 0 || reavs.length > 0) && (
        <details className="simulador" open={simulando}>
          <summary>Simular notas {simulando && <span className={`etiqueta ${situacaoSim ? "aprovado" : "risco"}`}>{situacaoSim ? "passa" : "não passa"}</span>}</summary>
          {pendentes.length > 0 && (
            <div className="atalhos">
              <small>Preencher tudo com:</small>
              {[0.6, 0.7, 0.8, 1].map((p) => (
                <button key={p} onClick={() => preencher(p)}>{p * 100}%</button>
              ))}
              {r.precisaPct !== null && r.precisaPct > 0 && r.precisaPct <= 100 && (
                <button onClick={() => preencher(Math.ceil(r.precisaPct!) / 100)}>o mínimo ({num(Math.ceil(r.precisaPct!), 0)}%)</button>
              )}
              {simulando && <button onClick={onLimpar}>Limpar</button>}
            </div>
          )}
          <div className="campos">
            {[...pendentes, ...reavs].map((a) => (
              <CampoNota key={a.id} a={a} valor={sim[a.id]} reav={reavs.includes(a)} onMudar={(v) => onSimular(a.id, v)} />
            ))}
          </div>
        </details>
      )}

      <details>
        <summary>Notas ({m.notas.filter((n) => n.nota !== null).length}/{m.notas.length})</summary>
        <table>
          <tbody>
            {[...m.notas, ...m.reavaliacoes].map((n) => (
              <tr key={n.id}>
                <td><a href={n.url} target="_blank" rel="noreferrer">{n.nome}</a></td>
                <td>{n.nota === null ? "—" : num(n.nota)} / {num(n.valor)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      <button className="texto" onClick={onEstudar}>Abrir guia de estudo</button>
    </article>
  );
}

function CampoNota({ a, valor, reav, onMudar }: { a: NotaAtividade; valor: number | undefined; reav: boolean; onMudar: (v: number | undefined) => void }) {
  return (
    <label className="campo-nota">
      <span>
        {a.nome}
        {reav && <small> · substitui a pior nota</small>}
      </span>
      <span className="entrada">
        <input
          inputMode="decimal"
          placeholder="—"
          value={valor ?? ""}
          onChange={(e) => {
            const t = e.target.value.replace(",", ".").trim();
            const n = Number(t);
            onMudar(t === "" || Number.isNaN(n) ? undefined : Math.min(a.valor, Math.max(0, n)));
          }}
        />
        / {num(a.valor)}
      </span>
    </label>
  );
}
