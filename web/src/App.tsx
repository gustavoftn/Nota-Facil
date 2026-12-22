import { useEffect, useRef, useState } from "react";
import type { Ajustes, Conta, ContaAberta } from "../../shared/types";
import { ajustesSalvos, aoMudarContaEmOutraAba, api, apelidoSalvo, contaAntiga, esquecerTudo, receberConta, salvarAjustes, salvarApelido, SemSessao } from "./api";
import { aplicarTema, carregarTema, salvarTema, type Tema } from "./tema";
import { useBoletim } from "./useBoletim";
import Entrada from "./components/Entrada";
import Painel from "./components/Painel";
import Materias from "./components/Materias";
import Calendario from "./components/Calendario";
import Formatura from "./components/Formatura";
import Perfil from "./components/Perfil";
import AjustesView from "./components/AjustesView";
import Aparencia from "./components/Aparencia";
import Capa from "./components/Capa";
import Icone from "./components/Icone";

const ABAS = { painel: "Painel", materias: "Matérias", calendario: "Calendário", formatura: "Formatura", perfil: "Perfil", ajustes: "Ajustes", aparencia: "Aparência" } as const;
type Aba = keyof typeof ABAS;
/** No celular estas ficam na barra de baixo; as outras entram em "Mais" */
const PRINCIPAIS: Aba[] = ["painel", "materias", "calendario", "formatura"];
const EXTRAS = (Object.keys(ABAS) as Aba[]).filter((a) => !PRINCIPAIS.includes(a));

export default function App() {
  const [conta, setConta] = useState<Conta | null>(null);
  const [abrindo, setAbrindo] = useState(true);
  const [erro, setErro] = useState("");
  const [pessoa, setPessoa] = useState(0); // muda a cada troca de pessoa e recria as telas do zero
  const [ajustes, setAjustes] = useState<Ajustes>(ajustesSalvos);
  const [tema, setTema] = useState<Tema>(carregarTema);

  useEffect(() => {
    aplicarTema(tema);
    salvarTema(tema);
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const ouvir = () => aplicarTema(tema);
    mq.addEventListener("change", ouvir);
    return () => mq.removeEventListener("change", ouvir);
  }, [tema]);

  // Outra aba entrou, saiu ou trocou de conta: recomeça com o que está salvo agora
  useEffect(() => aoMudarContaEmOutraAba(() => location.reload()), []);

  async function abrir() {
    setAbrindo(true);
    setErro("");
    try {
      entrar(await api.sessao());
    } catch (e) {
      // Sem sessão não sobra nada de ninguém aqui, a não ser a conta antiga que ainda vai virar usuário
      if (e instanceof SemSessao) { if (!contaAntiga()) esquecerTudo(); }
      else setErro((e as Error).message);
    } finally {
      setAbrindo(false);
    }
  }
  useEffect(() => { abrir(); }, []);

  function entrar(c: ContaAberta) {
    receberConta(c);
    setAjustes(ajustesSalvos());
    setPessoa((n) => n + 1);
    setConta(c.conta);
  }

  if (abrindo) return <p className="carregando">Abrindo…</p>;
  if (erro)
    return (
      <Capa>
        <div className="configurar cartao">
          <h1>Não foi possível abrir sua conta</h1>
          <p className="aviso perigo" role="alert">{erro}</p>
          <button className="primario" onClick={abrir}>Tentar de novo</button>
        </div>
      </Capa>
    );
  if (!conta) return <Capa><Entrada onPronto={entrar} /></Capa>;
  return (
    <Conectado
      key={pessoa}
      conta={conta}
      onConta={setConta}
      ajustes={ajustes}
      onAjustes={(a) => { salvarAjustes(a); setAjustes(a); }}
      onSaiu={() => { esquecerTudo(); setAjustes(ajustesSalvos()); setConta(null); }}
      tema={tema}
      setTema={setTema}
    />
  );
}

interface Props {
  conta: Conta;
  onConta: (c: Conta) => void;
  ajustes: Ajustes;
  onAjustes: (a: Ajustes) => void;
  /** Saiu ou excluiu a conta: limpa este navegador */
  onSaiu: () => void;
  tema: Tema;
  setTema: (t: Tema) => void;
}

function Conectado({ conta, onConta, ajustes, onAjustes, onSaiu, tema, setTema }: Props) {
  const [aba, setAba] = useState<Aba>(() => (location.hash.slice(1) in ABAS ? (location.hash.slice(1) as Aba) : "painel"));
  const [mais, setMais] = useState(false);
  const menu = useRef<HTMLElement>(null);
  const [apelido, setApelido] = useState(apelidoSalvo);
  const b = useBoletim(conta, ajustes);

  useEffect(() => {
    history.replaceState(null, "", "#" + aba);
    window.scrollTo(0, 0);
    setMais(false);
  }, [aba]);
  useEffect(() => {
    if (!mais) return;
    const fora = (e: PointerEvent) => { if (!menu.current?.contains(e.target as Node)) setMais(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setMais(false); };
    window.addEventListener("pointerdown", fora);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("pointerdown", fora);
      window.removeEventListener("keydown", esc);
    };
  }, [mais]);
  useEffect(() => {
    const ouvir = () => {
      const h = location.hash.slice(1);
      if (h in ABAS) setAba(h as Aba);
    };
    window.addEventListener("hashchange", ouvir);
    return () => window.removeEventListener("hashchange", ouvir);
  }, []);

  function atualizarAgora() {
    if ("Notification" in window && Notification.permission === "default") Notification.requestPermission();
    b.atualizar();
  }

  const precisaDados = aba === "painel" || aba === "materias" || aba === "calendario";

  const botao = (a: Aba) => (
    <button key={a} aria-current={aba === a ? "page" : undefined} onClick={() => { setAba(a); setMais(false); }}>
      <Icone nome={a} />{ABAS[a]}
    </button>
  );

  return (
    <div className="app">
      <header className="topo">
        <p className="marca">Boletim</p>
        <nav className="abas" aria-label="Seções" ref={menu}>
          {PRINCIPAIS.map(botao)}
          <div className={`abas-extras${mais ? " aberto" : ""}`} id="abas-extras">{EXTRAS.map(botao)}</div>
          <button className="abas-mais" aria-expanded={mais} aria-controls="abas-extras" data-ativa={EXTRAS.includes(aba)} onClick={() => setMais(!mais)}>
            <Icone nome="mais" />Mais
          </button>
        </nav>
        <p className="quem"><b>{apelido || conta.nome}</b><span>{new URL(conta.canvasUrl).hostname}</span></p>
      </header>

      <main>
        <div className="titulo">
          <h1>{ABAS[aba]}</h1>
          {precisaDados && <div className="titulo-acoes">
            <small>
              {b.dados && <>Atualizado às {new Date(b.dados.atualizadoEm).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} · de {b.dados.ajustes.atualizarMin} em {b.dados.ajustes.atualizarMin} min</>}
            </small>
            <button onClick={atualizarAgora} disabled={b.carregando}>{b.carregando ? "Atualizando…" : "Atualizar agora"}</button>
          </div>}
        </div>
        {precisaDados && b.erro && <p className="aviso perigo">{b.erro}</p>}
        {precisaDados && b.novas.length > 0 && <div className="aviso sucesso"><b>Notas novas:</b> {b.novas.join(" · ")}</div>}

        {precisaDados && !b.dados && !b.erro && <p className="carregando">Buscando suas notas no Canvas…</p>}
        {b.dados && aba === "painel" && <Painel b={b} irPara={setAba} />}
        {b.dados && aba === "materias" && <Materias b={b} />}
        {b.dados && aba === "calendario" && <Calendario b={b} />}
        {aba === "formatura" && <Formatura />}
        {aba === "perfil" && (
          <Perfil
            conta={conta}
            apelido={apelido}
            onApelido={(a) => { salvarApelido(a); setApelido(a); }}
            materias={b.dados?.materias.length ?? null}
            irPara={setAba}
            onConta={onConta}
            onSaiu={onSaiu}
          />
        )}
        {aba === "ajustes" && <AjustesView ajustes={ajustes} onAjustes={onAjustes} />}
        {aba === "aparencia" && <Aparencia tema={tema} onMudar={setTema} />}
      </main>
    </div>
  );
}
