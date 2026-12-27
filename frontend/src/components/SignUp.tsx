import { useMemo, useState } from "react";
import Logo from "./Logo";

type Props = {
  onBack: () => void;
  onSignIn: () => void;
  onContinue: (
    name: string,
    email: string,
    password: string,
  ) => Promise<void>;
};

const passwordRules = [
  {
    label: "At least 8 characters",
    test: (value: string) => value.length >= 8,
  },
  {
    label: "One uppercase letter (A–Z)",
    test: (value: string) => /[A-Z]/.test(value),
  },
  {
    label: "One lowercase letter (a–z)",
    test: (value: string) => /[a-z]/.test(value),
  },
  {
    label: "One number (0–9)",
    test: (value: string) => /[0-9]/.test(value),
  },
  {
    label: "One special character",
    test: (value: string) => /[^A-Za-z0-9]/.test(value),
  },
];

function isValidEmail(value: string): boolean {
  const email = value.trim();

  if (email.length > 254 || /\s/.test(email)) return false;

  const parts = email.split("@");
  if (parts.length !== 2) return false;

  const [local, domain] = parts;

  if (!local || local.length > 64 || !domain) return false;
  if (local.startsWith(".") || local.endsWith(".") || local.includes("..")) {
    return false;
  }

  const labels = domain.split(".");
  if (labels.length < 2) return false;

  if (
    labels.some(
      (label) =>
        !label ||
        label.length > 63 ||
        !/^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/.test(label),
    )
  ) {
    return false;
  }

  const tld = labels[labels.length - 1];
  return /^[A-Za-z]{2,}$/.test(tld) || /^xn--[A-Za-z0-9-]+$/i.test(tld);
}

function PasswordRule({
  passed,
  label,
}: {
  passed: boolean;
  label: string;
}) {
  return (
    <li className="flex items-center gap-2 text-xs">
      <span
        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
          passed
            ? "bg-emerald-500/15 text-emerald-400"
            : "bg-slate-700/60 text-slate-500"
        }`}
        aria-hidden="true"
      >
        {passed ? "✓" : "·"}
      </span>
      <span className={passed ? "text-emerald-400" : "text-slate-500"}>
        {label}
      </span>
    </li>
  );
}

export default function SignUp({ onBack, onSignIn, onContinue }: Props) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [emailTouched, setEmailTouched] = useState(false);

  const passwordChecks = useMemo(
    () => passwordRules.map((rule) => rule.test(password)),
    [password],
  );

  const passwordValid = passwordChecks.every(Boolean);
  const emailValid = isValidEmail(email);
  const passwordsMatch =
    confirmPassword.length > 0 && password === confirmPassword;
  const nameValid = name.trim().length >= 2;

  const formValid =
    nameValid && emailValid && passwordValid && passwordsMatch;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    if (!nameValid) {
      setError("Please enter your full name.");
      return;
    }

    if (!emailValid) {
      setEmailTouched(true);
      setError("Please enter a valid email address, such as name@example.com.");
      return;
    }

    if (!passwordValid) {
      setError("Please meet all password requirements.");
      return;
    }

    if (!passwordsMatch) {
      setError("Your passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      await onContinue(name.trim(), email.trim(), password);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Registration failed.",
      );
    } finally {
      setLoading(false);
    }
  }

  const inputClass =
    "w-full rounded-lg border border-slate-700 bg-[#080B12] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10";

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#080B12] px-5 py-10 text-white">
      <div className="w-full max-w-md">
        <button
          type="button"
          onClick={onBack}
          className="mb-8 text-sm text-slate-400 transition hover:text-white"
        >
          ← Back to home
        </button>

        <div className="mb-8 flex justify-center">
          <Logo size="lg" />
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#101722] p-6 shadow-2xl shadow-black/20 sm:p-8">
          <h1 className="text-2xl font-semibold">Create your account</h1>
          <p className="mt-2 text-sm text-slate-400">
            Start turning your images into vectors.
          </p>

          <form className="mt-7 space-y-5" onSubmit={handleSubmit}>
            <div>
              <label
                htmlFor="signup-name"
                className="mb-2 block text-sm text-slate-300"
              >
                Full name
              </label>
              <input
                id="signup-name"
                required
                type="text"
                minLength={2}
                maxLength={120}
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor="signup-email"
                className="mb-2 block text-sm text-slate-300"
              >
                Email address
              </label>
              <input
                id="signup-email"
                required
                type="email"
                maxLength={254}
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onBlur={() => setEmailTouched(true)}
                placeholder="you@example.com"
                aria-invalid={emailTouched && email.length > 0 && !emailValid}
                aria-describedby="email-help"
                className={`${inputClass} ${
                  emailTouched && email.length > 0 && !emailValid
                    ? "border-red-500 focus:border-red-500"
                    : ""
                }`}
              />
              <p
                id="email-help"
                className={`mt-2 text-xs ${
                  emailTouched && email.length > 0 && !emailValid
                    ? "text-red-400"
                    : "text-slate-500"
                }`}
              >
                {emailTouched && email.length > 0 && !emailValid
                  ? "Enter a valid email address with a domain ending, such as .com, .edu or .org."
                  : "Use a valid email address, such as name@example.com."}
              </p>
            </div>

            <div>
              <label
                htmlFor="signup-password"
                className="mb-2 block text-sm text-slate-300"
              >
                Password
              </label>

              <div className="relative">
                <input
                  id="signup-password"
                  required
                  type={showPassword ? "text" : "password"}
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a strong password"
                  className={`${inputClass} pr-20`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute inset-y-0 right-3 text-xs font-medium text-slate-400 transition hover:text-white"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>

              <div className="mt-3 rounded-lg border border-slate-800 bg-[#080B12]/70 p-3">
                <p className="mb-3 text-xs font-medium text-slate-400">
                  Password requirements
                </p>
                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {passwordRules.map((rule, index) => (
                    <PasswordRule
                      key={rule.label}
                      label={rule.label}
                      passed={passwordChecks[index]}
                    />
                  ))}
                </ul>
              </div>
            </div>

            <div>
              <label
                htmlFor="signup-confirm-password"
                className="mb-2 block text-sm text-slate-300"
              >
                Confirm password
              </label>

              <div className="relative">
                <input
                  id="signup-confirm-password"
                  required
                  type={showConfirmation ? "text" : "password"}
                  maxLength={128}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Enter your password again"
                  aria-invalid={
                    confirmPassword.length > 0 && !passwordsMatch
                  }
                  className={`${inputClass} pr-20 ${
                    confirmPassword.length > 0 && !passwordsMatch
                      ? "border-red-500 focus:border-red-500"
                      : ""
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmation((value) => !value)}
                  className="absolute inset-y-0 right-3 text-xs font-medium text-slate-400 transition hover:text-white"
                  aria-label={
                    showConfirmation
                      ? "Hide confirmation password"
                      : "Show confirmation password"
                  }
                >
                  {showConfirmation ? "Hide" : "Show"}
                </button>
              </div>

              {confirmPassword.length > 0 && (
                <p
                  className={`mt-2 text-xs ${
                    passwordsMatch ? "text-emerald-400" : "text-red-400"
                  }`}
                >
                  {passwordsMatch
                    ? "Passwords match."
                    : "Passwords do not match."}
                </p>
              )}
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-lg border border-red-900/60 bg-red-950/30 px-3 py-2.5 text-sm text-red-400"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || !formValid}
              className="w-full rounded-lg bg-blue-600 py-3 font-medium transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {loading ? "Creating account..." : "Create account"}
            </button>

            <p className="text-center text-xs leading-5 text-slate-500">
              Create your account to start using Vector AI.
            </p>
          </form>

          <p className="mt-7 text-center text-sm text-slate-400">
            Already have an account?{" "}
            <button
              type="button"
              onClick={onSignIn}
              className="font-medium text-cyan-400 transition hover:text-cyan-300"
            >
              Sign in
            </button>
          </p>
        </div>
      </div>
    </main>
  );
}
