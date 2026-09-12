import React from "react";
import { View, Text, FlatList, TouchableOpacity, StyleSheet } from "react-native";

export default function ComprovanteScreen({ route, navigation }: any) {
  const { venda } = route.params;

  return (
    <View style={styles.container}>
      <View style={styles.selo}>
        <Text style={styles.seloIcon}>✓</Text>
      </View>
      <Text style={styles.title}>Compra concluída!</Text>
      <Text style={styles.subtitle}>Venda #{venda.id}</Text>

      <FlatList
        style={{ width: "100%", marginTop: 24 }}
        data={venda.itens}
        keyExtractor={(i: any) => String(i.id)}
        renderItem={({ item }: any) => (
          <View style={styles.linha}>
            <Text>{item.quantidade}x {item.produto.nome}</Text>
            <Text>R$ {item.subtotal.toFixed(2)}</Text>
          </View>
        )}
      />

      <View style={styles.totalRow}>
        <Text style={styles.totalLabel}>Total pago</Text>
        <Text style={styles.totalValue}>R$ {venda.valorTotal.toFixed(2)}</Text>
      </View>
      <Text style={styles.pagamento}>Pago via {venda.pagamentos[0]?.formaPagamento}</Text>

      <TouchableOpacity style={styles.button} onPress={() => navigation.navigate("Scanner")}>
        <Text style={styles.buttonText}>Nova compra</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, backgroundColor: "#fff", alignItems: "center" },
  selo: { width: 72, height: 72, borderRadius: 36, backgroundColor: "#1d6f42", justifyContent: "center", alignItems: "center", marginTop: 24 },
  seloIcon: { color: "#fff", fontSize: 36, fontWeight: "800" },
  title: { fontSize: 22, fontWeight: "800", marginTop: 16 },
  subtitle: { color: "#666", marginTop: 4 },
  linha: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 8, borderBottomWidth: 1, borderColor: "#eee", width: "100%" },
  totalRow: { flexDirection: "row", justifyContent: "space-between", width: "100%", marginTop: 16 },
  totalLabel: { fontSize: 16, color: "#666" },
  totalValue: { fontSize: 20, fontWeight: "800", color: "#1d6f42" },
  pagamento: { color: "#999", marginTop: 4, marginBottom: 32 },
  button: { backgroundColor: "#1d6f42", padding: 16, borderRadius: 8, alignItems: "center", width: "100%" },
  buttonText: { color: "#fff", fontWeight: "700", fontSize: 16 },
});
