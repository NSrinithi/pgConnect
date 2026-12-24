import { useState } from "react";

export default function Login({ onLogin }) {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const API_URL = import.meta.env.VITE_API_URL;
  async function submit(e) {
    e.preventDefault();
    setError("");
    try {
      const res = await fetch(`${API_URL}/api/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok) return setError(json.error);
      onLogin(json);
    } catch {
      setError("Couldn’t reach the server.");
    }
  }

  const isLogin = mode === "login";
  const pick = (next) => { setMode(next); setError(""); };
  const tab = (on) =>
    `rounded-full border-2 border-[#1b2140] px-5 py-2 ${on ? "bg-[#1b2140] text-white" : "bg-white text-[#1b2140]"}`;
  const input =
    "w-full rounded-lg border-2 border-slate-300 px-3.5 py-3 outline-none focus:border-[#1b2140] focus:ring-4 focus:ring-[#e8a317]";

  return (
    <div className="grid min-h-screen place-items-center p-4">
      <div className="grid w-full max-w-3xl overflow-hidden rounded-2xl border-2 border-[#1b2140] bg-white sm:grid-cols-[1fr_1.2fr]">
        <aside className="flex flex-col gap-4 bg-[#1b2140] p-6 text-white sm:p-8">
          <h1 className="text-3xl font-extrabold">PGConnect</h1>
          <p className="text-xl leading-snug">Your room, rent and notices in one place.</p>
          <div className="mt-auto hidden gap-2.5 pt-12 sm:flex" aria-hidden="true">
            <i className="h-16 w-11 rounded-t-2xl rounded-b bg-[#e8a317]" />
            <i className="h-16 w-11 rounded-t-2xl rounded-b bg-[#e8a317]" />
            <i className="h-16 w-11 rounded-t-2xl rounded-b border-2 border-dashed border-white" />
          </div>
        </aside>

        <section className="p-6 sm:p-8">
          <div className="flex gap-2">
            <button type="button" aria-pressed={isLogin} className={tab(isLogin)} onClick={() => pick("login")}>Log in</button>
            <button type="button" aria-pressed={!isLogin} className={tab(!isLogin)} onClick={() => pick("register")}>Register</button>
          </div>
          <h2 className="mt-6 mb-5 text-2xl font-medium">{isLogin ? "Welcome back" : "Create your tenant account"}</h2>
          <form onSubmit={submit} className="grid gap-4">
            <label className="grid gap-1.5 font-medium">Email
              <input type="email" autoComplete="email" placeholder="you@example.com" className={input}
                value={email} onChange={(e) => setEmail(e.target.value)} required />
            </label>
            <label className="grid gap-1.5 font-medium">Password
              <input type="password" autoComplete={isLogin ? "current-password" : "new-password"} className={input}
                placeholder={isLogin ? "Your password" : "At least 8 characters"}
                minLength={isLogin ? undefined : 8}
                value={password} onChange={(e) => setPassword(e.target.value)} required />
            </label>
            {error && <p className="rounded-lg bg-red-50 px-3 py-2.5 text-red-800" role="alert">{error}</p>}
            <button className="rounded-full bg-[#1b2140] py-3 text-white hover:bg-[#2c3566]">{isLogin ? "Log in" : "Register"}</button>
          </form>
          {!isLogin && <p className="mt-4 text-sm">Use the email your PG owner added for you.</p>}
        </section>
      </div>
    </div>
  );
}
