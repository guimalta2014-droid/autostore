import React from "react";
import { StatusBar } from "expo-status-bar";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { ActivityIndicator, View } from "react-native";

import { AuthProvider, useAuth } from "./src/context/AuthContext";
import { CartProvider } from "./src/context/CartContext";

import LoginScreen from "./src/screens/LoginScreen";
import CadastroScreen from "./src/screens/CadastroScreen";
import ScannerScreen from "./src/screens/ScannerScreen";
import CarrinhoScreen from "./src/screens/CarrinhoScreen";
import CheckoutScreen from "./src/screens/CheckoutScreen";
import ComprovanteScreen from "./src/screens/ComprovanteScreen";

const Stack = createNativeStackNavigator();

function AppNavigator() {
  const { token, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="#1d6f42" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerStyle: { backgroundColor: "#1d6f42" }, headerTintColor: "#fff" }}>
        {!token ? (
          <>
            <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
            <Stack.Screen name="Cadastro" component={CadastroScreen} options={{ title: "Criar conta" }} />
          </>
        ) : (
          <>
            <Stack.Screen name="Scanner" component={ScannerScreen} options={{ title: "AutoStore" }} />
            <Stack.Screen name="Carrinho" component={CarrinhoScreen} options={{ title: "Meu carrinho" }} />
            <Stack.Screen name="Checkout" component={CheckoutScreen} options={{ title: "Pagamento" }} />
            <Stack.Screen name="Comprovante" component={ComprovanteScreen} options={{ title: "Comprovante", headerBackVisible: false }} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <AppNavigator />
        <StatusBar style="auto" />
      </CartProvider>
    </AuthProvider>
  );
}
