// Servidor local (npm start / npm run dev). Na Vercel quem responde são as funções em api/.
import express from "express";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { executar, type Rota } from "./servico.js";

const PORT = Number(process.env.PORT) || 3000;
const HOST = "127.0.0.1";

const app = express();
app.use(express.json({ limit: "20kb" }));

for (const rota of ["eu", "perfil", "termos", "boletim"] as Rota[]) {
  app.post(`/api/${rota}`, async (req, res) => {
    const r = await executar(rota, req.body);
    res.status(r.status).json(r.corpo);
  });
}
app.all("/api/*", (_req, res) => res.status(404).json({ erro: "Rota não encontrada" }));

const dist = fileURLToPath(new URL("../dist/", import.meta.url));
if (existsSync(dist)) {
  app.use(express.static(dist));
  app.get("*", (_req, res) => res.sendFile("index.html", { root: dist }));
}

app.listen(PORT, HOST, () => console.log(`Boletim rodando em http://localhost:${PORT}`));
