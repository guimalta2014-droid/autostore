import { Router } from "express";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRole } from "../lib/auth";

export const relatoriosRouter = Router();

relatoriosRouter.use(requireAuth, requireRole("administrador", "operador"));

// RF26 – Faturamento diário
relatoriosRouter.get("/faturamento-diario", async (_req, res) => {
  const vendas = await prisma.venda.findMany({ where: { status: "concluida" } });
  const porDia = new Map<string, number>();
  for (const v of vendas) {
    const dia = v.dataVenda.toISOString().slice(0, 10);
    porDia.set(dia, (porDia.get(dia) || 0) + v.valorTotal);
  }
  res.json(
    Array.from(porDia.entries())
      .map(([dia, total]) => ({ dia, total }))
      .sort((a, b) => a.dia.localeCompare(b.dia))
  );
});

// RF27 – Ticket médio
relatoriosRouter.get("/ticket-medio", async (_req, res) => {
  const vendas = await prisma.venda.findMany({ where: { status: "concluida" } });
  const total = vendas.reduce((s, v) => s + v.valorTotal, 0);
  const ticketMedio = vendas.length ? total / vendas.length : 0;
  res.json({ ticketMedio, totalVendas: vendas.length, faturamentoTotal: total });
});

// RF28 – Produtos mais vendidos
relatoriosRouter.get("/mais-vendidos", async (_req, res) => {
  const itens = await prisma.itemVenda.findMany({ include: { produto: true } });
  const porProduto = new Map<number, { produto: string; quantidade: number }>();
  for (const item of itens) {
    const atual = porProduto.get(item.produtoId) || { produto: item.produto.nome, quantidade: 0 };
    atual.quantidade += item.quantidade;
    porProduto.set(item.produtoId, atual);
  }
  res.json(Array.from(porProduto.values()).sort((a, b) => b.quantidade - a.quantidade).slice(0, 10));
});

// RF29 – Lucro estimado (assume custo = 60% do preço, já que não há campo de custo no modelo)
relatoriosRouter.get("/lucro-estimado", async (_req, res) => {
  const itens = await prisma.itemVenda.findMany();
  const receita = itens.reduce((s, i) => s + i.subtotal, 0);
  const custoEstimado = receita * 0.6;
  res.json({ receita, custoEstimado, lucroEstimado: receita - custoEstimado });
});

// RF30 – Produtos com baixo giro (poucas vendas)
relatoriosRouter.get("/baixo-giro", async (_req, res) => {
  const produtos = await prisma.produto.findMany({ include: { itensVenda: true } });
  const baixoGiro = produtos
    .map((p) => ({
      id: p.id,
      nome: p.nome,
      totalVendido: p.itensVenda.reduce((s, i) => s + i.quantidade, 0),
    }))
    .filter((p) => p.totalVendido <= 2)
    .sort((a, b) => a.totalVendido - b.totalVendido);
  res.json(baixoGiro);
});
