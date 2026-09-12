import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRole } from "../lib/auth";

export const promocoesRouter = Router();

promocoesRouter.get("/", async (_req, res) => {
  const agora = new Date();
  const promocoes = await prisma.promocao.findMany({
    where: { status: "ativa", dataInicio: { lte: agora }, dataFim: { gte: agora } },
    include: { produto: true },
  });
  res.json(promocoes);
});

promocoesRouter.use(requireAuth, requireRole("administrador"));

const schema = z.object({
  produtoId: z.number().int(),
  desconto: z.number().positive(),
  dataInicio: z.coerce.date(),
  dataFim: z.coerce.date(),
});

promocoesRouter.post("/", async (req, res) => {
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  res.status(201).json(await prisma.promocao.create({ data: parsed.data }));
});

promocoesRouter.put("/:id/desativar", async (req, res) => {
  res.json(await prisma.promocao.update({ where: { id: Number(req.params.id) }, data: { status: "inativa" } }));
});
