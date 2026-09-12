import { Platform } from "react-native";

// Android emulator acessa o host via 10.0.2.2; iOS simulator e web usam localhost.
// Em dispositivo físico, troque pelo IP da sua máquina na rede local (ex: 192.168.0.10).
const HOST = Platform.OS === "android" ? "10.0.2.2" : "localhost";
export const API_URL = `http://${HOST}:3333`;

export class ApiError extends Error {}

export async function apiFetch(path: string, options: RequestInit & { token?: string | null } = {}) {
  const { token, headers, ...rest } = options;
  const res = await fetch(`${API_URL}${path}`, {
    ...rest,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const message = data?.error ? JSON.stringify(data.error) : "Erro na requisição";
    throw new ApiError(message);
  }
  return data;
}
