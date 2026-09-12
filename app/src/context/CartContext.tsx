import React, { createContext, useContext, useMemo, useState } from "react";

export interface Produto {
  id: number;
  nome: string;
  codigoBarras: string;
  preco: number;
  categoria?: string | null;
  estoqueAtual: number;
}

export interface CartItem {
  produto: Produto;
  quantidade: number;
}

interface CartContextValue {
  itens: CartItem[];
  total: number;
  addProduto: (produto: Produto) => boolean;
  alterarQuantidade: (produtoId: number, delta: number) => boolean;
  removerItem: (produtoId: number) => void;
  limparCarrinho: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [itens, setItens] = useState<CartItem[]>([]);

  function addProduto(produto: Produto): boolean {
    const existente = itens.find((i) => i.produto.id === produto.id);
    const quantidadeDesejada = (existente?.quantidade || 0) + 1;
    if (quantidadeDesejada > produto.estoqueAtual) return false;

    setItens((prev) => {
      const existente = prev.find((i) => i.produto.id === produto.id);
      if (existente) {
        return prev.map((i) => (i.produto.id === produto.id ? { ...i, quantidade: i.quantidade + 1 } : i));
      }
      return [...prev, { produto, quantidade: 1 }];
    });
    return true;
  }

  function alterarQuantidade(produtoId: number, delta: number): boolean {
    const item = itens.find((i) => i.produto.id === produtoId);
    if (delta > 0 && item && item.quantidade + delta > item.produto.estoqueAtual) return false;

    setItens((prev) =>
      prev
        .map((i) => (i.produto.id === produtoId ? { ...i, quantidade: i.quantidade + delta } : i))
        .filter((i) => i.quantidade > 0)
    );
    return true;
  }

  function removerItem(produtoId: number) {
    setItens((prev) => prev.filter((i) => i.produto.id !== produtoId));
  }

  function limparCarrinho() {
    setItens([]);
  }

  const total = useMemo(() => itens.reduce((s, i) => s + i.produto.preco * i.quantidade, 0), [itens]);

  return (
    <CartContext.Provider value={{ itens, total, addProduto, alterarQuantidade, removerItem, limparCarrinho }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart deve ser usado dentro de CartProvider");
  return ctx;
}
