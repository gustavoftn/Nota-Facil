// Prepara o pedido de plano de estudo para a pessoa levar a uma IA. O app não chama nenhuma IA.
import { useState } from "react";
import type { Estudados } from "../../../shared/estudo";
import type { ModuloEstudo } from "../../../shared/types";

interface Props {
  materia: string;
  /** "AAAA-MM-DD" ou vazio */
  prova: string;
  hoje: string;
  modulos: ModuloEstudo[];
  estudados: Estudados;
}

const br = (dia: string) => dia.split("-").reverse().join("/");

function montarPedido({ materia, prova, hoje, modulos, estudados }: Props): string {
  const lista = modulos.map((m) =>
    [`# ${m.nome}`, ...m.materiais.map((x) => `- ${x.nome}${estudados[x.id] ? " (já estudei)" : ""}`)].join("\n"),
  );
  return [
    `Crie um plano de estudo da matéria ${materia}, em português.`,
    `Hoje é ${br(hoje)}. ${prova ? `A prova é em ${br(prova)}.` : "A prova ainda não tem data: organize por etapas."}`,
    "Use os arquivos que anexei. Se algum material da lista não estiver anexado, avise e não invente o conteúdo dele.",
    "Para cada dia, diga o que ler, os pontos principais e de 3 a 5 perguntas para treinar. Deixe o último dia para revisão.",
    "Escreva só com títulos (#), listas (-) e **negrito**, sem tabelas.",
    `Materiais:\n\n${lista.join("\n\n")}`,
  ].join("\n\n");
}

export default function PlanoIA(props: Props) {
  const [aberto, setAberto] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const pedido = montarPedido(props);

  async function preparar() {
    setAberto(true);
    // Sem permissão para copiar, a pessoa ainda pode selecionar o texto abaixo
    setCopiado(await navigator.clipboard.writeText(pedido).then(() => true, () => false));
  }

  return (
    <div className="plano-ia">
      <button className="primario" onClick={preparar}>Criar plano com IA</button>
      {aberto && (
        <>
          <p role="status">{copiado ? "Pedido copiado." : "Copie o pedido abaixo."} Cole em uma conversa com o Claude e anexe os arquivos da matéria.</p>
          <label>
            Pedido
            <textarea readOnly rows={6} value={pedido} onFocus={(e) => e.target.select()} />
          </label>
          <small>Para guardar a resposta, use "Adicionar resumo" nesta matéria.</small>
        </>
      )}
    </div>
  );
}
