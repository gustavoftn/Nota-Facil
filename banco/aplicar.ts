// Cria as tabelas no banco de DATABASE_URL: npm run banco
import { readFileSync } from "node:fs";
import { banco } from "../server/banco.js";

await banco().query(readFileSync(new URL("./esquema.sql", import.meta.url), "utf8"));
await banco().end();
console.log("Tabelas prontas.");
