import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRole } from "../lib/auth";

export const fornecedoresRouter = Router();

fornecedoresRouter.use(requireAuth, requireRole("administrador"));

const schema = z.object({
  nome: z.string().min(1),
  cnpj: z.string().optional(),
  telefone: z.string().optional(),
  email: z.string().optional(),
  endereco: z.string().optional(),
});

fornecedoresRouter.get("/", async (_req, res) => {
  res.json(await prisma.fornecedor.findMany({ orderBy: { nome: "asc" } }));
});

fornecedoresRouter.post("/", async (req, res) => {
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  res.status(201).json(await prisma.fornecedor.create({ data: parsed.data }));
});

fornecedoresRouter.put("/:id", async (req, res) => {
  const parsed = schema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  res.json(await prisma.fornecedor.update({ where: { id: Number(req.params.id) }, data: parsed.data }));
});

fornecedoresRouter.delete("/:id", async (req, res) => {
  await prisma.fornecedor.delete({ where: { id: Number(req.params.id) } });
  res.status(204).send();
});
