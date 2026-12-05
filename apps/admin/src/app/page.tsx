"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { supabase } from "@/lib/supabase";

type Stats = {
  clients: number;
  coaches: number;
  coaches_pending: number;
  coaches_approved: number;
  blocked: number;
  new_users_7d: number;
  trainings_upcoming: number;
  trainings_hidden: number;
  bookings_upcoming: number;
  bookings_7d: number;
  cancellations_7d: number;
};

const CARDS: { key: keyof Stats; label: string; href?: string }[] = [
  { key: "coaches_pending", label: "Тренеры на проверке", href: "/coaches" },
  { key: "coaches_approved", label: "Одобренные тренеры" },
  { key: "coaches", label: "Всего тренеров" },
  { key: "clients", label: "Игроки" },
  { key: "new_users_7d", label: "Новые за 7 дней" },
  {
    key: "trainings_upcoming",
    label: "Предстоящие тренировки",
    href: "/trainings",
  },
  { key: "trainings_hidden", label: "Скрытые тренировки", href: "/trainings" },
  { key: "bookings_upcoming", label: "Записи на предстоящие" },
  { key: "bookings_7d", label: "Записи за 7 дней" },
  { key: "cancellations_7d", label: "Отмены записей за 7 дней" },
  { key: "blocked", label: "Заблокированы", href: "/users" },
];

export default function DashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase.rpc("admin_stats").then(({ data, error: rpcError }) => {
      if (rpcError) setError(rpcError.message);
      else setStats(data as unknown as Stats);
    });
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Обзор</h1>
      {error ? <p className="text-red-600">{error}</p> : null}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {CARDS.map((card) => {
          const body = (
            <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200">
              <div className="text-sm text-slate-500">{card.label}</div>
              <div className="mt-1 text-3xl font-bold tabular-nums">{stats ? stats[card.key] : "…"}</div>
            </div>
          );
          return card.href ? (
            <Link key={card.key} href={card.href} className="hover:opacity-80">
              {body}
            </Link>
          ) : (
            <div key={card.key}>{body}</div>
          );
        })}
      </div>
    </div>
  );
}
