import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma";

async function main() {
  const senhaPadrao = await bcrypt.hash("123456", 10);

  const fornecedor = await prisma.fornecedor.create({
    data: {
      nome: "Distribuidora Central Ltda",
      cnpj: "12.345.678/0001-90",
      telefone: "(11) 4002-8922",
      email: "contato@distribuidoracentral.com.br",
      endereco: "Av. Industrial, 1000 - Jundiaí/SP",
    },
  });

  await prisma.usuario.create({
    data: {
      nome: "Ana Cliente",
      email: "cliente@autostore.com",
      senha: senhaPadrao,
      perfil: "cliente",
      cliente: { create: { cpf: "111.222.333-44", telefone: "(11) 99999-0001" } },
    },
  });

  await prisma.usuario.create({
    data: {
      nome: "Bruno Operador",
      email: "operador@autostore.com",
      senha: senhaPadrao,
      perfil: "operador",
      funcionario: { create: { cargo: "Operador de Caixa", status: "ativo" } },
    },
  });

  await prisma.usuario.create({
    data: {
      nome: "Carla Administradora",
      email: "admin@autostore.com",
      senha: senhaPadrao,
      perfil: "administrador",
      funcionario: { create: { cargo: "Gerente", status: "ativo" } },
    },
  });

  const produtos = [
    { nome: "Arroz Branco 5kg", codigoBarras: "7891000100103", categoria: "Mercearia", preco: 24.9, estoqueAtual: 50, estoqueMinimo: 10, unidadeMedida: "un" },
    { nome: "Feijão Carioca 1kg", codigoBarras: "7891000100202", categoria: "Mercearia", preco: 8.5, estoqueAtual: 40, estoqueMinimo: 8, unidadeMedida: "un" },
    { nome: "Leite Integral 1L", codigoBarras: "7891000100301", categoria: "Laticínios", preco: 5.29, estoqueAtual: 60, estoqueMinimo: 15, unidadeMedida: "un" },
    { nome: "Refrigerante Cola 2L", codigoBarras: "7891000100400", categoria: "Bebidas", preco: 9.99, estoqueAtual: 30, estoqueMinimo: 10, unidadeMedida: "un" },
    { nome: "Pão de Forma", codigoBarras: "7891000100509", categoria: "Padaria", preco: 7.8, estoqueAtual: 25, estoqueMinimo: 5, unidadeMedida: "un" },
    { nome: "Café Torrado 500g", codigoBarras: "7891000100608", categoria: "Mercearia", preco: 14.5, estoqueAtual: 3, estoqueMinimo: 10, unidadeMedida: "un" },
    { nome: "Sabonete", codigoBarras: "7891000100707", categoria: "Higiene", preco: 2.99, estoqueAtual: 100, estoqueMinimo: 20, unidadeMedida: "un" },
    { nome: "Detergente 500ml", codigoBarras: "7891000100806", categoria: "Limpeza", preco: 3.49, estoqueAtual: 45, estoqueMinimo: 10, unidadeMedida: "un" },
  ];

  for (const p of produtos) {
    await prisma.produto.create({ data: { ...p, fornecedorId: fornecedor.id } });
  }

  console.log("Seed concluído com sucesso.");
  console.log("Usuários de teste (senha para todos: 123456):");
  console.log(" - cliente@autostore.com");
  console.log(" - operador@autostore.com");
  console.log(" - admin@autostore.com");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
