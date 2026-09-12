import React from "react";
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Alert } from "react-native";
import { useCart } from "../context/CartContext";

export default function CarrinhoScreen({ navigation }: any) {
  const { itens, total, alterarQuantidade, removerItem } = useCart();

  function handleAumentar(produtoId: number, nome: string, estoqueAtual: number) {
    const ok = alterarQuantidade(produtoId, 1);
    if (!ok) {
      Alert.alert("Estoque insuficiente", `Não há mais unidades disponíveis de "${nome}" (estoque: ${estoqueAtual}).`);
    }
  }

  if (itens.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>Seu carrinho está vazio.</Text>
        <TouchableOpacity style={styles.buttonOutline} onPress={() => navigation.navigate("Scanner")}>
          <Text style={styles.buttonOutlineText}>Escanear produtos</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: "#fff" }}>
      <FlatList
        data={itens}
        keyExtractor={(i) => String(i.produto.id)}
        contentContainerStyle={{ padding: 16 }}
        renderItem={({ item }) => (
          <View style={styles.item}>
            <View style={{ flex: 1 }}>
              <Text style={styles.itemNome}>{item.produto.nome}</Text>
              <Text style={styles.itemPreco}>R$ {item.produto.preco.toFixed(2)} un.</Text>
            </View>
            <View style={styles.qtyControls}>
              <TouchableOpacity onPress={() => alterarQuantidade(item.produto.id, -1)} style={styles.qtyBtn}>
                <Text style={styles.qtyBtnText}>-</Text>
              </TouchableOpacity>
              <Text style={styles.qtyValue}>{item.quantidade}</Text>
              <TouchableOpacity onPress={() => handleAumentar(item.produto.id, item.produto.nome, item.produto.estoqueAtual)} style={styles.qtyBtn}>
                <Text style={styles.qtyBtnText}>+</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity onPress={() => removerItem(item.produto.id)}>
              <Text style={styles.remover}>Remover</Text>
            </TouchableOpacity>
          </View>
        )}
      />
      <View style={styles.footer}>
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.totalValue}>R$ {total.toFixed(2)}</Text>
        </View>
        <TouchableOpacity style={styles.button} onPress={() => navigation.navigate("Scanner")}>
          <Text style={styles.buttonOutlineText2}>+ Adicionar mais produtos</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.buttonPrimary} onPress={() => navigation.navigate("Checkout")}>
          <Text style={styles.buttonText}>Finalizar compra</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, backgroundColor: "#fff" },
  emptyText: { fontSize: 16, color: "#666", marginBottom: 16 },
  item: { flexDirection: "row", alignItems: "center", paddingVertical: 12, borderBottomWidth: 1, borderColor: "#eee" },
  itemNome: { fontSize: 16, fontWeight: "600" },
  itemPreco: { color: "#666", marginTop: 2 },
  qtyControls: { flexDirection: "row", alignItems: "center", marginRight: 12 },
  qtyBtn: { width: 30, height: 30, borderRadius: 15, backgroundColor: "#eee", justifyContent: "center", alignItems: "center" },
  qtyBtnText: { fontSize: 18, fontWeight: "700" },
  qtyValue: { width: 30, textAlign: "center", fontSize: 16 },
  remover: { color: "#c0392b", fontSize: 12 },
  footer: { padding: 16, borderTopWidth: 1, borderColor: "#eee" },
  totalRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 12 },
  totalLabel: { fontSize: 16, color: "#666" },
  totalValue: { fontSize: 22, fontWeight: "800", color: "#1d6f42" },
  button: { padding: 12, alignItems: "center" },
  buttonOutline: { borderWidth: 1, borderColor: "#1d6f42", padding: 14, borderRadius: 8 },
  buttonOutlineText: { color: "#1d6f42", fontWeight: "700" },
  buttonOutlineText2: { color: "#1d6f42", fontWeight: "600" },
  buttonPrimary: { backgroundColor: "#1d6f42", padding: 16, borderRadius: 8, alignItems: "center" },
  buttonText: { color: "#fff", fontWeight: "700", fontSize: 16 },
});
