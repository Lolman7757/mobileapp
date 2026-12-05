"use client";

import type { Session } from "@supabase/supabase-js";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";

import { supabase } from "@/lib/supabase";

type AuthState =
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "forbidden"; session: Session }
  | { status: "admin"; session: Session };

async function resolveAuth(session: Session | null): Promise<AuthState> {
  if (!session) return { status: "signed-out" };
  const { data } = await supabase.rpc("is_admin");
  return data ? { status: "admin", session } : { status: "forbidden", session };
}

const NAV = [
  { href: "/", label: "Обзор" },
  { href: "/coaches", label: "Тренеры" },
  { href: "/trainings", label: "Тренировки" },
  { href: "/users", label: "Пользователи" },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthState>({ status: "loading" });
  const pathname = usePathname();

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => setAuth(await resolveAuth(data.session)));
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
        setTimeout(async () => setAuth(await resolveAuth(session)), 0);
      }
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  if (auth.status === "loading") {
    return <div className="flex min-h-screen items-center justify-center text-slate-500">Загрузка…</div>;
  }
  if (auth.status === "signed-out") return <LoginForm />;
  if (auth.status === "forbidden") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4">
        <p>У аккаунта {auth.session.user.email} нет прав администратора.</p>
        <button className="btn-secondary" onClick={() => supabase.auth.signOut()}>
          Выйти
        </button>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      <aside className="flex w-56 flex-col gap-1 border-r border-slate-200 bg-white p-4">
        <div className="mb-4 text-lg font-bold text-brand">Mashq · админ</div>
        {NAV.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-lg px-3 py-2 text-sm ${active ? "bg-brand-soft font-semibold text-brand" : "hover:bg-slate-100"}`}
            >
              {item.label}
            </Link>
          );
        })}
        <div className="mt-auto space-y-2 text-xs text-slate-500">
          <div className="truncate">{auth.session.user.email}</div>
          <button className="text-slate-700 underline" onClick={() => supabase.auth.signOut()}>
            Выйти
          </button>
        </div>
      </aside>
      <main className="flex-1 p-8">{children}</main>
    </div>
  );
}

function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (authError) setError("Неверный email или пароль");
  }

  return (
    <div className="flex min-h-screen items-center justify-center">
      <form onSubmit={submit} className="w-80 space-y-4 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <h1 className="text-xl font-bold">Вход в админку</h1>
        <label className="block space-y-1 text-sm">
          <span>Email</span>
          <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        </label>
        <label className="block space-y-1 text-sm">
          <span>Пароль</span>
          <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        <button className="btn-primary w-full" disabled={loading}>
          {loading ? "Входим…" : "Войти"}
        </button>
      </form>
    </div>
  );
}
