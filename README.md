# Nota Fácil

Notas, provas e entregas do Canvas em um só lugar. Cada pessoa cria usuário e senha, cadastra o token do Canvas uma vez e entra em qualquer aparelho.

## Rodar no computador

Precisa de Node 22.9 ou mais novo e de um banco Postgres.

1. `npm install`
2. Copie `.env.example` para `.env` e preencha.
3. `npm run banco` cria as tabelas (pode rodar de novo sem perder dados).
4. `npm run dev`

## Na Vercel

O projeto precisa das variáveis `DATABASE_URL` e `CHAVE_TOKENS`. A prévia usa um banco separado do de produção.

## O que o servidor guarda

- Senha: só o hash (scrypt), que não permite voltar à senha.
- Token do Canvas: cifrado (AES-256-GCM) com `CHAVE_TOKENS`. Nunca volta para o navegador.
- Ajustes, lembretes, simulações, grade e nome de exibição.
- Notas não são salvas: vêm do Canvas a cada consulta.
