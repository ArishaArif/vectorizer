
export type AuthUser = {
  id: number;
  name: string;
  email: string;
  created_at: string;
  is_verified: boolean;
};

export type AuthResponse = {
  access_token: string;
  token_type: string;
  user: AuthUser;
};

export type RegistrationResponse = {
  message: string;
};

const TOKEN_KEY = "vector_ai_token";

async function authRequest<T>(
  endpoint: string,
  data: Record<string, string>,
): Promise<T> {
  const response = await fetch(`/api/auth/${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.detail || "Authentication failed.");
  }

  return result as T;
}

export function register(
  name: string,
  email: string,
  password: string,
): Promise<RegistrationResponse> {
  return authRequest<RegistrationResponse>("register", {
    name,
    email,
    password,
  });
}

export async function verifyEmail(token: string): Promise<{ message: string }> {
  return authRequest<{ message: string }>("verify-email", { token });
}

export async function resendVerification(
  email: string,
): Promise<{ message: string }> {
  return authRequest<{ message: string }>("resend-verification", {
    email,
  });
}

export async function login(
  email: string,
  password: string,
): Promise<AuthResponse> {
  const result = await authRequest<AuthResponse>("login", {
    email,
    password,
  });

  sessionStorage.setItem(TOKEN_KEY, result.access_token);
  return result;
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
