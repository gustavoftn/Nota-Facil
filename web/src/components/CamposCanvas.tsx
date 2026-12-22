// Campo do token do Canvas e o passo a passo para gerar um.

export function origemCanvas(url: string): string {
  try {
    return new URL(/^https?:/i.test(url.trim()) ? url.trim() : "https://" + url.trim()).origin;
  } catch {
    return "";
  }
}

interface Props {
  /** Endereço do Canvas, como digitado */
  url: string;
  token: string;
  onToken: (t: string) => void;
}

export default function CampoToken({ url, token, onToken }: Props) {
  const origem = url.trim() ? origemCanvas(url) : "";
  return (
    <>
      <label>
        Token de acesso do Canvas
        <input type="password" value={token} onChange={(e) => onToken(e.target.value)} placeholder="Cole aqui o token gerado no Canvas" autoComplete="off" required />
      </label>
      <details>
        <summary>Como gerar o token</summary>
        <ol>
          <li>Abra {origem ? <a href={`${origem}/profile/settings`} target="_blank" rel="noreferrer">{origem}/profile/settings</a> : "o Canvas"} (Conta → Configurações).</li>
          <li>Em "Integrações aprovadas", clique em <b>+ Novo token de acesso</b>.</li>
          <li>Dê um nome (ex.: Nota Fácil), defina uma data de validade, gere e copie o token. Ele só aparece uma vez.</li>
        </ol>
        <p>
          O token dá acesso à sua conta do Canvas: não compartilhe com ninguém. Aqui ele fica guardado cifrado na sua conta e só é usado
          para consultar suas notas. Para cancelar, apague o token na mesma página do Canvas.
        </p>
      </details>
    </>
  );
}
