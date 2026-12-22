// Aba Perfil: a conta da pessoa, nome de exibição, dados do Canvas e resumo do curso.
import { useEffect, useState, type FormEvent } from "react";
import { GRADE_VAZIA, lerGrade, resumir } from "../../../shared/grade";
import type { Conta, Perfil as DadosPerfil } from "../../../shared/types";
import { api, local } from "../api";
import { num } from "../formato";
import { SuaConta, TrocarToken } from "./SuaConta";

interface Props {
  conta: Conta;
  apelido: string;
  onApelido: (a: string) => void;
  /** Matérias ativas no Canvas; null enquanto o boletim não carregou */
  materias: number | null;
  irPara: (aba: "formatura") => void;
  onConta: (c: Conta) => void;
  onSaiu: () => void;
}

function iniciais(nome: string): string {
  const p = nome.trim().split(/\s+/);
  const letras = p.length > 1 ? [p[0], p[p.length - 1]] : p;
  return letras.map((x) => [...x][0] ?? "").join("").toUpperCase();
}

export default function Perfil({ conta, apelido, onApelido, materias, irPara, onConta, onSaiu }: Props) {
  const [dados, setDados] = useState<DadosPerfil | null>(null);
  const [erro, setErro] = useState("");
  const [tentativa, setTentativa] = useState(0);
  const [fotoFalhou, setFotoFalhou] = useState(false);
  const [nome, setNome] = useState(apelido || conta.nome);
  const [msg, setMsg] = useState("");
  const [grade] = useState(() => lerGrade(local.ler<unknown>("boletim.grade", null)) ?? GRADE_VAZIA);

  useEffect(() => {
    let atual = true; // ignora a resposta se a conta mudou ou a aba fechou
    setDados(null);
    setErro("");
    setFotoFalhou(false);
    api.perfil()
      .then((d) => atual && setDados(d))
      .catch((e: Error) => atual && setErro(e.message));
    return () => { atual = false; };
  }, [conta, tentativa]);

  function salvar(e: FormEvent) {
    e.preventDefault();
    const limpo = nome.trim();
    // Vazio ou igual ao do Canvas: volta a acompanhar o nome do Canvas
    onApelido(limpo === conta.nome ? "" : limpo);
    setNome(limpo || conta.nome);
    setMsg("Nome salvo.");
  }

  const exibido = apelido || conta.nome;
  const r = resumir(grade);
  const carregando = !dados && !erro;
  const campo = (v: string | null | undefined) => v || (carregando ? "Carregando…" : "Não informado");

  return (
    <div className="painel">
      <section className="cartao perfil-topo">
        {dados?.foto && !fotoFalhou ? (
          <img className="avatar" src={dados.foto} alt="" onError={() => setFotoFalhou(true)} />
        ) : (
          <span className="avatar" aria-hidden="true">{iniciais(exibido)}</span>
        )}
        <div>
          <h2>{exibido}</h2>
          <p>{grade.curso && <>{grade.curso} · </>}{new URL(conta.canvasUrl).hostname}</p>
        </div>
      </section>

      <form className="cartao" onSubmit={salvar}>
        <h2>Nome de exibição</h2>
        <div className="linha perfil-nome">
          <label>
            Como você quer aparecer no app
            <input value={nome} maxLength={60} autoComplete="nickname" onChange={(e) => { setNome(e.target.value); setMsg(""); }} />
          </label>
          <button className="primario">Salvar nome</button>
        </div>
        <small role="status">{msg || "Aparece assim em todos os seus aparelhos. Deixe em branco para usar o nome do Canvas."}</small>
      </form>

      <section className="cartao">
        <h2>Dados no Canvas</h2>
        {erro ? (
          <div className="linha">
            <p className="aviso perigo" role="alert">Não foi possível carregar seus dados: {erro}</p>
            <button onClick={() => setTentativa((t) => t + 1)}>Tentar de novo</button>
          </div>
        ) : (
          <dl className="perfil-dados">
            <div><dt>Nome completo</dt><dd>{campo(dados?.nome)}</dd></div>
            <div><dt>E-mail</dt><dd>{campo(dados?.email)}</dd></div>
            <div><dt>Login</dt><dd>{campo(dados?.login)}</dd></div>
          </dl>
        )}
        <p>
          <small>Estes dados vêm da instituição. Para alterar, abra as <a href={`${conta.canvasUrl}/profile/settings`} target="_blank" rel="noreferrer">configurações do Canvas</a>.</small>
        </p>
        <TrocarToken conta={conta} onConta={onConta} />
      </section>

      <section className="cartao">
        <h2>Meu curso</h2>
        <dl className="perfil-dados">
          <div><dt>Curso</dt><dd>{grade.curso || "Não informado"}</dd></div>
          <div><dt>Matérias no boletim</dt><dd>{materias ?? "—"}</dd></div>
          {grade.disciplinas.length > 0 && <div><dt>Curso concluído</dt><dd>{num(r.pct, 0)}% · faltam {num(r.horasRestantes)} h</dd></div>}
        </dl>
        <button onClick={() => irPara("formatura")}>{grade.disciplinas.length ? "Editar na aba Formatura" : "Cadastrar meu curso na aba Formatura"}</button>
      </section>

      <SuaConta conta={conta} onSaiu={onSaiu} />
    </div>
  );
}
