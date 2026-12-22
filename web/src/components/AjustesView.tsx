import { useEffect, useState } from "react";
import type { Ajustes, Termo } from "../../../shared/types";
import { api } from "../api";

interface Props {
  ajustes: Ajustes;
  onAjustes: (a: Ajustes) => void;
}

export default function AjustesView({ ajustes, onAjustes }: Props) {
  const [aj, setAj] = useState<Ajustes>(ajustes);
  const [termos, setTermos] = useState<Termo[] | null>(null);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    api.termos().then(setTermos).catch(() => setTermos([]));
  }, []);

  const minNaEscala = Math.round(((aj.notaMinimaPct * aj.escala) / 100) * 100) / 100;

  function alternarTermo(id: number) {
    setAj((a) => ({ ...a, termos: a.termos.includes(id) ? a.termos.filter((t) => t !== id) : [...a.termos, id] }));
  }

  return (
    <div className="painel">
      <section className="cartao">
        <h2>Regras de aprovação</h2>
        <div className="linha">
          <label>
            Escala das notas
            <select value={aj.escala} onChange={(e) => setAj({ ...aj, escala: Number(e.target.value) as 10 | 100 })}>
              <option value={100}>0 a 100</option>
              <option value={10}>0 a 10</option>
            </select>
          </label>
          <label>
            Nota mínima para aprovação
            <input
              type="number" min={0} max={aj.escala} step={aj.escala === 10 ? 0.1 : 1}
              value={minNaEscala}
              onChange={(e) => setAj({ ...aj, notaMinimaPct: (Number(e.target.value) / aj.escala) * 100 })}
            />
          </label>
          <label>
            Atualizar a cada (min)
            <input type="number" min={5} max={240} value={aj.atualizarMin} onChange={(e) => setAj({ ...aj, atualizarMin: Number(e.target.value) })} />
          </label>
        </div>
        <label>
          Palavras que indicam reavaliação/recuperação (separe por vírgula)
          <input value={aj.palavrasReavaliacao} onChange={(e) => setAj({ ...aj, palavrasReavaliacao: e.target.value })} />
        </label>
        <small>Atividades com essas palavras no nome são tratadas como substitutas da pior nota.</small>
      </section>

      <section className="cartao">
        <h2>Períodos</h2>
        <p><small>Nenhum marcado = mostra todos os cursos ativos.</small></p>
        {termos === null && <small>Carregando períodos…</small>}
        {termos?.length === 0 && <small>Nenhum período encontrado.</small>}
        <div className="chips">
          {termos?.map((t) => (
            <label key={t.id} className="chip">
              <input type="checkbox" checked={aj.termos.includes(t.id)} onChange={() => alternarTermo(t.id)} />
              {t.nome} <small>({t.cursos})</small>
            </label>
          ))}
        </div>
      </section>

      <div className="barra-acoes">
        <span>{msg}</span>
        <button className="primario" onClick={() => { onAjustes(aj); setMsg("Ajustes salvos."); }}>Salvar ajustes</button>
      </div>
    </div>
  );
}
