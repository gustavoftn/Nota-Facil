import { useEffect, useState } from "react";
import type { Ajustes } from "../../shared/types";
import { ajustesSalvos, aoMudarContaEmOutraAba, api, apelidoSalvo, contaSalva, esquecerTudo, salvarAjustes, salvarApelido, salvarConta, type Conta } from "./api";
import { aplicarTema, carregarTema, salvarTema, type Tema } from "./tema";
import { useBoletim } from "./useBoletim";
import Configurar from "./components/Configurar";
import Painel from "./components/Painel";
import Materias from "./components/Materias";
import Calendario from "./components/Calendario";
import Formatura from "./components/Formatura";
import Perfil from "./components/Perfil";
import AjustesView from "./components/AjustesView";
import Aparencia from "./components/Aparencia";

const ABAS = { painel: "Painel", materias: "Matérias", calendario: "Calendário", formatura: "Formatura", perfil: "Perfil", ajustes: "Ajustes", aparencia: "Aparência" } as const;
type Aba = keyof typeof ABAS;

export default function App() {
  const [conta, setConta] = useState<Conta | null>(contaSalva);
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

  // Contas salvas por versões antigas não têm o ID do Canvas
  useEffect(() => {
    if (!conta || conta.id !== undefined) return;
    let valendo = true;
    api.eu(conta).then(({ id }) => {
      if (valendo) entrar({ ...conta, id });
    }).catch(() => { /* token vencido ou sem rede: tenta na próxima vez */ });
    return () => { valendo = false; };
  }, [conta]);

  function entrar(c: Conta, lembrar?: boolean) {
    if (salvarConta(c, lembrar)) {
      setAjustes(ajustesSalvos());
      setPessoa((n) => n + 1);
    }
    setConta(c);
  }

  if (!conta) return <Configurar onPronto={entrar} />;
  return (
    <Conectado
      key={pessoa}
      conta={conta}
      onConta={entrar}
      ajustes={ajustes}
      onAjustes={(a) => { salvarAjustes(a); setAjustes(a); }}
      onSair={() => { esquecerTudo(); setAjustes(ajustesSalvos()); setConta(null); }}
      tema={tema}
      setTema={setTema}
    />
  );
}

interface Props {
  conta: Conta;
  onConta: (c: Conta, lembrar?: boolean) => void;
  ajustes: Ajustes;
  onAjustes: (a: Ajustes) => void;
  onSair: () => void;
  tema: Tema;
  setTema: (t: Tema) => void;
}

function Conectado({ conta, onConta, ajustes, onAjustes, onSair, tema, setTema }: Props) {
  const [aba, setAba] = useState<Aba>(() => (location.hash.slice(1) in ABAS ? (location.hash.slice(1) as Aba) : "painel"));
  const [apelido, setApelido] = useState(apelidoSalvo);
  const b = useBoletim(conta, ajustes);

  useEffect(() => {
    history.replaceState(null, "", "#" + aba);
  }, [aba]);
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

  return (
    <>
      <header className="topo">
        <div>
          <h1>Boletim</h1>
          <p>{apelido || conta.nome} · {new URL(conta.canvasUrl).hostname}</p>
        </div>
        <nav className="abas" aria-label="Seções">
          {(Object.keys(ABAS) as Aba[]).map((a) => (
            <button key={a} aria-current={aba === a} onClick={() => setAba(a)}>{ABAS[a]}</button>
          ))}
        </nav>
      </header>

      <main>
        {precisaDados && (
          <div className="barra-acoes">
            <small>
              {b.dados && <>Atualizado às {new Date(b.dados.atualizadoEm).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} · de {b.dados.ajustes.atualizarMin} em {b.dados.ajustes.atualizarMin} min</>}
            </small>
            <button onClick={atualizarAgora} disabled={b.carregando}>{b.carregando ? "Atualizando…" : "Atualizar agora"}</button>
          </div>
        )}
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
          />
        )}
        {aba === "ajustes" && <AjustesView conta={conta} ajustes={ajustes} onAjustes={onAjustes} onConta={onConta} onSair={onSair} />}
        {aba === "aparencia" && <Aparencia tema={tema} onMudar={setTema} />}
      </main>
    </>
  );
}
