import type { Evento } from "../../../shared/types";
import { contagem, diaMes, num, ROTULO_TIPO, semanaHora } from "../formato";

interface Props {
  eventos: Evento[];
  feitos: Record<string, boolean>;
  agora: number;
  onAlternar: (id: string) => void;
  vazio?: string;
}

export default function ListaPendencias({ eventos, feitos, agora, onAlternar, vazio = "Nada pendente por enquanto." }: Props) {
  if (!eventos.length) return <p className="vazio">{vazio}</p>;
  return (
    <ul className="agenda">
      {eventos.map((e) => {
        const feito = !!feitos[e.id];
        const urgente = !feito && Date.parse(e.data) - agora < 48 * 36e5;
        return (
          <li key={e.id} className={feito ? "feito" : ""}>
            <div className="quando">
              <b>{diaMes(e.data)}</b>
              <small>{semanaHora(e.data)}</small>
            </div>
            <div className="oque">
              {e.url ? <a href={e.url} target="_blank" rel="noreferrer">{e.nome}</a> : <b>{e.nome}</b>}
              <small>
                <span className={`ponto t-${e.tipo}`} /> {ROTULO_TIPO[e.tipo]}{e.materia !== ROTULO_TIPO[e.tipo] && ` · ${e.materia}`}
                {e.pontos > 0 && ` · ${num(e.pontos)} pts`}
              </small>
            </div>
            <span className={urgente ? "contagem urgente" : "contagem"}>{feito ? "feito" : contagem(e.data, agora)}</span>
            <button className="check" aria-pressed={feito} aria-label={`Marcar ${e.nome} como feito`} onClick={() => onAlternar(e.id)}>
              {feito ? "✓" : ""}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
