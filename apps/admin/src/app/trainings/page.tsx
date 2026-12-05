"use client";

import { districtLabel, endTime, formatPrice, tashkentParts } from "@repo/shared";
import { useCallback, useEffect, useState } from "react";

import { supabase } from "@/lib/supabase";

type Filter = "upcoming" | "hidden" | "cancelled";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "upcoming", label: "Предстоящие" },
  { value: "hidden", label: "Скрытые" },
  { value: "cancelled", label: "Отмененные" },
];

async function fetchTrainings(filter: Filter) {
  let request = supabase
    .from("trainings")
    .select(
      "*, venue:venues(name, address, district), coach:profiles!trainings_coach_id_fkey(first_name, last_name)",
    )
    .gte("starts_at", new Date().toISOString())
    .order("starts_at")
    .limit(100);
  if (filter === "upcoming") request = request.eq("status", "published").eq("is_hidden", false);
  if (filter === "hidden") request = request.eq("is_hidden", true);
  if (filter === "cancelled") request = request.eq("status", "cancelled");
  return request;
}

type Row = NonNullable<Awaited<ReturnType<typeof fetchTrainings>>["data"]>[number];

export default function TrainingsPage() {
  const [filter, setFilter] = useState<Filter>("upcoming");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setRows(null);
    const { data, error: dbError } = await fetchTrainings(filter);
    if (dbError) setError(dbError.message);
    else setRows(data);
  }, [filter]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- загрузка данных при смене фильтра
    load();
  }, [load]);

  async function toggleHidden(row: Row) {
    const verb = row.is_hidden ? "Показать" : "Скрыть";
    if (!window.confirm(`${verb} тренировку «${row.title}»?`)) return;
    const { error: rpcError } = await supabase.rpc("admin_set_training_hidden", {
      p_id: row.id,
      p_hidden: !row.is_hidden,
    });
    if (rpcError) setError(rpcError.message);
    else load();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Тренировки</h1>
      <div className="flex gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => setFilter(f.value)}
            className={f.value === filter ? "btn-primary" : "btn-secondary"}
          >
            {f.label}
          </button>
        ))}
      </div>
      {error ? <p className="text-red-600">{error}</p> : null}
      <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-500">
            <tr>
              <th className="px-4 py-3">Когда</th>
              <th className="px-4 py-3">Тренировка</th>
              <th className="px-4 py-3">Тренер</th>
              <th className="px-4 py-3">Место</th>
              <th className="px-4 py-3">Мест · цена</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {rows?.map((row) => {
              const start = tashkentParts(row.starts_at);
              return (
                <tr key={row.id} className="border-t border-slate-100 align-top">
                  <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                    {start.date.split("-").reverse().join(".")}
                    <div className="text-slate-500">
                      {start.time}–{endTime(row.starts_at, row.duration_min)}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium">{row.title}</div>
                    {row.status === "cancelled" ? (
                      <div className="text-xs text-red-600">Отменена: {row.cancel_reason}</div>
                    ) : null}
                    {row.is_hidden ? <div className="text-xs text-amber-700">Скрыта</div> : null}
                  </td>
                  <td className="px-4 py-3">
                    {row.coach?.first_name} {row.coach?.last_name}
                  </td>
                  <td className="px-4 py-3">
                    {row.venue?.name}
                    <div className="text-slate-500">
                      {row.venue ? `${row.venue.address}, ${districtLabel(row.venue.district, "ru")}` : ""}
                    </div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {row.capacity} · {row.price_uzs ? formatPrice(row.price_uzs, "ru") : "бесплатно"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      className={row.is_hidden ? "btn-secondary" : "btn-danger"}
                      onClick={() => toggleHidden(row)}
                    >
                      {row.is_hidden ? "Показать" : "Скрыть"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows?.length === 0 ? <p className="p-4 text-slate-500">Пусто</p> : null}
        {rows === null ? <p className="p-4 text-slate-500">Загрузка…</p> : null}
      </div>
    </div>
  );
}
