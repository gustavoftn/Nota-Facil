import { useState, type FormEvent } from "react";
import { api, type Conta } from "../api";

interface Props {
  onPronto: (c: Conta) => void;
  /** Quando já existe conta e o usuário só quer trocar o token */
  urlAtual?: string;
}

export default function Configurar({ onPronto, urlAtual = "" }: Props) {
  const [url, setUrl] = useState(urlAtual);
  const [token, setToken] = useState("");
  const [erro, setErro] = useState("");
  const [testando, setTestando] = useState(false);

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
      onPronto({ ...cred, nome: eu.nome });
    } catch (err) {
      setErro((err as Error).message);
    } finally {
      setTestando(false);
    }
  }

  return (
    <form className="configurar cartao" onSubmit={enviar}>
      <h1>Conectar ao Canvas</h1>
      <p>Funciona com qualquer instituição que usa o Canvas. Seu token fica salvo só neste navegador.</p>

      <label>
        Endereço do Canvas da sua instituição
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="ex.: suafaculdade.instructure.com" autoComplete="url" required />
      </label>

      <label>
        Token de acesso
        <input type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="Cole aqui o token gerado no Canvas" autoComplete="off" required />
      </label>

      <details>
        <summary>Como gerar o token</summary>
        <ol>
          <li>
            Abra {origem && url ? <a href={`${origem}/profile/settings`} target="_blank" rel="noreferrer">{origem}/profile/settings</a> : "o Canvas"} (Conta → Configurações).
          </li>
          <li>Em "Integrações aprovadas", clique em <b>+ Novo token de acesso</b>.</li>
          <li>Dê um nome (ex.: Boletim), defina uma data de validade, gere e copie o token. Ele só aparece uma vez.</li>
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
