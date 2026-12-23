// Todos os arquivos do Canvas, separados por matéria.
import { useEffect, useState } from "react";
import type { Guia, Materia, Material } from "../../../shared/types";
import { api } from "../api";

interface Props {
  materias: Materia[];
  onEstudar: (materiaId: number) => void;
}

export default function Documentos({ materias, onEstudar }: Props) {
  return (
    <div className="painel">
      {materias.map((m) => <DaMateria key={m.id} m={m} onEstudar={() => onEstudar(m.id)} />)}
    </div>
  );
}

/** Arquivos da matéria sem repetir, com o módulo em que aparecem primeiro */
function arquivos(g: Guia): (Material & { modulo: string })[] {
  const mapa = new Map<string, Material & { modulo: string }>();
  for (const mod of g.modulos)
    if (!mod.bloqueado)
      for (const x of mod.materiais) if (x.tipo === "arquivo" && !mapa.has(x.id)) mapa.set(x.id, { ...x, modulo: mod.nome });
  return [...mapa.values()];
}

function DaMateria({ m, onEstudar }: { m: Materia; onEstudar: () => void }) {
  const [guia, setGuia] = useState<Guia | null>(null);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let vale = true;
    api.guia(m.id).then((g) => vale && setGuia(g), (e: Error) => vale && setErro(e.message));
    return () => { vale = false; };
  }, [m.id]);

  const lista = guia ? arquivos(guia) : [];
  const resumo = erro ? "não carregou" : !guia ? "buscando…" : lista.length === 1 ? "1 arquivo" : `${lista.length} arquivos`;
  return (
    <details className="cartao estudo-modulo">
      <summary><b>{m.nome}</b><small>{resumo}</small></summary>
      {erro && <p className="aviso perigo" role="alert">{erro}</p>}
      {guia && !lista.length && (
        <p className="vazio">
          {guia.semAcesso.length === 2 ? "O Canvas não libera os arquivos desta matéria para você." : "Nenhum arquivo liberado nesta matéria."}
        </p>
      )}
      <ul className="dia-lista">
        {lista.map((a) => (
          <li key={a.id}>
            <div className="oque">
              <a href={a.url} target="_blank" rel="noreferrer">{a.nome}</a>
              <small>{a.modulo}</small>
            </div>
          </li>
        ))}
      </ul>
      <button className="texto" onClick={onEstudar}>Estudar esta matéria</button>
    </details>
  );
}
