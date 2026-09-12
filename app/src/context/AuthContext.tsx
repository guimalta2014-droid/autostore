import React, { createContext, useContext, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiFetch } from "../api/client";

export interface Usuario {
  id: number;
  nome: string;
  perfil: "cliente" | "operador" | "administrador";
}

interface AuthContextValue {
  token: string | null;
  usuario: Usuario | null;
  loading: boolean;
  login: (email: string, senha: string) => Promise<void>;
  cadastrar: (nome: string, email: string, senha: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const storedToken = await AsyncStorage.getItem("token");
      const storedUsuario = await AsyncStorage.getItem("usuario");
      if (storedToken && storedUsuario) {
        setToken(storedToken);
        setUsuario(JSON.parse(storedUsuario));
      }
      setLoading(false);
    })();
  }, []);

  async function persist(t: string, u: Usuario) {
    setToken(t);
    setUsuario(u);
    await AsyncStorage.setItem("token", t);
    await AsyncStorage.setItem("usuario", JSON.stringify(u));
  }

  async function login(email: string, senha: string) {
    const data = await apiFetch("/auth/login", { method: "POST", body: JSON.stringify({ email, senha }) });
    await persist(data.token, data.usuario);
  }

  async function cadastrar(nome: string, email: string, senha: string) {
    const data = await apiFetch("/auth/cadastro", {
      method: "POST",
      body: JSON.stringify({ nome, email, senha, perfil: "cliente" }),
    });
    await persist(data.token, data.usuario);
  }

  async function logout() {
    setToken(null);
    setUsuario(null);
    await AsyncStorage.multiRemove(["token", "usuario"]);
  }

  return (
    <AuthContext.Provider value={{ token, usuario, loading, login, cadastrar, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth deve ser usado dentro de AuthProvider");
  return ctx;
}
