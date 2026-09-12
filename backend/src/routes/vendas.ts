import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { AuthedRequest, requireAuth, requireRole } from "../lib/auth";

export const vendasRouter = Router();

const itemSchema = z.object({
  produtoId: z.number().int(),
  quantidade: z.number().int().positive(),
});

const checkoutSchema = z.object({
  itens: z.array(itemSchema).min(1),
  formaPagamento: z.enum(["pix", "cartao_credito", "cartao_debito"]),
  funcionarioId: z.number().int().optional(), // presente em venda manual (RF4)
});

// RF8 (baixa automática) + RD3 (venda só é concluída após confirmação do pagamento)
// Pagamento é mockado (aprovação simulada) já que não há gateway real integrado.
vendasRouter.post("/checkout", requireAuth, async (req: AuthedRequest, res) => {
  const parsed = checkoutSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const { itens, formaPagamento, funcionarioId } = parsed.data;

  try {
    const resultado = await prisma.$transaction(async (tx) => {
      let valorTotal = 0;
      const itensParaCriar: { produtoId: number; quantidade: number; precoUnitario: number; subtotal: number }[] = [];

      for (const item of itens) {
        const produto = await tx.produto.findUnique({ where: { id: item.produtoId } });
        if (!produto) throw new Error(`Produto ${item.produtoId} não encontrado.`);
        if (produto.estoqueAtual < item.quantidade) {
          throw new Error(`Estoque insuficiente para "${produto.nome}". Disponível: ${produto.estoqueAtual}.`);
        }
        const subtotal = produto.preco * item.quantidade;
        valorTotal += subtotal;
        itensParaCriar.push({
          produtoId: produto.id,
          quantidade: item.quantidade,
          precoUnitario: produto.preco,
          subtotal,
        });
      }

      let clienteId: number | undefined;
      if (req.user!.perfil === "cliente") {
        const cliente = await tx.cliente.findUnique({ where: { usuarioId: req.user!.id } });
        clienteId = cliente?.id;
      }

      const venda = await tx.venda.create({
        data: {
          clienteId,
          funcionarioId,
          valorTotal,
          status: "pendente",
          itens: { create: itensParaCriar },
        },
        include: { itens: true },
      });

      // Simulação de gateway de pagamento (RF7 / UC06) — aprovação automática.
      const pagamento = await tx.pagamento.create({
        data: {
          vendaId: venda.id,
          formaPagamento,
          valor: valorTotal,
          status: "aprovado",
          dataPagamento: new Date(),
        },
      });

      // RD3: só confirma a venda e dá baixa no estoque após pagamento aprovado.
      for (const item of itensParaCriar) {
        await tx.produto.update({
          where: { id: item.produtoId },
          data: { estoqueAtual: { decrement: item.quantidade } },
        });
      }

      const vendaConcluida = await tx.venda.update({
        where: { id: venda.id },
        data: { status: "concluida" },
        include: { itens: { include: { produto: true } }, pagamentos: true },
      });

      return vendaConcluida;
    });

    res.status(201).json(resultado);
  } catch (err: any) {
    res.status(400).json({ error: err.message || "Falha ao processar a venda." });
  }
});

vendasRouter.get("/", requireAuth, requireRole("operador", "administrador"), async (_req, res) => {
  const vendas = await prisma.venda.findMany({
    include: { itens: { include: { produto: true } }, pagamentos: true },
    orderBy: { dataVenda: "desc" },
    take: 100,
  });
  res.json(vendas);
});

vendasRouter.get("/minhas", requireAuth, async (req: AuthedRequest, res) => {
  const cliente = await prisma.cliente.findUnique({ where: { usuarioId: req.user!.id } });
  if (!cliente) return res.json([]);
  const vendas = await prisma.venda.findMany({
    where: { clienteId: cliente.id },
    include: { itens: { include: { produto: true } }, pagamentos: true },
    orderBy: { dataVenda: "desc" },
  });
  res.json(vendas);
});
