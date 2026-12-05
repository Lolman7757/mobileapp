"use client";

import type { Database } from "@repo/shared";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) {
  throw new Error(
    "Не заданы NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Скопируйте apps/admin/.env.example в .env.local.",
  );
}

// Админка работает в браузере. Доступ к данным ограничивает RLS: is_admin() в БД.
export const supabase = createClient<Database>(url, key);
