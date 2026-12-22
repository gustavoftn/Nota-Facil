// Partes da aba Perfil que mexem no acesso: token do Canvas, senha, sair e excluir.
import { useState, type FormEvent } from "react";
import { SENHA_MINIMA, type Conta } from "../../../shared/types";
import { api } from "../api";
import CampoToken from "./CamposCanvas";

/** Envia um formulário mostrando andamento e erro */
function useEnvio() {
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  async function enviar(fazer: () => Promise<void>) {
    setErro("");
    setEnviando(true);
    try {
      await fazer();
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setEnviando(false);
    }
  }
  return { erro, enviando, enviar, limpar: () => setErro("") };
}

export function TrocarToken({ conta, onConta }: { conta: Conta; onConta: (c: Conta) => void }) {
  const [aberto, setAberto] = useState(false);
  const [token, setToken] = useState("");
  const [msg, setMsg] = useState("");
  const { erro, enviando, enviar, limpar } = useEnvio();

  const salvar = (e: FormEvent) => {
    e.preventDefault();
    enviar(async () => {
      onConta(await api.trocarToken(token));
      setToken("");
      setAberto(false);
      setMsg("Token trocado. Ele já vale em todos os seus aparelhos.");
    });
  };

  if (!aberto)
    return (
      <div className="linha">
        <button onClick={() => { setAberto(true); setMsg(""); limpar(); }}>Trocar token do Canvas</button>
        {msg && <small role="status">{msg}</small>}
      </div>
    );
  return (
    <form onSubmit={salvar}>
      <CampoToken url={conta.canvasUrl} token={token} onToken={setToken} />
      {erro && <p className="aviso perigo" role="alert">{erro}</p>}
      <div className="linha">
        <button className="primario" disabled={enviando}>{enviando ? "Conferindo…" : "Salvar token"}</button>
        <button type="button" onClick={() => setAberto(false)}>Cancelar</button>
      </div>
    </form>
  );
}

export function SuaConta({ conta, onSaiu }: { conta: Conta; onSaiu: () => void }) {
  const [aberto, setAberto] = useState<"senha" | "excluir" | null>(null);
  const [senha, setSenha] = useState("");
  const [nova, setNova] = useState("");
  const [msg, setMsg] = useState("");
  const { erro, enviando, enviar, limpar } = useEnvio();

  function abrir(qual: typeof aberto) {
    setAberto(qual);
    setSenha("");
    setNova("");
    setMsg("");
    limpar();
  }

  const confirmar = (e: FormEvent) => {
    e.preventDefault();
    enviar(async () => {
      if (aberto === "excluir") {
        await api.excluir(senha);
        return onSaiu();
      }
      await api.trocarSenha(senha, nova);
      abrir(null);
      setMsg("Senha trocada. Os outros aparelhos vão pedir a senha nova.");
    });
  };

  return (
    <section className="cartao">
      <h2>Sua conta no Nota Fácil</h2>
      <dl className="perfil-dados">
        <div><dt>Usuário</dt><dd>{conta.usuario}</dd></div>
      </dl>
      {aberto && (
        <form onSubmit={confirmar}>
          {aberto === "excluir" && (
            <p>Isso apaga sua conta, o token, a grade, as simulações e os lembretes. Não dá para desfazer. Suas notas no Canvas não mudam.</p>
          )}
          <input type="text" name="username" value={conta.usuario} autoComplete="username" readOnly hidden />
          <div className="linha">
            <label>Senha atual<input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" required maxLength={200} /></label>
            {aberto === "senha" && (
              <label>Nova senha (mínimo {SENHA_MINIMA} caracteres)<input type="password" value={nova} onChange={(e) => setNova(e.target.value)} autoComplete="new-password" minLength={SENHA_MINIMA} required maxLength={200} /></label>
            )}
          </div>
          {erro && <p className="aviso perigo" role="alert">{erro}</p>}
          <div className="linha">
            <button className={aberto === "excluir" ? "perigo" : "primario"} disabled={enviando}>{aberto === "excluir" ? "Excluir para sempre" : "Salvar senha"}</button>
            <button type="button" onClick={() => abrir(null)}>Cancelar</button>
          </div>
        </form>
      )}
      {!aberto && (
        <>
          {erro && <p className="aviso perigo" role="alert">{erro}</p>}
          <div className="linha">
            <button onClick={() => enviar(async () => { await api.sair(); onSaiu(); })} disabled={enviando}>{enviando ? "Saindo…" : "Sair"}</button>
            <button onClick={() => abrir("senha")}>Trocar senha</button>
            <button className="perigo" onClick={() => abrir("excluir")}>Excluir conta</button>
          </div>
          {msg && <small role="status">{msg}</small>}
        </>
      )}
    </section>
  );
}
