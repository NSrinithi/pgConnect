import { useState } from "react";

const API_URL = import.meta.env.VITE_API_URL;

export default function Login({ onLogin }) {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const isLogin = mode === "login";

  function pick(next) {
    setMode(next);
    setError("");
  }

  async function submit(e) {
    e.preventDefault();
    setError("");

    if (!API_URL) {
      setError("Application configuration is missing. Please contact support.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch(`${API_URL}/api/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      const json = await res.json();

      if (!res.ok) {
        throw new Error(json.error || "Unable to authenticate.");
      }

      onLogin(json);
    } catch (err) {
      setError(err.message || "Could not reach the server.");
    } finally {
      setLoading(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3.5 text-sm outline-none transition focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-100";

  return (
    <main className="grid min-h-screen place-items-center bg-[#f4f5fa] p-4 sm:p-8">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl lg:grid-cols-2">
        <aside className="flex min-h-[260px] flex-col justify-between bg-[#1b2140] p-8 text-white sm:p-12 lg:min-h-[620px]">
          <div>
            <div className="mb-10 inline-flex rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold tracking-wide">
              PGCONNECT
            </div>

            <h1 className="max-w-md text-4xl font-bold leading-tight sm:text-5xl">
              Your stay,
              <br />
              made simpler.
            </h1>

            <p className="mt-5 max-w-sm text-base leading-7 text-slate-300">
              Manage your room, rent, announcements and support requests in one place.
            </p>
          </div>

          <div className="mt-12 hidden items-end gap-3 lg:flex" aria-hidden="true">
            <div className="h-16 w-12 rounded-t-2xl bg-amber-500" />
            <div className="h-24 w-12 rounded-t-2xl bg-amber-500" />
            <div className="h-20 w-12 rounded-t-2xl border-2 border-dashed border-white/70" />
          </div>

          <p className="mt-8 text-xs text-slate-400">
            A smarter way to manage PG living.
          </p>
        </aside>

        <section className="flex items-center justify-center p-6 sm:p-12">
          <div className="w-full max-w-md">
            <div className="mb-8 flex rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                aria-pressed={isLogin}
                onClick={() => pick("login")}
                className={`flex-1 rounded-lg py-3 text-sm font-semibold transition ${
                  isLogin
                    ? "bg-[#1b2140] text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Log in
              </button>

              <button
                type="button"
                aria-pressed={!isLogin}
                onClick={() => pick("register")}
                className={`flex-1 rounded-lg py-3 text-sm font-semibold transition ${
                  !isLogin
                    ? "bg-[#1b2140] text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Register
              </button>
            </div>

            <h2 className="text-3xl font-bold tracking-tight text-slate-900">
              {isLogin ? "Welcome back" : "Create your account"}
            </h2>

            <p className="mt-2 mb-8 text-sm text-slate-500">
              {isLogin
                ? "Sign in to access your PG dashboard."
                : "Use the email registered by your PG owner."}
            </p>

            <form onSubmit={submit} className="grid gap-5">
              <div>
                <label
                  htmlFor="email"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Email address
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  className={inputClass}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  autoComplete={isLogin ? "current-password" : "new-password"}
                  placeholder={isLogin ? "Enter your password" : "At least 8 characters"}
                  minLength={isLogin ? undefined : 8}
                  className={inputClass}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              {error && (
                <p
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="mt-2 rounded-xl bg-[#1b2140] py-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#29345f] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading
                  ? "Please wait..."
                  : isLogin
                    ? "Log in to PGConnect"
                    : "Create account"}
              </button>
            </form>

            {!isLogin && (
              <p className="mt-6 text-center text-xs leading-5 text-slate-500">
                Your email must already be added by your PG owner.
              </p>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}