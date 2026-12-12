
export type AuthUser = {
  id: number;
  name: string;
  email: string;
  created_at: string;
};

export type AuthResponse = {
  access_token: string;
  token_type: string;
  user: AuthUser;
};

const TOKEN_KEY = "vector_ai_token";

async function authRequest(
  endpoint: string,
  data: Record<string, string>,
): Promise<AuthResponse> {
  const response = await fetch(`/api/auth/${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.detail || "Authentication failed.");
  }

  sessionStorage.setItem(TOKEN_KEY, result.access_token);
  return result;
}

export function register(
  name: string,
  email: string,
  password: string,
): Promise<AuthResponse> {
  return authRequest("register", { name, email, password });
}

export function login(
  email: string,
  password: string,
): Promise<AuthResponse> {
  return authRequest("login", { email, password });
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const token = sessionStorage.getItem(TOKEN_KEY);
  if (!token) return null;

  const response = await fetch("/api/auth/me", {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) {
    sessionStorage.removeItem(TOKEN_KEY);
    return null;
  }

  return response.json();
}

export function logout(): void {
  sessionStorage.removeItem(TOKEN_KEY);
}
