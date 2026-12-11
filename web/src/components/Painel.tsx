// Dashboard: panorama do semestre em uma tela.
import { calcular } from "../../../shared/calculo";
import { num, ROTULO_SITUACAO } from "../formato";
import type { EstadoBoletim } from "../useBoletim";
import ListaPendencias from "./ListaPendencias";

interface Props {
  b: EstadoBoletim;
  irPara: (aba: "materias" | "calendario") => void;
}

const DIA = 864e5;

export default function Painel({ b, irPara }: Props) {
  const d = b.dados!;
  const { escala, notaMinimaPct: min } = d.ajustes;
  // 1 casa decimal: 59,8 não pode aparecer como "60"
  const e = (pct: number) => num(Math.floor(((pct * escala) / 100) * 10) / 10, 1);

  const linhas = d.materias.map((m) => ({ m, r: calcular(m, min, b.simulacoes[m.id]) }));
  const conta = { aprovado: 0, pendente: 0, risco: 0 };
  linhas.forEach(({ r }) => conta[r.situacao]++);

  const comAprov = linhas.filter(({ r }) => r.aproveitamentoPct !== null);
  const aproveitamento = comAprov.length ? comAprov.reduce((t, { r }) => t + r.aproveitamentoPct!, 0) / comAprov.length : null;
  const mediaLancada = linhas.length ? linhas.reduce((t, { r }) => t + r.lancadoPct, 0) / linhas.length : 0;

  // matéria que mais exige: maior % necessário no que resta (ou em risco)
  const critica = linhas
    .filter(({ r }) => r.situacao !== "aprovado")
    .sort((a, b2) => (b2.r.precisaPct ?? 999) - (a.r.precisaPct ?? 999))[0];

  const semana = b.aFazer.filter((x) => Date.parse(x.data) - b.agora < 7 * DIA);
  const ptsSemana = semana.reduce((t, x) => t + x.pontos, 0);

  // carga dos próximos 14 dias, dia a dia
  const hoje = new Date(b.agora);
  hoje.setHours(0, 0, 0, 0);
  const dias = Array.from({ length: 14 }, (_, i) => {
    const ini = hoje.getTime() + i * DIA;
    const itens = b.aFazer.filter((x) => Date.parse(x.data) >= ini && Date.parse(x.data) < ini + DIA);
    return { data: new Date(ini), itens, provas: itens.filter((x) => x.tipo === "prova").length };
  });
  const maxDia = Math.max(1, ...dias.map((x) => x.itens.length));

  return (
    <>
      <section className="resumo">
        <div><b>{conta.aprovado}<small>/{linhas.length}</small></b><span>aprovadas por nota</span></div>
        <div><b>{conta.pendente}</b><span>dependem do que falta</span></div>
        <div className={conta.risco ? "alerta-risco" : ""}><b>{conta.risco}</b><span>não alcançam a média</span></div>
        <div><b>{aproveitamento === null ? "—" : num(aproveitamento, 0) + "%"}</b><span>aproveitamento no que já foi corrigido</span></div>
        <div><b>{semana.length}</b><span>entregas nos próximos 7 dias{ptsSemana > 0 && ` · ${num(ptsSemana)} pts`}</span></div>
      </section>

      {critica && (
        <div className="destaque">
          <div>
            <small>Precisa de mais atenção</small>
            <b>{critica.m.nome}</b>
            <span>
              {critica.r.situacao === "risco"
                ? `Mesmo com nota máxima no que falta chega a ${e(critica.r.maximoPct ?? 0)} — depende de reavaliação.`
                : critica.r.precisaPct !== null
                  ? `Faltam ${e((critica.r.faltamPts / critica.r.totalPts) * 100)} pts: precisa de ${num(critica.r.precisaPct, 0)}% de aproveitamento no que resta.`
                  : `Faltam ${e((critica.r.faltamPts / critica.r.totalPts) * 100)} pts.`}
            </span>
          </div>
          <button onClick={() => irPara("materias")}>Abrir simulador</button>
        </div>
      )}

      <div className="duas-colunas">
        <section className="cartao">
          <h2>Desempenho por matéria</h2>
          <p className="legenda">
            <span><i className="leg lancado" />Lançado</span>
            <span><i className="leg max" />Máximo possível</span>
            <span><i className="leg linha-min" />Média ({e(min)})</span>
          </p>
          <div className="ranking">
            {linhas
              .slice()
              .sort((a, c) => a.r.lancadoPct - c.r.lancadoPct)
              .map(({ m, r }) => (
                <div key={m.id} className="rank-linha">
                  <span className="rank-nome" title={m.nome}>{m.nome}</span>
                  <div className="barra fina">
                    {r.maximoPct !== null && <i className="max" style={{ width: `${r.maximoPct}%` }} />}
                    <i className={`lancado s-${r.situacao}`} style={{ width: `${Math.min(100, r.lancadoPct)}%` }} />
                    <em style={{ left: `${min}%` }} />
                  </div>
                  <span className="rank-num" title={ROTULO_SITUACAO[r.situacao]}>{e(r.lancadoPct)}</span>
                </div>
              ))}
          </div>
          <small>Média lançada entre as matérias: {e(mediaLancada)} de {escala}.</small>
        </section>

        <section className="cartao">
          <h2>Próximos 14 dias</h2>
          <div className="carga" role="img" aria-label="Quantidade de entregas por dia nos próximos 14 dias">
            {dias.map((x) => (
              <div key={x.data.getTime()} className="carga-dia" title={x.itens.map((i) => `${i.materia}: ${i.nome}`).join("\n") || "Livre"}>
                <div className="carga-col">
                  <i style={{ height: `${(x.itens.length / maxDia) * 100}%` }} className={x.provas ? "tem-prova" : ""} />
                </div>
                <b>{x.itens.length || ""}</b>
                <small>{x.data.toLocaleDateString("pt-BR", { weekday: "narrow" })}<br />{x.data.getDate()}</small>
              </div>
            ))}
          </div>
          <p className="legenda">
            <span><i className="leg tem-prova" />Dia com prova</span>
            <span><i className="leg outro" />Só trabalhos</span>
          </p>
          <button onClick={() => irPara("calendario")}>Ver calendário</button>
        </section>
      </div>

      <h2>A fazer esta semana</h2>
      <ListaPendencias eventos={semana} feitos={b.feitos} agora={b.agora} onAlternar={b.alternarFeito} vazio="Nenhuma entrega nos próximos 7 dias." />
    </>
  );
}
