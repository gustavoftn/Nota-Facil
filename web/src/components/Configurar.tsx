import { useState, type FormEvent } from "react";
import { api, contaTemporaria, mesmaPessoa, type Conta } from "../api";

interface Props {
  onPronto: (c: Conta, lembrar: boolean) => void;
  /** Quando já existe conta e o usuário só quer trocar o token */
  contaAtual?: Conta;
}

export default function Configurar({ onPronto, contaAtual }: Props) {
  const [url, setUrl] = useState(contaAtual?.canvasUrl ?? "");
  const [token, setToken] = useState("");
  const [erro, setErro] = useState("");
  const [testando, setTestando] = useState(false);
  const [lembrar, setLembrar] = useState(() => !contaTemporaria());
  /** Token de outra pessoa: espera a confirmação antes de apagar os dados da conta atual */
  const [outraPessoa, setOutraPessoa] = useState<Conta | null>(null);

  const origem = (() => {
    try {
      return new URL(/^https?:/i.test(url.trim()) ? url.trim() : "https://" + url.trim()).origin;
    } catch {
      return "";
    }
  })();

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro("");
    setTestando(true);
    try {
      const cred = { canvasUrl: origem, token: token.trim() };
      const eu = await api.eu(cred);
      setToken("");
      const nova: Conta = { ...cred, id: eu.id, nome: eu.nome };
      if (contaAtual && !mesmaPessoa(contaAtual, nova)) setOutraPessoa(nova);
      else onPronto(nova, lembrar);
    } catch (err) {
      setErro((err as Error).message);
    } finally {
      setTestando(false);
    }
  }

  if (outraPessoa && contaAtual)
    return (
      <div className="configurar cartao">
        <h1>Trocar de conta</h1>
        <p>
          Este token é de <b>{outraPessoa.nome}</b>. Para uma pessoa não ver os dados da outra, o nome de exibição, os ajustes, simulações, lembretes e a
          grade de <b>{contaAtual.nome}</b> serão apagados deste navegador.
        </p>
        <div className="linha">
          <button className="perigo" onClick={() => onPronto(outraPessoa, lembrar)}>Apagar e trocar de conta</button>
          <button onClick={() => setOutraPessoa(null)}>Cancelar</button>
        </div>
      </div>
    );

  return (
    <form className="configurar cartao" onSubmit={enviar}>
      <h1>Conectar ao Canvas</h1>
      <p>Funciona com qualquer instituição que usa o Canvas. Seu token não fica salvo no servidor.</p>

      <label>
        Endereço do Canvas da sua instituição
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="ex.: suafaculdade.instructure.com" autoComplete="url" required />
      </label>

      <label>
        Token de acesso
        <input type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="Cole aqui o token gerado no Canvas" autoComplete="off" required />
      </label>

      <label className="chip">
        <input type="checkbox" checked={lembrar} onChange={(e) => setLembrar(e.target.checked)} />
        Lembrar de mim neste navegador
      </label>
      <p>
        <small>
          {lembrar
            ? "Quem usar este navegador verá suas notas. Desmarque em computador compartilhado."
            : "Sua conta e seus dados somem deste navegador quando você fechar a aba."}
        </small>
      </p>

      <details>
        <summary>Como gerar o token</summary>
        <ol>
          <li>
            Abra {origem && url ? <a href={`${origem}/profile/settings`} target="_blank" rel="noreferrer">{origem}/profile/settings</a> : "o Canvas"} (Conta → Configurações).
          </li>
          <li>Em "Integrações aprovadas", clique em <b>+ Novo token de acesso</b>.</li>
          <li>Dê um nome (ex.: Nota Fácil), defina uma data de validade, gere e copie o token. Ele só aparece uma vez.</li>
        </ol>
        <p>
          O token dá acesso à sua conta do Canvas: não compartilhe com ninguém. Ele fica guardado neste navegador e só passa pelo
          servidor deste app para consultar o Canvas — nada é salvo lá. Use em computador pessoal e, se quiser revogar, apague o
          token na mesma página do Canvas.
        </p>
      </details>

      {erro && <p className="aviso perigo">{erro}</p>}
      <button className="primario" disabled={testando}>{testando ? "Testando conexão…" : "Conectar"}</button>
    </form>
  );
}
