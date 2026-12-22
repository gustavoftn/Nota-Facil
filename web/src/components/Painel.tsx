// Dashboard: panorama do semestre em uma tela.
import { calcular } from "../../../shared/calculo";
import { num, ROTULO_SITUACAO, ROTULO_TIPO } from "../formato";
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
    return { data: new Date(ini), itens };
  });

  return (
    <>
      <section className="resumo">
        <div><b>{conta.aprovado}<small>/{linhas.length}</small></b><span>aprovadas por nota</span></div>
        <div><b>{conta.pendente}</b><span>dependem do que falta</span></div>
        <div className={conta.risco ? "alerta-risco" : ""}><b>{conta.risco}</b><span>não alcançam a média</span></div>
        <div><b>{aproveitamento === null ? "—" : num(aproveitamento, 0) + "%"}</b><span>aproveitamento no que já foi corrigido</span></div>
        <div><b>{semana.length}</b><span>entregas nos próximos 7 dias{ptsSemana > 0 && ` · ${num(ptsSemana)} pts`}</span></div>
      </section>

      <div className="painel-corpo">
        <section className="cartao">
          <h2>Notas por matéria</h2>
          <p className="legenda">
            <span><i className="leg lancado" />Lançado</span>
            <span><i className="leg max" />Ainda dá para alcançar</span>
            <span><i className="leg linha-min" />Média para passar</span>
          </p>
          <div className="regua">
            <div className="regua-linha regua-eixo" aria-hidden="true">
              <div className="regua-trilho">
                <span style={{ left: 0 }}>0</span>
                <span className="media" style={{ left: `${min}%` }}>{e(min)}</span>
                {min < 90 && <span style={{ left: "100%" }}>{escala}</span>}
              </div>
            </div>
            {linhas
              .slice()
              .sort((a, c) => a.r.lancadoPct - c.r.lancadoPct)
              .map(({ m, r }) => (
                <div key={m.id} className={`regua-linha s-${r.situacao}`}>
                  <span className="regua-nome">
                    {m.nome}
                    <small>
                      {r.situacao === "pendente" && r.precisaPct !== null && r.precisaPct <= 100
                        ? `Precisa de ${num(r.precisaPct, 0)}% do que resta`
                        : ROTULO_SITUACAO[r.situacao]}
                    </small>
                  </span>
                  <div className="regua-trilho">
                    <div className="barra">
                      {r.maximoPct !== null && <i className="max" style={{ width: `${r.maximoPct}%` }} />}
                      <i className="lancado" style={{ width: `${Math.min(100, r.lancadoPct)}%` }} />
                    </div>
                    <em style={{ left: `${min}%` }} />
                  </div>
                  <span className="regua-num">{e(r.lancadoPct)}</span>
                </div>
              ))}
          </div>
          <small>Média lançada entre as matérias: {e(mediaLancada)} de {escala}.</small>
        </section>

        <div className="painel-lado">
          {critica && (
            <div className={`destaque ${critica.r.situacao}`}>
              <div>
                <small>Precisa de mais atenção</small>
                <h2>{critica.m.nome}</h2>
                <span>
                  {critica.r.situacao === "risco"
                    ? `Mesmo com nota máxima no que falta chega a ${e(critica.r.maximoPct ?? 0)}. Depende de reavaliação.`
                    : critica.r.precisaPct !== null
                      ? `Faltam ${e((critica.r.faltamPts / critica.r.totalPts) * 100)} pts: precisa de ${num(critica.r.precisaPct, 0)}% de aproveitamento no que resta.`
                      : `Faltam ${e((critica.r.faltamPts / critica.r.totalPts) * 100)} pts.`}
                </span>
              </div>
              <button className="primario" onClick={() => irPara("materias")}>Abrir simulador</button>
            </div>
          )}

          <section className="cartao">
            <h2>Próximos 14 dias</h2>
            <div className="carga" role="img" aria-label={`${dias.reduce((t, x) => t + x.itens.length, 0)} entregas nos próximos 14 dias`}>
              {dias.map((x) => (
                <div key={x.data.getTime()} className="carga-dia" title={x.itens.map((i) => `${i.materia}: ${i.nome}`).join("\n") || "Livre"}>
                  <div className="carga-col">
                    {x.itens.slice(0, 5).map((i) => <i key={i.id} className={`t-${i.tipo}`} />)}
                    {x.itens.length > 5 && <small>+{x.itens.length - 5}</small>}
                  </div>
                  <small>{x.data.toLocaleDateString("pt-BR", { weekday: "narrow" })}</small>
                  <b>{x.data.getDate()}</b>
                </div>
              ))}
            </div>
            <p className="legenda">
              {(["prova", "trabalho", "outro", "pessoal"] as const).map((t) => (
                <span key={t}><i className={`ponto t-${t}`} />{ROTULO_TIPO[t]}</span>
              ))}
            </p>
            <button onClick={() => irPara("calendario")}>Ver calendário</button>
          </section>
        </div>
      </div>

      <section className="cartao semana">
        <h2>A fazer esta semana</h2>
        <ListaPendencias eventos={semana} feitos={b.feitos} agora={b.agora} onAlternar={b.alternarFeito} vazio="Nenhuma entrega nos próximos 7 dias." />
      </section>
    </>
  );
}
