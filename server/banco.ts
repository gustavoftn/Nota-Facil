// Conexão com o Postgres. Só este arquivo lê DATABASE_URL.
import pg from "pg";
import { ErroApp } from "./erro.js";

let pool: pg.Pool | undefined;

export function banco(): pg.Pool {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new ErroApp("O banco de dados deste servidor ainda não foi configurado", 503);
    pool = new pg.Pool({ connectionString, max: 3, connectionTimeoutMillis: 10_000, idleTimeoutMillis: 10_000 });
    pool.on("error", () => { /* conexão ociosa caiu: o pool abre outra */ });
  }
  return pool;
}
