// Função serverless da Vercel: POST /api/boletim
import { naVercel } from "../server/rotas.js";

export const POST = naVercel("boletim");
