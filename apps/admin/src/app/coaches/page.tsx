"use client";

import { districtLabel, formatPhone, type CoachStatus } from "@repo/shared";
import { useCallback, useEffect, useState } from "react";

import { formatDate } from "@/lib/format";
import { supabase } from "@/lib/supabase";

const TABS: { status: CoachStatus; label: string }[] = [
  { status: "pending", label: "На проверке" },
  { status: "approved", label: "Одобрены" },
  { status: "rejected", label: "Отклонены" },
];

async function fetchCoaches(status: CoachStatus) {
  return supabase
    .from("coach_profiles")
    .select("*, profile:profiles!coach_profiles_user_id_fkey(first_name, last_name, phone, avatar_url, is_blocked)")
    .eq("status", status)
    .order("submitted_at", { ascending: true });
}

type CoachRow = NonNullable<Awaited<ReturnType<typeof fetchCoaches>>["data"]>[number];

export default function CoachesPage() {
  const [status, setStatus] = useState<CoachStatus>("pending");
  const [rows, setRows] = useState<CoachRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setRows(null);
    const { data, error: dbError } = await fetchCoaches(status);
    if (dbError) setError(dbError.message);
    else setRows(data);
  }, [status]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- загрузка данных при смене вкладки
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Тренеры</h1>
      <div className="flex gap-2">
        {TABS.map((tab) => (
          <button
            key={tab.status}
            onClick={() => setStatus(tab.status)}
            className={tab.status === status ? "btn-primary" : "btn-secondary"}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {error ? <p className="text-red-600">{error}</p> : null}
      {rows === null ? <p className="text-slate-500">Загрузка…</p> : null}
      {rows?.length === 0 ? <p className="text-slate-500">Пусто</p> : null}
      <div className="space-y-4">
        {rows?.map((row) => <CoachCard key={row.user_id} row={row} onChanged={load} />)}
      </div>
    </div>
  );
}

function CoachCard({ row, onChanged }: { row: CoachRow; onChanged: () => void }) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function review(approve: boolean) {
    setBusy(true);
    setError(null);
    const { error: rpcError } = await supabase.rpc("admin_review_coach", {
      p_user_id: row.user_id,
      p_approve: approve,
      p_reason: approve ? undefined : reason,
    });
    setBusy(false);
    if (rpcError) setError(rpcError.message);
    else onChanged();
  }

  async function openCertificate() {
    if (!row.certificate_path) return;
    const { data, error: urlError } = await supabase.storage
      .from("certificates")
      .createSignedUrl(row.certificate_path, 300);
    if (urlError || !data) setError(urlError?.message ?? "Не удалось открыть файл");
    else window.open(data.signedUrl, "_blank", "noopener");
  }

  const profile = row.profile;

  return (
    <div className="space-y-3 rounded-2xl bg-white p-5 ring-1 ring-slate-200">
      <div className="flex items-start gap-4">
        {profile?.avatar_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- внешний URL из Supabase Storage
          <img src={profile.avatar_url} alt="" className="h-14 w-14 rounded-full object-cover" />
        ) : (
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-soft font-bold text-brand">
            {profile?.first_name.charAt(0)}
          </div>
        )}
        <div className="flex-1">
          <div className="font-semibold">
            {profile?.first_name} {profile?.last_name}
            {profile?.is_blocked ? <span className="ml-2 text-xs text-red-600">заблокирован</span> : null}
          </div>
          <div className="text-sm text-slate-500">
            {formatPhone(profile?.phone)} · опыт {row.experience_years} лет · подано {formatDate(row.submitted_at)}
          </div>
          <div className="mt-1 text-sm text-slate-500">
            Районы: {row.districts.map((d) => districtLabel(d, "ru")).join(", ")}
          </div>
        </div>
      </div>
      <p className="whitespace-pre-line text-sm">{row.bio}</p>
      {row.reject_reason ? <p className="text-sm text-red-600">Причина отказа: {row.reject_reason}</p> : null}
      <div className="flex flex-wrap items-center gap-2">
        {row.certificate_path ? (
          <button className="btn-secondary" onClick={openCertificate}>
            Открыть сертификат
          </button>
        ) : (
          <span className="text-sm text-slate-500">Сертификат не приложен</span>
        )}
        <div className="flex-1" />
        {row.status !== "approved" ? (
          <button className="btn-primary" disabled={busy} onClick={() => review(true)}>
            Одобрить
          </button>
        ) : null}
        {row.status !== "rejected" && !rejecting ? (
          <button className="btn-secondary" disabled={busy} onClick={() => setRejecting(true)}>
            Отклонить
          </button>
        ) : null}
      </div>
      {rejecting ? (
        <div className="flex gap-2">
          <input
            className="input"
            placeholder="Причина отказа (увидит тренер)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            autoFocus
          />
          <button className="btn-danger" disabled={busy || reason.trim() === ""} onClick={() => review(false)}>
            Отклонить
          </button>
          <button className="btn-secondary" onClick={() => setRejecting(false)}>
            Отмена
          </button>
        </div>
      ) : null}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
    </div>
  );
}
