import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

// Vercel cron hər gün çağırır: Supabase pulsuz planda ~7 gün aktivlik olmayanda layihəni dayandırır.
// Sadə bir oxuma sorğusu bunun qarşısını alır (daily_facts hamıya açıq oxunur).
export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  let db: "ok" | "error" | "skipped" = "skipped";
  if (url && key) {
    const { error } = await createClient(url, key).from("daily_facts").select("id").limit(1);
    db = error ? "error" : "ok";
  }

  return NextResponse.json({ ok: true, db, timestamp: new Date().toISOString() });
}
