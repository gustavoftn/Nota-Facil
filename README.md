# Boletim Canvas

Mostra suas notas, se você já alcançou a média em cada matéria e quais atividades ainda estão pendentes. Funciona com **qualquer instituição que use o Canvas LMS**. Feito em TypeScript: React + Vite na interface e funções serverless (Vercel) ou Express (local) no servidor.

- **Painel:** resumo do semestre (aprovadas, em risco, aproveitamento), a matéria que mais precisa de atenção, ranking de desempenho e a carga de entregas dos próximos 14 dias
- **Matérias + simulador:** quanto você precisa tirar no que falta (em pontos e em % de aproveitamento), campos para digitar notas hipotéticas, inclusive de reavaliação, e atalhos "preencher com 60/70/80/100%" ou "o mínimo"
- **Calendário:** visão mensal com provas, trabalhos e entregas por cor, filtros por tipo e matéria, lembretes pessoais e exportação `.ics` para o Google Agenda, Outlook ou Apple Calendário (com alerta 1 dia antes)
- Tela de conexão: você informa o endereço do Canvas e cola o token; o app testa antes de salvar
- Caixa para marcar atividades como feitas
- Atualiza sozinho (intervalo ajustável) e avisa no navegador quando sai nota nova
- Regras configuráveis: nota mínima, escala 0–10 ou 0–100, quais semestres mostrar, palavras que indicam reavaliação
- Aparência editável: 4 temas prontos, cores, modo claro/escuro, fonte, cantos, tamanho, densidade; exporte e importe temas

## Publicar na Vercel

1. Suba o projeto inteiro no GitHub, **incluindo as pastas `api/`, `server/`, `shared/` e o `vercel.json`**.
2. Na Vercel: **Add New → Project**, importe o repositório e clique em **Deploy**. O `vercel.json` já define o build (`vite build`) e a pasta `dist`; não precisa mudar nada nem criar variáveis de ambiente.
3. Abra o link gerado e conecte com o endereço do Canvas e o seu token.

Na Vercel, as rotas `/api/eu`, `/api/termos` e `/api/boletim` viram funções serverless (pasta `api/`). Elas não guardam nada: cada pedido traz o endereço, o token e os ajustes de quem está usando.

## Como rodar no computador

Precisa do **Node 18 ou mais novo** (`node -v`).

```bash
npm install
npm start          # compila a interface e abre em http://localhost:3000
```

O servidor local (`server/index.ts`) usa exatamente o mesmo código das funções da Vercel.

Para desenvolver (recarrega ao salvar):

```bash
npm run dev        # interface em http://localhost:5173, API em :3000
npm run typecheck  # checa os tipos
```

## Gerando o token

1. No Canvas: **Conta → Configurações**.
2. Em "Integrações aprovadas", clique em **+ Novo token de acesso** e copie o token (ele só aparece uma vez).
3. Cole na tela de conexão do app.

## Segurança

- **O servidor não guarda nada.** O endereço do Canvas, o token, os ajustes, as simulações e os lembretes ficam no `localStorage` do navegador de cada pessoa. Cada um usa o próprio token: com o link publicado, ninguém vê as notas de outra pessoa.
- O token passa pela função do servidor só para consultar o Canvas (o navegador não pode chamar o Canvas direto por causa do CORS). Ele não é registrado nem armazenado.
- Para não virar um proxy aberto, o servidor só aceita endereços públicos com `https://`, bloqueia IPs internos, não segue redirecionamentos e só chama três rotas fixas da API do Canvas.
- Use em computador pessoal. Em **Ajustes → Desconectar** o app apaga token e dados pessoais do navegador.
- Ao gerar o token no Canvas, defina uma data de validade. Se ele vazar, apague-o em Conta → Configurações.

## Estrutura

```
shared/types.ts        tipos usados pelos dois lados (Materia, Evento, Boletim, Ajustes…)
shared/calculo.ts      regras de nota e simulador (funções puras, usadas no servidor e no front)
api/                   funções serverless da Vercel (eu, termos, boletim)
server/
  servico.ts           lógica da API, sem estado (usada pela Vercel e pelo servidor local)
  index.ts             servidor local com Express
  canvas.ts            cliente da API do Canvas, com paginação
  notas.ts             converte atividades do Canvas em matérias e eventos
shared/ajustes.ts      ajustes padrão e validação
web/src/
  App.tsx              abas e aplicação do tema
  useBoletim.ts        busca os dados, atualiza sozinho, guarda feitos/simulações/lembretes
  tema.ts              temas prontos e variáveis CSS
  components/          Painel, Materias (simulador), Calendario, ListaPendencias,
                       Configurar, AjustesView, Aparencia
```

## Como as notas são calculadas

- **Lançado:** soma das notas já publicadas ÷ soma dos pontos das atividades (sem as de reavaliação).
- **Precisa tirar:** (média − lançado) ÷ pontos que ainda valem nota. Acima de 100% = só com reavaliação.
- **Máximo possível:** lançado + nota cheia em tudo que ainda não tem nota + cada reavaliação aberta substituindo a pior nota de tamanho parecido.
- **Cursos com pesos por grupo:** usa a nota calculada pelo próprio Canvas e não estima o máximo.
- A frequência não aparece na API do Canvas; confira no sistema acadêmico da sua instituição.

## Ideias para evoluir

- Notificação por e-mail ou Telegram a partir do servidor (funciona com o navegador fechado)
- Sincronizar o calendário direto com o Google Agenda (hoje é por arquivo .ics)
- Guardar simulações e lembretes no servidor, para usar em mais de um navegador
- Regra de reavaliação diferente por matéria
