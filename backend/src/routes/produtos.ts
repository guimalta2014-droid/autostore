import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { AuthedRequest, requireAuth, requireRole } from "../lib/auth";

export const produtosRouter = Router();

produtosRouter.get("/", async (req, res) => {
  const { categoria, q } = req.query;
  const produtos = await prisma.produto.findMany({
    where: {
      ...(categoria ? { categoria: String(categoria) } : {}),
      ...(q
        ? { nome: { contains: String(q) } }
        : {}),
    },
    include: { fornecedor: true },
    orderBy: { nome: "asc" },
  });
  res.json(produtos);
});

produtosRouter.get("/codigo/:codigoBarras", async (req, res) => {
  const produto = await prisma.produto.findUnique({
    where: { codigoBarras: req.params.codigoBarras },
  });
  if (!produto) return res.status(404).json({ error: "Produto não encontrado." });
  res.json(produto);
});

produtosRouter.get("/baixo-estoque", requireAuth, requireRole("operador", "repositor", "administrador"), async (_req, res) => {
  const produtos = await prisma.produto.findMany();
  const baixos = produtos.filter((p) => p.estoqueAtual <= p.estoqueMinimo);
  res.json(baixos);
});

const receberEstoqueSchema = z.object({ quantidade: z.number().int().positive() });

// RF33-RF35: repositor confirma o recebimento de mercadoria do fornecedor, dando entrada no estoque.
produtosRouter.post("/:id/receber-estoque", requireAuth, requireRole("repositor", "administrador"), async (req, res) => {
  const parsed = receberEstoqueSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const produto = await prisma.produto.update({
    where: { id: Number(req.params.id) },
    data: { estoqueAtual: { increment: parsed.data.quantidade } },
  });
  res.json(produto);
});

const produtoSchema = z.object({
  nome: z.string().min(1),
  codigoBarras: z.string().min(1),
  categoria: z.string().optional(),
  preco: z.number().positive(),
  estoqueAtual: z.number().int().min(0).default(0),
  estoqueMinimo: z.number().int().min(0).default(0),
  unidadeMedida: z.string().default("un"),
  ncm: z.string().optional(),
  cest: z.string().optional(),
  fornecedorId: z.number().int().optional(),
  imagemUrl: z.string().optional(),
});

produtosRouter.post("/", requireAuth, requireRole("repositor", "administrador"), async (req, res) => {
  const parsed = produtoSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const existente = await prisma.produto.findUnique({ where: { codigoBarras: parsed.data.codigoBarras } });
  if (existente) return res.status(409).json({ error: "Código de barras já cadastrado." });

  const produto = await prisma.produto.create({ data: parsed.data });
  res.status(201).json(produto);
});

produtosRouter.put("/:id", requireAuth, requireRole("administrador"), async (req, res) => {
  const parsed = produtoSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const produto = await prisma.produto.update({
    where: { id: Number(req.params.id) },
    data: parsed.data,
  });
  res.json(produto);
});

produtosRouter.delete("/:id", requireAuth, requireRole("administrador"), async (req, res) => {
  await prisma.produto.delete({ where: { id: Number(req.params.id) } });
  res.status(204).send();
});
