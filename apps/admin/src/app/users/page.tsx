"use client";

import { formatPhone, nationalDigits, type Profile, type UserRole } from "@repo/shared";
import { useCallback, useEffect, useState } from "react";

import { formatDate } from "@/lib/format";
import { supabase } from "@/lib/supabase";

const ROLE_LABEL: Record<UserRole, string> = { client: "Игрок", coach: "Тренер", admin: "Админ" };
const PAGE_SIZE = 50;

export default function UsersPage() {
  const [query, setQuery] = useState("");
  const [role, setRole] = useState<UserRole | "all">("all");
  const [rows, setRows] = useState<Profile[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    let request = supabase.from("profiles").select("*").order("created_at", { ascending: false }).limit(PAGE_SIZE);
    if (role !== "all") request = request.eq("role", role);
    const q = query.trim().replace(/[,()]/g, "");
    if (q) {
      const digits = nationalDigits(q);
      request = digits.length >= 3
        ? request.ilike("phone", `%${digits}%`)
        : request.or(`first_name.ilike.%${q}%,last_name.ilike.%${q}%`);
    }
    const { data, error: dbError } = await request;
    if (dbError) setError(dbError.message);
    else {
      setError(null);
      setRows(data);
    }
  }, [query, role]);

  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [load]);

  async function toggleBlock(user: Profile) {
    const verb = user.is_blocked ? "Разблокировать" : "Заблокировать";
    if (!window.confirm(`${verb} ${user.first_name} ${user.last_name}?`)) return;
    const { error: rpcError } = await supabase.rpc("admin_set_blocked", {
      p_user_id: user.id,
      p_blocked: !user.is_blocked,
    });
    if (rpcError) setError(rpcError.message);
    else load();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Пользователи</h1>
      <div className="flex gap-2">
        <input
          className="input max-w-sm"
          placeholder="Имя, фамилия или телефон"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select className="input w-40" value={role} onChange={(e) => setRole(e.target.value as UserRole | "all")}>
          <option value="all">Все роли</option>
          <option value="client">Игроки</option>
          <option value="coach">Тренеры</option>
          <option value="admin">Админы</option>
        </select>
      </div>
      {error ? <p className="text-red-600">{error}</p> : null}
      <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-500">
            <tr>
              <th className="px-4 py-3">Имя</th>
              <th className="px-4 py-3">Телефон</th>
              <th className="px-4 py-3">Роль</th>
              <th className="px-4 py-3">Регистрация</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {rows?.map((user) => (
              <tr key={user.id} className="border-t border-slate-100">
                <td className="px-4 py-3">
                  {user.first_name} {user.last_name}
                  {user.is_blocked ? <span className="ml-2 text-xs text-red-600">заблокирован</span> : null}
                </td>
                <td className="px-4 py-3 tabular-nums">{formatPhone(user.phone)}</td>
                <td className="px-4 py-3">{ROLE_LABEL[user.role]}</td>
                <td className="px-4 py-3">{formatDate(user.created_at)}</td>
                <td className="px-4 py-3 text-right">
                  {user.role !== "admin" ? (
                    <button className={user.is_blocked ? "btn-secondary" : "btn-danger"} onClick={() => toggleBlock(user)}>
                      {user.is_blocked ? "Разблокировать" : "Заблокировать"}
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows?.length === 0 ? <p className="p-4 text-slate-500">Никого не нашли</p> : null}
        {rows === null ? <p className="p-4 text-slate-500">Загрузка…</p> : null}
      </div>
    </div>
  );
}
