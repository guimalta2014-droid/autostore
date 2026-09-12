import React, { useMemo, useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, Alert, TextInput, ScrollView, Platform } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { apiFetch, ApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

const FORMAS_PAGAMENTO = [
  { id: "pix", label: "Pix" },
  { id: "cartao_credito", label: "Cartão de Crédito" },
  { id: "cartao_debito", label: "Cartão de Débito" },
] as const;

type Forma = (typeof FORMAS_PAGAMENTO)[number]["id"];

function gerarPixCopiaECola(valor: number) {
  // Payload fake apenas para simulação visual — não é um Pix real (sem PSP integrado).
  const txid = Math.random().toString(36).slice(2, 10).toUpperCase();
  return `00020126580014BR.GOV.BCB.PIX0136autostore-demo-${txid}5204000053039865406${valor.toFixed(2)}5802BR5913AutoStore Loja6009SAO PAULO62070503***6304${txid.slice(0, 4)}`;
}

function formatarNumeroCartao(v: string) {
  const digits = v.replace(/\D/g, "").slice(0, 16);
  return digits.replace(/(.{4})/g, "$1 ").trim();
}

function formatarValidade(v: string) {
  const digits = v.replace(/\D/g, "").slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

export default function CheckoutScreen({ navigation }: any) {
  const { token } = useAuth();
  const { itens, total, limparCarrinho } = useCart();
  const [forma, setForma] = useState<Forma>("pix");
  const [loading, setLoading] = useState(false);

  const [pixGerado, setPixGerado] = useState(false);
  const pixCodigo = useMemo(() => gerarPixCopiaECola(total), [total, pixGerado]);

  const [numeroCartao, setNumeroCartao] = useState("");
  const [nomeCartao, setNomeCartao] = useState("");
  const [validade, setValidade] = useState("");
  const [cvv, setCvv] = useState("");

  function selecionarForma(novaForma: Forma) {
    setForma(novaForma);
    setPixGerado(false);
  }

  const cartaoValido =
    numeroCartao.replace(/\D/g, "").length >= 13 &&
    nomeCartao.trim().length >= 3 &&
    /^\d{2}\/\d{2}$/.test(validade) &&
    cvv.length >= 3;

  const podeConfirmar = forma === "pix" ? pixGerado : cartaoValido;

  async function finalizar() {
    setLoading(true);
    try {
      const venda = await apiFetch("/vendas/checkout", {
        method: "POST",
        token,
        body: JSON.stringify({
          itens: itens.map((i) => ({ produtoId: i.produto.id, quantidade: i.quantidade })),
          formaPagamento: forma,
        }),
      });
      limparCarrinho();
      navigation.replace("Comprovante", { venda });
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : "Não foi possível concluir a compra.";
      Alert.alert("Falha no pagamento", msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 24 }} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Forma de pagamento</Text>
      {FORMAS_PAGAMENTO.map((f) => (
        <TouchableOpacity key={f.id} style={[styles.opcao, forma === f.id && styles.opcaoSelecionada]} onPress={() => selecionarForma(f.id)}>
          <Text style={[styles.opcaoText, forma === f.id && styles.opcaoTextSelecionada]}>{f.label}</Text>
        </TouchableOpacity>
      ))}

      {forma === "pix" && (
        <View style={styles.pixBox}>
          {!pixGerado ? (
            <TouchableOpacity style={styles.buttonSecondary} onPress={() => setPixGerado(true)}>
              <Text style={styles.buttonSecondaryText}>Gerar código Pix</Text>
            </TouchableOpacity>
          ) : (
            <View style={{ alignItems: "center" }}>
              <View style={styles.qrFrame}>
                <QRCode value={pixCodigo} size={180} />
              </View>
              <Text style={styles.pixHint}>Escaneie com o app do seu banco ou copie o código abaixo</Text>
              <View style={styles.pixCodeBox}>
                <Text style={styles.pixCodeText} numberOfLines={2}>
                  {pixCodigo}
                </Text>
              </View>
              <Text style={styles.pixAguardando}>Aguardando confirmação do pagamento…</Text>
            </View>
          )}
        </View>
      )}

      {(forma === "cartao_credito" || forma === "cartao_debito") && (
        <View style={styles.cardBox}>
          <Text style={styles.cardLabel}>Número do cartão</Text>
          <TextInput
            style={styles.input}
            placeholder="0000 0000 0000 0000"
            keyboardType="number-pad"
            value={numeroCartao}
            onChangeText={(v) => setNumeroCartao(formatarNumeroCartao(v))}
            maxLength={19}
          />
          <Text style={styles.cardLabel}>Nome impresso no cartão</Text>
          <TextInput
            style={styles.input}
            placeholder="Nome como está no cartão"
            autoCapitalize="characters"
            value={nomeCartao}
            onChangeText={setNomeCartao}
          />
          <View style={{ flexDirection: "row", gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardLabel}>Validade</Text>
              <TextInput
                style={styles.input}
                placeholder="MM/AA"
                keyboardType="number-pad"
                value={validade}
                onChangeText={(v) => setValidade(formatarValidade(v))}
                maxLength={5}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardLabel}>CVV</Text>
              <TextInput
                style={styles.input}
                placeholder="123"
                keyboardType="number-pad"
                secureTextEntry
                value={cvv}
                onChangeText={(v) => setCvv(v.replace(/\D/g, "").slice(0, 4))}
                maxLength={4}
              />
            </View>
          </View>
        </View>
      )}

      <View style={styles.resumo}>
        <Text style={styles.resumoLabel}>Total a pagar</Text>
        <Text style={styles.resumoValor}>R$ {total.toFixed(2)}</Text>
      </View>

      <TouchableOpacity style={[styles.button, !podeConfirmar && styles.buttonDisabled]} onPress={finalizar} disabled={loading || !podeConfirmar}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Confirmar pagamento</Text>}
      </TouchableOpacity>
      <Text style={styles.aviso}>Pagamento processado via integração simulada com o serviço externo (RF7 / UC06).</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  title: { fontSize: 18, fontWeight: "700", marginBottom: 16 },
  opcao: { borderWidth: 1, borderColor: "#ddd", borderRadius: 8, padding: 16, marginBottom: 10 },
  opcaoSelecionada: { borderColor: "#1d6f42", backgroundColor: "#eaf5ee" },
  opcaoText: { fontSize: 16 },
  opcaoTextSelecionada: { color: "#1d6f42", fontWeight: "700" },
  pixBox: { marginTop: 8, alignItems: "center" },
  buttonSecondary: { borderWidth: 1, borderColor: "#1d6f42", borderRadius: 8, paddingVertical: 14, paddingHorizontal: 24, width: "100%", alignItems: "center" },
  buttonSecondaryText: { color: "#1d6f42", fontWeight: "700" },
  qrFrame: { padding: 16, borderWidth: 1, borderColor: "#eee", borderRadius: 12, marginTop: 8 },
  pixHint: { color: "#666", fontSize: 13, marginTop: 12, textAlign: "center" },
  pixCodeBox: { backgroundColor: "#f5f5f5", borderRadius: 8, padding: 12, marginTop: 10, width: "100%" },
  pixCodeText: { fontSize: 11, color: "#444", fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }) },
  pixAguardando: { color: "#1d6f42", fontWeight: "600", marginTop: 14, fontSize: 13 },
  cardBox: { marginTop: 8 },
  cardLabel: { fontSize: 13, color: "#666", marginBottom: 4, marginTop: 10 },
  input: { borderWidth: 1, borderColor: "#ddd", borderRadius: 8, padding: 12, fontSize: 16 },
  resumo: { marginTop: 24, marginBottom: 24, alignItems: "center" },
  resumoLabel: { color: "#666" },
  resumoValor: { fontSize: 32, fontWeight: "800", color: "#1d6f42" },
  button: { backgroundColor: "#1d6f42", padding: 16, borderRadius: 8, alignItems: "center" },
  buttonDisabled: { backgroundColor: "#a9c9b8" },
  buttonText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  aviso: { fontSize: 12, color: "#999", textAlign: "center", marginTop: 16, marginBottom: 24 },
});
