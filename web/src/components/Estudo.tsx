// Guia de estudo: materiais do Canvas em ordem, o que já foi estudado e a meta de hoje até a prova.
import { useEffect, useState } from "react";
import { diaLocal, planejar, type Estudados } from "../../../shared/estudo";
import type { Guia, Material, TipoMaterial } from "../../../shared/types";
import { api, local } from "../api";
import { diaMes } from "../formato";
import type { EstadoBoletim } from "../useBoletim";
import Documentos from "./Documentos";
import PlanoIA from "./PlanoIA";
import Resumos from "./Resumos";

const ROTULO: Record<TipoMaterial, string> = { arquivo: "Arquivo", pagina: "Página", link: "Link", discussao: "Discussão" };

/** Guardado na conta. As chaves levam o ID da matéria */
interface EstudoSalvo {
  estudados: Record<string, Estudados>;
  /** Data escolhida pela pessoa, "AAAA-MM-DD" */
  datas: Record<string, string>;
}

function lerSalvo(): EstudoSalvo {
  const s = local.ler<Partial<EstudoSalvo> | null>("boletim.estudo", null);
  return { estudados: s?.estudados ?? {}, datas: s?.datas ?? {} };
}

interface Props {
  b: EstadoBoletim;
  materiaId: number | null;
  onMateria: (id: number) => void;
}

export default function Estudo({ b, materiaId, onMateria }: Props) {
  const [vista, setVista] = useState<"estudar" | "documentos">("estudar");
  const materias = b.dados!.materias;
  const provas = b.eventos.filter((e) => e.tipo === "prova" && e.status === "pendente" && Date.parse(e.data) > b.agora);
  // Sem escolha, abre na matéria da prova mais próxima
  const materia =
    materias.find((m) => m.id === materiaId) ??
    materias.find((m) => m.id === provas.find((p) => materias.some((x) => x.id === p.materiaId))?.materiaId) ??
    materias[0];

  if (!materia) return <p className="vazio">Nenhuma matéria com notas nos períodos escolhidos. Confira a aba Ajustes.</p>;
  return (
    <>
      <div className="segmentos estudo-vistas">
        <button aria-pressed={vista === "estudar"} onClick={() => setVista("estudar")}>Estudar</button>
        <button aria-pressed={vista === "documentos"} onClick={() => setVista("documentos")}>Arquivos por matéria</button>
      </div>
      {vista === "documentos" ? <Documentos materias={materias} onEstudar={(id) => { onMateria(id); setVista("estudar"); }} /> : <>
      <label className="estudo-materia">
        Matéria
        <select value={materia.id} onChange={(e) => onMateria(Number(e.target.value))}>
          {materias.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
        </select>
      </label>
      <Resumos key={`r${materia.id}`} materiaId={materia.id} />
      <GuiaMateria key={materia.id} id={materia.id} nome={materia.nome} agora={b.agora} prova={provas.find((p) => p.materiaId === materia.id)} />
      </>}
    </>
  );
}

function GuiaMateria({ id, nome, agora, prova }: { id: number; nome: string; agora: number; prova?: { nome: string; data: string } }) {
  const [guia, setGuia] = useState<Guia | null>(null);
  const [erro, setErro] = useState("");
  const [tentativa, setTentativa] = useState(0);
  const [salvo, setSalvo] = useState(lerSalvo);

  useEffect(() => {
    let vale = true;
    setErro("");
    api.guia(id).then((g) => vale && setGuia(g), (e: Error) => vale && setErro(e.message));
    return () => { vale = false; };
  }, [id, tentativa]);

  if (erro)
    return (
      <div className="aviso perigo" role="alert">
        <p>{erro}</p>
        <button onClick={() => setTentativa((n) => n + 1)}>Tentar de novo</button>
      </div>
    );
  if (!guia) return <p className="carregando">Buscando os materiais no Canvas…</p>;

  const estudados = salvo.estudados[id] ?? {};
  const hoje = diaLocal(new Date(agora));
  const escolhida = salvo.datas[id] >= hoje ? salvo.datas[id] : "";
  const data = escolhida || (prova ? diaLocal(new Date(prova.data)) : "");

  // O mesmo arquivo pode estar em mais de um módulo; o que o professor não liberou não entra na conta
  const materiais = [...new Map(guia.modulos.filter((m) => !m.bloqueado).flatMap((m) => m.materiais).map((x) => [x.id, x])).values()];
  const feitos = materiais.filter((m) => estudados[m.id]).length;
  const plano = data ? planejar(materiais, estudados, hoje, data) : null;

  function salvar(novo: EstudoSalvo) {
    setSalvo(novo);
    local.gravar("boletim.estudo", novo);
  }
  function marcar(itens: Material[], feito: boolean) {
    const novos = { ...estudados };
    for (const { id: k } of itens) {
      if (!feito) delete novos[k];
      else novos[k] ??= hoje;
    }
    salvar({ ...salvo, estudados: { ...salvo.estudados, [id]: novos } });
  }
  function escolherData(valor: string) {
    const datas = { ...salvo.datas };
    if (valor) datas[id] = valor;
    else delete datas[id];
    salvar({ ...salvo, datas });
  }

  if (!guia.modulos.length)
    return (
      <p className="aviso">
        {guia.semAcesso.length === 2
          ? "O Canvas não libera os módulos nem os arquivos desta matéria para você."
          : "O professor ainda não publicou materiais desta matéria no Canvas."}
      </p>
    );

  const lista = (itens: Material[]) => (
    <ul className="dia-lista">
      {itens.map((m) => {
        const feito = !!estudados[m.id];
        return (
          <li key={m.id} className={feito ? "feito" : ""}>
            <div className="oque">
              <a href={m.url} target="_blank" rel="noreferrer">{m.nome}</a>
              <small>{ROTULO[m.tipo]}</small>
            </div>
            <button className="check" aria-pressed={feito} aria-label={`Marcar ${m.nome} como estudado`} onClick={() => marcar([m], !feito)}>
              {feito ? "✓" : ""}
            </button>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="painel-corpo">
      <div className="painel-lado">
        {guia.modulos.map((m) => {
          const n = m.materiais.filter((x) => estudados[x.id]).length;
          const completo = n === m.materiais.length;
          return (
            <details key={m.id} className="cartao estudo-modulo" open={!m.bloqueado && !completo}>
              <summary>
                <b>{m.nome}</b>
                <small>{m.bloqueado ? "ainda não liberado" : `${n} de ${m.materiais.length}`}</small>
              </summary>
              {m.bloqueado ? (
                <ul>{m.materiais.map((x) => <li key={x.id}>{x.nome}</li>)}</ul>
              ) : (
                <>
                  {lista(m.materiais)}
                  <button className="texto" onClick={() => marcar(m.materiais, !completo)}>
                    {completo ? "Desmarcar todos" : "Já estudei todos"}
                  </button>
                </>
              )}
            </details>
          );
        })}
      </div>

      <section className="cartao estudo-plano">
        <h2>Para hoje</h2>
        {materiais.length > 0 && (
          <>
            <div className="barra" role="img" aria-label={`${feitos} de ${materiais.length} materiais estudados`}>
              <i className="lancado" style={{ width: `${(feitos / materiais.length) * 100}%` }} />
            </div>
            <small>{feitos} de {materiais.length} materiais estudados</small>
          </>
        )}
        {feitos === materiais.length ? (
          <p>{materiais.length ? "Você já estudou tudo o que foi liberado." : "Nada liberado para estudar ainda."}</p>
        ) : !plano ? (
          <p>Nenhuma prova com data no Canvas. Escolha até quando quer terminar para dividir os materiais por dia.</p>
        ) : (
          <>
            <p>
              {prova && !escolhida && <><b>{prova.nome}</b> em {diaMes(prova.data)}. </>}
              {plano.dias === 1
                ? "Hoje é o último dia para estudar."
                : <>Com <b>{plano.porDia} por dia</b>, você termina em {plano.dias} dias, contando hoje.</>}
            </p>
            {plano.hoje.length ? lista(plano.hoje) : <p className="aviso sucesso">Meta de hoje cumprida: {plano.feitosHoje} {plano.feitosHoje === 1 ? "material" : "materiais"}.</p>}
          </>
        )}
        <label>
          Data da prova
          <input type="date" min={hoje} value={data} onChange={(e) => escolherData(e.target.value)} />
        </label>
        {escolhida && prova && <button className="texto" onClick={() => escolherData("")}>Usar a data do Canvas ({diaMes(prova.data)})</button>}
        <PlanoIA materia={nome} prova={data} hoje={hoje} modulos={guia.modulos.filter((m) => !m.bloqueado)} estudados={estudados} />
      </section>
    </div>
  );
}
