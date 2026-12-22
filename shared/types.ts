// Tipos usados tanto pelo servidor quanto pelo front-end.

export type Escala = 10 | 100;

export interface Ajustes {
  /** Nota mínima para aprovação, em % do total (ex.: 60) */
  notaMinimaPct: number;
  /** Como mostrar as notas: 0–100 ou 0–10 */
  escala: Escala;
  /** IDs dos períodos (semestres) a mostrar. Vazio = todos os ativos */
  termos: number[];
  /** Palavras que identificam reavaliação/recuperação, separadas por vírgula */
  palavrasReavaliacao: string;
  /** De quantos em quantos minutos o boletim se atualiza sozinho */
  atualizarMin: number;
}

/** Conta do Canvas: fica salva só no navegador do usuário */
export interface Credenciais {
  canvasUrl: string;
  token: string;
}

/** Corpo enviado a cada chamada da API — o servidor não guarda nada */
export interface Pedido extends Credenciais {
  ajustes?: Partial<Ajustes>;
}

export interface Usuario {
  /** ID no Canvas: é o que diferencia uma pessoa de outra na mesma instituição */
  id: number;
  nome: string;
}

/** Dados da própria conta no Canvas, mostrados na aba Perfil */
export interface Perfil {
  /** Nome completo do cadastro */
  nome: string;
  email: string | null;
  login: string | null;
  foto: string | null;
}

export interface Termo {
  id: number;
  nome: string;
  cursos: number;
}

export type Situacao = "aprovado" | "pendente" | "risco";
export type TipoAtividade = "prova" | "trabalho" | "outro";

export interface NotaAtividade {
  id: number;
  nome: string;
  valor: number;
  nota: number | null;
  prazo: string | null;
  tipo: TipoAtividade;
  url: string;
}

export interface Materia {
  id: number;
  nome: string;
  termo: string;
  /** true quando o curso usa pesos por grupo: o simulador não se aplica */
  comPesos: boolean;
  /** Nota calculada pelo Canvas (só usada quando comPesos) */
  notaCanvasPct: number | null;
  /** Atividades que compõem a nota */
  notas: NotaAtividade[];
  /** Reavaliações/recuperações: substituem a pior nota */
  reavaliacoes: NotaAtividade[];
}

/**
 * pendente  = prazo no futuro, nada entregue
 * entregue  = enviado, aguardando correção
 * avaliado  = já tem nota
 * passou    = prazo passou sem entrega nem nota (pode ser prova presencial ainda não lançada)
 */
export type StatusEvento = "pendente" | "entregue" | "avaliado" | "passou";

export interface Evento {
  id: string;
  materiaId: number | null;
  materia: string;
  nome: string;
  data: string;
  pontos: number;
  tipo: TipoAtividade | "pessoal";
  status: StatusEvento;
  url: string;
}

export interface Boletim {
  atualizadoEm: string;
  ajustes: Ajustes;
  materias: Materia[];
  /** Todas as atividades com data, de todas as matérias */
  eventos: Evento[];
}

export interface Erro {
  erro: string;
}
