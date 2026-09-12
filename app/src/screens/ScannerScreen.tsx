import React, { useRef, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Alert, Modal, TextInput, KeyboardAvoidingView, Platform } from "react-native";
import { CameraView, useCameraPermissions, BarcodeScanningResult } from "expo-camera";
import { apiFetch, ApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

export default function ScannerScreen({ navigation }: any) {
  const { token } = useAuth();
  const { addProduto, itens } = useCart();
  const [permission, requestPermission] = useCameraPermissions();
  const [loading, setLoading] = useState(false);
  const [manualVisible, setManualVisible] = useState(false);
  const [codigoManual, setCodigoManual] = useState("");
  const lockRef = useRef(false);

  async function buscarProduto(codigo: string) {
    try {
      const produto = await apiFetch(`/produtos/codigo/${codigo}`, { token });
      const adicionado = addProduto(produto);
      if (adicionado) {
        Alert.alert("Produto adicionado", `${produto.nome} — R$ ${produto.preco.toFixed(2)}`);
      } else {
        Alert.alert("Estoque insuficiente", `Não há mais unidades disponíveis de "${produto.nome}" (estoque: ${produto.estoqueAtual}).`);
      }
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : "Não foi possível ler este produto.";
      Alert.alert("Produto não encontrado", msg);
    }
  }

  async function handleScan(result: BarcodeScanningResult) {
    if (lockRef.current) return;
    lockRef.current = true;
    setLoading(true);
    await buscarProduto(result.data);
    setLoading(false);
    setTimeout(() => (lockRef.current = false), 1500); // RNF1: evita leituras duplicadas em rajada
  }

  async function handleManualSubmit() {
    const codigo = codigoManual.trim();
    if (!codigo) return;
    setLoading(true);
    await buscarProduto(codigo);
    setLoading(false);
    setCodigoManual("");
    setManualVisible(false);
  }

  const manualModal = (
    <Modal visible={manualVisible} transparent animationType="fade" onRequestClose={() => setManualVisible(false)}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>Digitar código de barras</Text>
          <TextInput
            style={styles.modalInput}
            placeholder="Ex: 7891000100103"
            keyboardType="number-pad"
            value={codigoManual}
            onChangeText={setCodigoManual}
            autoFocus
            onSubmitEditing={handleManualSubmit}
          />
          <View style={styles.modalActions}>
            <TouchableOpacity
              style={[styles.modalButton, styles.modalButtonOutline]}
              onPress={() => {
                setManualVisible(false);
                setCodigoManual("");
              }}
            >
              <Text style={styles.modalButtonOutlineText}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.modalButton, styles.modalButtonPrimary]} onPress={handleManualSubmit} disabled={loading}>
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.modalButtonPrimaryText}>Adicionar</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );

  if (!permission) return <View style={styles.center}><ActivityIndicator /></View>;

  if (!permission.granted) {
    return (
      <View style={styles.center}>
        <Text style={styles.permText}>Precisamos da câmera para escanear produtos (RF5).</Text>
        <TouchableOpacity style={styles.button} onPress={requestPermission}>
          <Text style={styles.buttonText}>Permitir câmera</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.buttonOutline} onPress={() => setManualVisible(true)}>
          <Text style={styles.buttonOutlineText}>Digitar código de barras</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.cartButtonStatic} onPress={() => navigation.navigate("Carrinho")}>
          <Text style={styles.cartButtonText}>Ver carrinho ({itens.length})</Text>
        </TouchableOpacity>
        {manualModal}
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ["ean13", "ean8", "upc_a", "qr"] }}
        onBarcodeScanned={handleScan}
      />
      <View style={styles.overlay}>
        <View style={styles.scanBox} />
        <Text style={styles.hint}>Aponte a câmera para o código de barras ou QR Code</Text>
        {loading && <ActivityIndicator color="#fff" style={{ marginTop: 12 }} />}
      </View>
      <TouchableOpacity style={styles.manualLink} onPress={() => setManualVisible(true)}>
        <Text style={styles.manualLinkText}>Digitar código de barras</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.cartButton} onPress={() => navigation.navigate("Carrinho")}>
        <Text style={styles.cartButtonText}>Ver carrinho ({itens.length})</Text>
      </TouchableOpacity>
      {manualModal}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24 },
  permText: { textAlign: "center", marginBottom: 16, fontSize: 16 },
  button: { backgroundColor: "#1d6f42", padding: 14, borderRadius: 8, marginBottom: 12, minWidth: 220, alignItems: "center" },
  buttonText: { color: "#fff", fontWeight: "700" },
  buttonOutline: { borderWidth: 1, borderColor: "#1d6f42", padding: 14, borderRadius: 8, minWidth: 220, alignItems: "center" },
  buttonOutlineText: { color: "#1d6f42", fontWeight: "700" },
  overlay: { position: "absolute", top: 0, left: 0, right: 0, alignItems: "center", paddingTop: 80 },
  scanBox: { width: 250, height: 150, borderWidth: 3, borderColor: "#fff", borderRadius: 12, opacity: 0.8 },
  hint: { color: "#fff", marginTop: 16, fontSize: 14, backgroundColor: "rgba(0,0,0,0.5)", padding: 8, borderRadius: 6 },
  manualLink: {
    position: "absolute",
    bottom: 100,
    alignSelf: "center",
    backgroundColor: "rgba(0,0,0,0.55)",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
  },
  manualLinkText: { color: "#fff", fontWeight: "600", fontSize: 13 },
  cartButton: {
    position: "absolute",
    bottom: 32,
    alignSelf: "center",
    backgroundColor: "#1d6f42",
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 30,
  },
  cartButtonText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  cartButtonStatic: {
    marginTop: 24,
    backgroundColor: "#1d6f42",
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 30,
    minWidth: 220,
    alignItems: "center",
  },
  modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", alignItems: "center", padding: 24 },
  modalCard: { backgroundColor: "#fff", borderRadius: 12, padding: 20, width: "100%", maxWidth: 340 },
  modalTitle: { fontSize: 16, fontWeight: "700", marginBottom: 12 },
  modalInput: { borderWidth: 1, borderColor: "#ddd", borderRadius: 8, padding: 12, fontSize: 16, marginBottom: 16 },
  modalActions: { flexDirection: "row", gap: 10 },
  modalButton: { flex: 1, padding: 12, borderRadius: 8, alignItems: "center" },
  modalButtonOutline: { borderWidth: 1, borderColor: "#ddd" },
  modalButtonOutlineText: { color: "#333", fontWeight: "600" },
  modalButtonPrimary: { backgroundColor: "#1d6f42" },
  modalButtonPrimaryText: { color: "#fff", fontWeight: "700" },
});
