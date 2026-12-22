-- Banco do app (Postgres). Pode rodar de novo sem perder dados: npm run banco

create table if not exists usuarios (
  id uuid primary key default gen_random_uuid(),
  usuario text not null unique check (usuario = lower(usuario)),
  senha text not null,                      -- scrypt com sal; não dá para voltar à senha
  canvas_url text not null,
  canvas_id bigint not null,
  nome text not null,
  token_cifrado text not null,              -- AES-256-GCM com a CHAVE_TOKENS do servidor
  dados jsonb not null default '{}',        -- ajustes, lembretes, simulações, grade…
  criado_em timestamptz not null default now(),
  unique (canvas_url, canvas_id)
);

create table if not exists sessoes (
  hash text primary key,                    -- só o SHA-256: o valor real fica no cookie
  usuario_id uuid not null references usuarios (id) on delete cascade,
  lembrar boolean not null,
  expira_em timestamptz not null
);
create index if not exists sessoes_usuario on sessoes (usuario_id);

-- Limite de tentativas de senha
create table if not exists tentativas (
  chave text primary key,
  quantas int not null,
  ate timestamptz not null
);
