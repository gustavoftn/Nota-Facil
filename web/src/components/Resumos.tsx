// Resumos para a prova, por matéria. Ficam na conta e aceitam uma formatação simples.
import { useState, type FormEvent, type ReactNode } from "react";
import { local } from "../api";
import { diaMes } from "../formato";

interface Resumo {
  id: string;
  titulo: string;
  texto: string;
  /** Última mudança, em ISO */
  em: string;
}
/** ID da matéria -> resumos, na ordem em que foram criados */
type Salvos = Record<string, Resumo[]>;

const lerSalvos = () => local.ler<Salvos | null>("boletim.resumos", null) ?? {};

export default function Resumos({ materiaId }: { materiaId: number }) {
  const [resumos, setResumos] = useState<Resumo[]>(() => lerSalvos()[materiaId] ?? []);
  const [editando, setEditando] = useState<Resumo | null>(null);
  const [excluindo, setExcluindo] = useState("");

  function salvar(lista: Resumo[]) {
    setResumos(lista);
    local.gravar("boletim.resumos", { ...lerSalvos(), [materiaId]: lista });
  }
  function guardar(r: Resumo) {
    salvar(resumos.some((x) => x.id === r.id) ? resumos.map((x) => (x.id === r.id ? r : x)) : [...resumos, r]);
    setEditando(null);
  }
  const novo = () => setEditando({ id: "r" + Date.now().toString(36), titulo: "", texto: "", em: "" });

  return (
    <section className="cartao resumos">
      <div className="grupo-topo">
        <h2>Resumos para a prova</h2>
        {!editando && <button onClick={novo}>Adicionar resumo</button>}
      </div>
      {!resumos.length && !editando && <p className="vazio">Os resumos desta matéria vão aparecer aqui.</p>}
      {resumos.map((r) =>
        r.id === editando?.id ? null : (
          <details key={r.id} className="resumo-item">
            <summary><b>{r.titulo}</b><small>{diaMes(r.em)}</small></summary>
            <div className="resumo-texto">{formatar(r.texto)}</div>
            <div className="linha">
              <button className="texto" onClick={() => setEditando(r)}>Editar</button>
              <button
                className="texto"
                onClick={() => { if (excluindo === r.id) salvar(resumos.filter((x) => x.id !== r.id)); else setExcluindo(r.id); }}
                onBlur={() => setExcluindo("")}
              >
                {excluindo === r.id ? "Clique de novo para excluir" : "Excluir"}
              </button>
            </div>
          </details>
        ),
      )}
      {editando && <Editor key={editando.id} r={editando} onGuardar={guardar} onCancelar={() => setEditando(null)} />}
    </section>
  );
}

function Editor({ r, onGuardar, onCancelar }: { r: Resumo; onGuardar: (r: Resumo) => void; onCancelar: () => void }) {
  const [titulo, setTitulo] = useState(r.titulo);
  const [texto, setTexto] = useState(r.texto);
  function enviar(e: FormEvent) {
    e.preventDefault();
    onGuardar({ ...r, titulo: titulo.trim(), texto: texto.trim(), em: new Date().toISOString() });
  }
  return (
    <form onSubmit={enviar}>
      <label>Título<input value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={120} autoFocus /></label>
      <label>
        Texto
        <textarea rows={12} value={texto} onChange={(e) => setTexto(e.target.value)} />
        <small>Use # para título, - para lista e **negrito**.</small>
      </label>
      <div className="linha">
        <button className="primario" disabled={!titulo.trim() || !texto.trim()}>Salvar resumo</button>
        <button type="button" onClick={onCancelar}>Cancelar</button>
      </div>
    </form>
  );
}

// ---------- formatação ----------

const negrito = (t: string): ReactNode[] => t.split(/\*\*(.+?)\*\*/g).map((p, i) => (i % 2 ? <b key={i}>{p}</b> : p));

/** Títulos (#), listas (- ou 1.), negrito e parágrafos. Monta elementos do React, sem HTML do texto */
function formatar(texto: string): ReactNode[] {
  const saida: ReactNode[] = [];
  let itens: string[] = [];
  let numerada = false;
  const fecharLista = () => {
    if (!itens.length) return;
    const li = itens.map((t, i) => <li key={i}>{negrito(t)}</li>);
    saida.push(numerada ? <ol key={saida.length}>{li}</ol> : <ul key={saida.length}>{li}</ul>);
    itens = [];
  };
  for (const linha of texto.split("\n").map((l) => l.trim())) {
    const item = /^(?:([-*•])|\d+[.)])\s+(.+)$/.exec(linha);
    if (item) {
      if (itens.length && numerada !== !item[1]) fecharLista();
      numerada = !item[1];
      itens.push(item[2]);
      continue;
    }
    if (!linha) continue; // linha vazia não separa uma lista em duas
    fecharLista();
    const titulo = /^#{1,6}\s+(.+)$/.exec(linha);
    saida.push(titulo ? <h3 key={saida.length}>{negrito(titulo[1])}</h3> : <p key={saida.length}>{negrito(linha)}</p>);
  }
  fecharLista();
  return saida;
}
