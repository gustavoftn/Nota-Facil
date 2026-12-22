// Tela de entrada: o que o app faz, ao lado do formulário de conexão.
import type { ReactNode } from "react";
import Logo from "./Logo";

const EXEMPLO = [
  { nome: "Cálculo", nota: 38, maximo: 92 },
  { nome: "Banco de Dados", nota: 52, maximo: 95 },
  { nome: "Programação", nota: 74, maximo: 96 },
];

export default function Capa({ children }: { children: ReactNode }) {
  return (
    <main className="tela-entrada">
      <section className="capa">
        <Logo />
        <h1>Veja quanto falta para passar em cada matéria</h1>
        <p>Suas notas, provas e entregas do Canvas em um só lugar.</p>
        <div className="regua" role="img" aria-label="Exemplo de três matérias comparadas com a média 60">
          {EXEMPLO.map((x) => (
            <div key={x.nome} className="regua-linha">
              <span className="regua-nome">{x.nome}</span>
              <div className="regua-trilho">
                <div className="barra">
                  <i className="max" style={{ width: `${x.maximo}%` }} />
                  <i className="lancado" style={{ width: `${x.nota}%` }} />
                </div>
                <em style={{ left: "60%" }} />
              </div>
              <span className="regua-num">{x.nota}</span>
            </div>
          ))}
          <small>Exemplo com média 60. A parte clara é o que ainda dá para alcançar.</small>
        </div>
      </section>
      {children}
    </main>
  );
}
