import { useState } from "react";
import { FONTES, PRESETS, escuroAgora, mesmoTema, temaPadrao, type Paleta, type Tema } from "../tema";

interface Props {
  tema: Tema;
  onMudar: (t: Tema) => void;
}

export default function Aparencia({ tema, onMudar }: Props) {
  const [texto, setTexto] = useState("");
  const [msg, setMsg] = useState("");
  const set = <K extends keyof Tema>(k: K, v: Tema[K]) => onMudar({ ...tema, [k]: v });
  const qual: "claro" | "escuro" = escuroAgora(tema) ? "escuro" : "claro";
  const setPaleta = (k: keyof Paleta, v: string) => onMudar({ ...tema, [qual]: { ...tema[qual], [k]: v } });

  async function copiar() {
    try {
      await navigator.clipboard.writeText(JSON.stringify(tema, null, 2));
      setMsg("Tema copiado. Cole em outro computador para usar o mesmo visual.");
    } catch {
      setTexto(JSON.stringify(tema, null, 2));
      setMsg("Copie o texto abaixo.");
    }
  }

  function importar() {
    try {
      onMudar({ ...temaPadrao(), ...(JSON.parse(texto) as Partial<Tema>) });
      setMsg("Tema importado.");
    } catch {
      setMsg("Texto inválido: cole o JSON de um tema exportado.");
    }
  }

  return (
    <div className="painel">
      <section className="cartao">
        <h2>Temas prontos</h2>
        <div className="presets">
          {Object.entries(PRESETS).map(([nome, p]) => (
            <button key={nome} className="preset" aria-pressed={mesmoTema(tema, p)} onClick={() => onMudar(structuredClone(p))}>
              <span style={{ background: p[p.modo === "escuro" ? "escuro" : "claro"].fundo }}>
                <i style={{ background: p.primaria }} />
                <i style={{ background: p.sucesso }} />
                <i style={{ background: p.perigo }} />
              </span>
              {nome}
            </button>
          ))}
        </div>
      </section>

      <section className="cartao">
        <h2>Cores</h2>
        <div className="linha">
          <label>
            Modo
            <select value={tema.modo} onChange={(e) => set("modo", e.target.value as Tema["modo"])}>
              <option value="auto">Seguir o sistema</option>
              <option value="claro">Claro</option>
              <option value="escuro">Escuro</option>
            </select>
          </label>
        </div>
        <div className="cores">
          <Cor rotulo="Principal" valor={tema.primaria} onMudar={(v) => set("primaria", v)} />
          <Cor rotulo="Aprovado" valor={tema.sucesso} onMudar={(v) => set("sucesso", v)} />
          <Cor rotulo="Atenção" valor={tema.alerta} onMudar={(v) => set("alerta", v)} />
          <Cor rotulo="Risco" valor={tema.perigo} onMudar={(v) => set("perigo", v)} />
        </div>
        <p><small>Fundo e texto do modo {qual} (o outro modo tem cores próprias):</small></p>
        <div className="cores">
          <Cor rotulo="Fundo" valor={tema[qual].fundo} onMudar={(v) => setPaleta("fundo", v)} />
          <Cor rotulo="Cartões" valor={tema[qual].superficie} onMudar={(v) => setPaleta("superficie", v)} />
          <Cor rotulo="Texto" valor={tema[qual].texto} onMudar={(v) => setPaleta("texto", v)} />
        </div>
      </section>

      <section className="cartao">
        <h2>Estilo</h2>
        <div className="linha">
          <label>
            Fonte
            <select value={tema.fonte} onChange={(e) => set("fonte", e.target.value)}>
              {FONTES.map((f) => <option key={f}>{f}</option>)}
            </select>
          </label>
          <label>
            Densidade
            <select value={tema.densidade} onChange={(e) => set("densidade", e.target.value as Tema["densidade"])}>
              <option value="compacta">Compacta</option>
              <option value="normal">Normal</option>
              <option value="espacosa">Espaçosa</option>
            </select>
          </label>
          <label>
            Barra de progresso
            <select value={tema.barra} onChange={(e) => set("barra", e.target.value as Tema["barra"])}>
              <option value="lisa">Lisa</option>
              <option value="listrada">Listrada</option>
            </select>
          </label>
        </div>
        <label>
          Arredondamento dos cantos: {tema.raio}px
          <input type="range" min={0} max={28} value={tema.raio} onChange={(e) => set("raio", Number(e.target.value))} />
        </label>
        <label>
          Tamanho do texto: {tema.tamanho}px
          <input type="range" min={13} max={20} value={tema.tamanho} onChange={(e) => set("tamanho", Number(e.target.value))} />
        </label>
      </section>

      <section className="cartao">
        <h2>Prévia</h2>
        <div className="previa">
          <span className="etiqueta aprovado">Aprovado por nota</span>
          <span className="etiqueta pendente">Depende do que falta</span>
          <span className="etiqueta risco">Não alcança a média</span>
          <div className="barra"><i className="max" style={{ width: "85%" }} /><i className="lancado" style={{ width: "48%" }} /><em style={{ left: "60%" }} /></div>
          <button className="primario">Botão principal</button>
        </div>
      </section>

      <section className="cartao">
        <h2>Compartilhar tema</h2>
        <div className="linha">
          <button onClick={copiar}>Copiar tema</button>
          <button onClick={importar} disabled={!texto.trim()}>Importar do texto</button>
          <button onClick={() => onMudar(temaPadrao())}>Voltar ao padrão</button>
        </div>
        <textarea rows={4} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Cole aqui um tema exportado" />
        {msg && <small>{msg}</small>}
      </section>
    </div>
  );
}

function Cor({ rotulo, valor, onMudar }: { rotulo: string; valor: string; onMudar: (v: string) => void }) {
  return (
    <label className="cor">
      <input type="color" value={valor} onChange={(e) => onMudar(e.target.value)} />
      <span>{rotulo}<small>{valor}</small></span>
    </label>
  );
}
