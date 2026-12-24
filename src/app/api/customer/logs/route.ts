import { NextResponse } from "next/server";
import { supabaseAdmin as db } from "@/lib/supabaseAdmin";

/**
 * Müşterinin bakım kayıtları (tüm kolonlar). Geçerli access_token şart.
 * RPC çıktısından bağımsız olarak yeni alanların (model, yapılan işler, kalan bakiye) görünmesini sağlar.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { token?: string } | null;
  const token = typeof body?.token === "string" ? body.token.trim() : "";
  if (!token) return NextResponse.json({ error: "Yetkisiz istek." }, { status: 401 });

  const { data: c } = await db.from("customers").select("id").eq("access_token", token).maybeSingle();
  if (!c) return NextResponse.json({ error: "Müşteri doğrulanamadı." }, { status: 401 });

  const { data, error } = await db
    .from("maintenance_logs")
    .select("*")
    .eq("customer_id", c.id)
    .order("service_date", { ascending: false })
    .order("service_time", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ logs: data ?? [] });
}
