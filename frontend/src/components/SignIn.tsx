
import { useState } from "react";
import Logo from "./Logo";

type Props = {
  onBack: () => void;
  onSignUp: () => void;
  onContinue: (email: string, password: string) => Promise<void>;
};

export default function SignIn({ onBack, onSignUp, onContinue }: Props) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await onContinue(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#080B12] px-5 text-white">
      <div className="w-full max-w-md">
        <button onClick={onBack} className="mb-10 text-sm text-slate-400 hover:text-white">
          ← Back to home
        </button>

        <div className="mb-9 flex justify-center">
          <Logo size="lg" />
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#101722] p-8">
          <h1 className="text-2xl font-semibold">Welcome back</h1>
          <p className="mt-2 text-sm text-slate-400">Sign in to continue to Vector AI.</p>

          <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
            <div>
              <label className="mb-2 block text-sm text-slate-300">Email address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-slate-700 bg-[#080B12] px-4 py-3 outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-300">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-lg border border-slate-700 bg-[#080B12] px-4 py-3 outline-none focus:border-blue-500"
              />
            </div>

            {error && (
              <p role="alert" className="text-sm text-red-400">{error}</p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-blue-600 py-3 font-medium hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <p className="mt-7 text-center text-sm text-slate-400">
            Don't have an account?{" "}
            <button onClick={onSignUp} className="font-medium text-cyan-400 hover:text-cyan-300">
              Sign up
            </button>
          </p>
        </div>
      </div>
    </main>
  );
}
