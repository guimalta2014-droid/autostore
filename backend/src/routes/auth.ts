import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { AuthedRequest, requireAuth, signToken } from "../lib/auth";

export const authRouter = Router();

const cadastroSchema = z.object({
  nome: z.string().min(2),
  email: z.string().email(),
  senha: z.string().min(6),
  perfil: z.enum(["cliente", "operador", "repositor", "administrador"]).default("cliente"),
  cpf: z.string().optional(),
  telefone: z.string().optional(),
  cargo: z.string().optional(),
});

authRouter.post("/cadastro", async (req, res) => {
  const parsed = cadastroSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }
  const { nome, email, senha, perfil, cpf, telefone, cargo } = parsed.data;

  const existente = await prisma.usuario.findUnique({ where: { email } });
  if (existente) {
    return res.status(409).json({ error: "E-mail já cadastrado." });
  }

  const senhaHash = await bcrypt.hash(senha, 10);

  const usuario = await prisma.usuario.create({
    data: {
      nome,
      email,
      senha: senhaHash,
      perfil,
      ...(perfil === "cliente"
        ? { cliente: { create: { cpf, telefone } } }
        : { funcionario: { create: { cargo: cargo || "Operador", status: "ativo" } } }),
    },
  });

  const token = signToken({ id: usuario.id, perfil: usuario.perfil as any, nome: usuario.nome });
  res.status(201).json({ token, usuario: { id: usuario.id, nome: usuario.nome, perfil: usuario.perfil } });
});

const loginSchema = z.object({
  email: z.string().email(),
  senha: z.string(),
});

authRouter.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }
  const { email, senha } = parsed.data;

  const usuario = await prisma.usuario.findUnique({ where: { email } });
  if (!usuario) {
    return res.status(401).json({ error: "Credenciais inválidas." });
  }
  const ok = await bcrypt.compare(senha, usuario.senha);
  if (!ok) {
    return res.status(401).json({ error: "Credenciais inválidas." });
  }

  const token = signToken({ id: usuario.id, perfil: usuario.perfil as any, nome: usuario.nome });
  res.json({ token, usuario: { id: usuario.id, nome: usuario.nome, perfil: usuario.perfil } });
});

authRouter.get("/me", requireAuth, async (req: AuthedRequest, res) => {
  const usuario = await prisma.usuario.findUnique({
    where: { id: req.user!.id },
    include: { funcionario: true, cliente: true },
  });
  if (!usuario) return res.status(404).json({ error: "Usuário não encontrado." });
  res.json({
    id: usuario.id,
    nome: usuario.nome,
    email: usuario.email,
    perfil: usuario.perfil,
    funcionarioId: usuario.funcionario?.id ?? null,
    clienteId: usuario.cliente?.id ?? null,
  });
});
