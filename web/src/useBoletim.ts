// Busca o boletim, atualiza sozinho e guarda o estado local (feitos, simulações, eventos pessoais).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Simulacao } from "../../shared/calculo";
import type { Ajustes, Boletim, Evento } from "../../shared/types";
import { api, local, type Conta } from "./api";

export interface EventoPessoal {
  id: string;
  nome: string;
  data: string; // "AAAA-MM-DDTHH:mm" no horário local
  materia: string;
}

function notasNovas(b: Boletim): string[] {
  const antigas = local.ler<Record<string, number | null>>("boletim.notas", {});
  const atuais: Record<string, number | null> = {};
  const novas: string[] = [];
  for (const m of b.materias)
    for (const n of [...m.notas, ...m.reavaliacoes]) {
      const k = String(n.id);
      atuais[k] = n.nota;
      if (n.nota !== null && k in antigas && antigas[k] === null)
        novas.push(`${m.nome}: ${n.nome} = ${n.nota.toLocaleString("pt-BR")}`);
    }
  local.gravar("boletim.notas", atuais);
  if (novas.length && "Notification" in window && Notification.permission === "granted")
    new Notification("Nota nova no Canvas", { body: novas.join("\n") });
  return novas;
}

export function useBoletim(conta: Conta, ajustes: Ajustes) {
  const [dados, setDados] = useState<Boletim | null>(null);
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [novas, setNovas] = useState<string[]>([]);
  const [agora, setAgora] = useState(Date.now());

  const [feitos, setFeitos] = useState<Record<string, boolean>>(() => local.ler("boletim.feitos", {}));
  const [simulacoes, setSimulacoes] = useState<Record<number, Simulacao>>(() => local.ler("boletim.simulacoes", {}));
  const [pessoais, setPessoais] = useState<EventoPessoal[]>(() => local.ler("boletim.pessoais", []));

  useEffect(() => local.gravar("boletim.feitos", feitos), [feitos]);
  useEffect(() => local.gravar("boletim.simulacoes", simulacoes), [simulacoes]);
  useEffect(() => local.gravar("boletim.pessoais", pessoais), [pessoais]);

  // Conta em uso agora (null depois de sair). Resposta que chega para outra conta é descartada.
  const contaEmUso = useRef<Conta | null>(null);
  useEffect(() => {
    contaEmUso.current = conta;
    return () => {
      contaEmUso.current = null;
    };
  }, [conta]);

  const atualizar = useCallback(async () => {
    setCarregando(true);
    setErro("");
    try {
      const b = await api.boletim(conta, ajustes);
      if (contaEmUso.current !== conta) return;
      setDados(b);
      setNovas(notasNovas(b));
    } catch (e) {
      if (contaEmUso.current === conta) setErro((e as Error).message);
    } finally {
      if (contaEmUso.current === conta) {
        setCarregando(false);
        setAgora(Date.now());
      }
    }
  }, [conta, ajustes]);

  useEffect(() => {
    atualizar();
  }, [atualizar]);

  const minutos = ajustes.atualizarMin;
  useEffect(() => {
    const t1 = setInterval(atualizar, minutos * 60_000);
    const t2 = setInterval(() => setAgora(Date.now()), 60_000);
    return () => {
      clearInterval(t1);
      clearInterval(t2);
    };
  }, [atualizar, minutos]);

  /** Eventos do Canvas + pessoais, em ordem de data, com "feito" aplicado */
  const eventos: Evento[] = useMemo(() => {
    const doCanvas = dados?.eventos ?? [];
    const meus: Evento[] = pessoais.map((p) => ({
      id: p.id, materiaId: null, materia: p.materia || "Pessoal", nome: p.nome,
      data: new Date(p.data).toISOString(), pontos: 0, tipo: "pessoal",
      status: Date.parse(p.data) < agora ? "passou" : "pendente", url: "",
    }));
    return [...doCanvas, ...meus].sort((a, b) => Date.parse(a.data) - Date.parse(b.data));
  }, [dados, pessoais, agora]);

  /** O que ainda precisa ser feito: futuro, não entregue, não marcado */
  const aFazer = useMemo(
    () => eventos.filter((e) => e.status === "pendente" && !feitos[e.id] && Date.parse(e.data) > agora),
    [eventos, feitos, agora],
  );

  return {
    dados, erro, carregando, novas, agora, atualizar,
    eventos, aFazer,
    feitos, alternarFeito: (id: string) => setFeitos((f) => ({ ...f, [id]: !f[id] })),
    simulacoes,
    simular: (materiaId: number, atividadeId: number, valor: number | undefined) =>
      setSimulacoes((s) => ({ ...s, [materiaId]: { ...s[materiaId], [atividadeId]: valor } })),
    limparSimulacao: (materiaId: number) => setSimulacoes((s) => ({ ...s, [materiaId]: {} })),
    pessoais,
    adicionarPessoal: (e: Omit<EventoPessoal, "id">) =>
      setPessoais((p) => [...p, { ...e, id: "p" + Date.now().toString(36) }]),
    removerPessoal: (id: string) => setPessoais((p) => p.filter((x) => x.id !== id)),
  };
}

export type EstadoBoletim = ReturnType<typeof useBoletim>;
