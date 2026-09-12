import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { AuthedRequest, requireAuth, requireRole } from "../lib/auth";

export const caixaRouter = Router();

caixaRouter.use(requireAuth);

// Qualquer funcionário autenticado pode checar o próprio status de caixa (usado no login do sistema unificado).
caixaRouter.get("/aberto", async (req: AuthedRequest, res) => {
  const funcionario = await prisma.funcionario.findUnique({ where: { usuarioId: req.user!.id } });
  if (!funcionario) return res.json(null);
  const aberto = await prisma.caixa.findFirst({ where: { funcionarioId: funcionario.id, status: "aberto" } });
  res.json(aberto);
});

caixaRouter.use(requireRole("operador", "administrador"));

caixaRouter.post("/abrir", async (req: AuthedRequest, res) => {
  const schema = z.object({ valorInicial: z.number().min(0) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const funcionario = await prisma.funcionario.findUnique({ where: { usuarioId: req.user!.id } });
  if (!funcionario) return res.status(400).json({ error: "Usuário não é funcionário." });

  const aberto = await prisma.caixa.findFirst({ where: { funcionarioId: funcionario.id, status: "aberto" } });
  if (aberto) return res.status(409).json({ error: "Já existe um caixa aberto para este funcionário." });

  const caixa = await prisma.caixa.create({
    data: { funcionarioId: funcionario.id, valorInicial: parsed.data.valorInicial },
  });
  res.status(201).json(caixa);
});

caixaRouter.post("/:id/fechar", async (req, res) => {
  const schema = z.object({ valorFinal: z.number().min(0) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const caixa = await prisma.caixa.update({
    where: { id: Number(req.params.id) },
    data: { valorFinal: parsed.data.valorFinal, dataFechamento: new Date(), status: "fechado" },
  });
  res.json(caixa);
});

caixaRouter.get("/", async (_req, res) => {
  const caixas = await prisma.caixa.findMany({
    include: { funcionario: { include: { usuario: true } } },
    orderBy: { dataAbertura: "desc" },
  });
  res.json(caixas);
});
