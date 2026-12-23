// Ícones de traço do menu.
const TRACOS: Record<string, string> = {
  painel: "M4 6h16M4 12h10M4 18h13M17 3v18",
  materias: "M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14",
  calendario: "M4 6h16v14H4zM4 10.5h16M8.5 3v4M15.5 3v4",
  formatura: "M2 9.5 12 5l10 4.5L12 14zM6.5 11.8V16c3 2.7 8 2.7 11 0v-4.200M22 9.5V15",
  estudo: "M9 4H5v16h14V4h-4M9 2.500h6v3H9zM8.5 13l2.500 2.500 4.500-5",
  ajustes: "M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4",
  perfil: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c.8-4 4-5.5 7.5-5.5s6.7 1.5 7.5 5.5",
  mais: "M5 12h.01M12 12h.01M19 12h.01",
};

export default function Icone({ nome }: { nome: string }) {
  return (
    <svg className="icone" viewBox="0 0 24 24" aria-hidden="true">
      <path d={TRACOS[nome] ?? TRACOS.mais} />
    </svg>
  );
}
