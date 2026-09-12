import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRole } from "../lib/auth";

export const funcionariosRouter = Router();

funcionariosRouter.use(requireAuth, requireRole("administrador"));

funcionariosRouter.get("/", async (_req, res) => {
  const funcionarios = await prisma.funcionario.findMany({ include: { usuario: true } });
  res.json(funcionarios);
});

const schema = z.object({
  nome: z.string().min(2),
  email: z.string().email(),
  senha: z.string().min(6),
  cargo: z.string().min(1),
  perfil: z.enum(["operador", "repositor"]).default("operador"),
});

funcionariosRouter.post("/", async (req, res) => {
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const { nome, email, senha, cargo, perfil } = parsed.data;

  const existente = await prisma.usuario.findUnique({ where: { email } });
  if (existente) return res.status(409).json({ error: "E-mail já cadastrado." });

  const senhaHash = await bcrypt.hash(senha, 10);
  const usuario = await prisma.usuario.create({
    data: {
      nome,
      email,
      senha: senhaHash,
      perfil,
      funcionario: { create: { cargo, status: "ativo" } },
    },
    include: { funcionario: true },
  });
  res.status(201).json(usuario);
});

funcionariosRouter.put("/:id/status", async (req, res) => {
  const schema2 = z.object({ status: z.enum(["ativo", "inativo"]) });
  const parsed = schema2.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  res.json(await prisma.funcionario.update({ where: { id: Number(req.params.id) }, data: parsed.data }));
});
