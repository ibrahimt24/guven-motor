import { NextResponse } from "next/server";
import { supabaseAdmin as db } from "@/lib/supabaseAdmin";

/** Müşteri kendi profilindeki Ad Soyad ve Marka/Model bilgisini günceller. */
export async function PATCH(req: Request) {
  const body = (await req.json().catch(() => null)) as {
    token?: string;
    full_name?: string;
    brand_model?: string;
  } | null;

  const token = typeof body?.token === "string" ? body.token.trim() : "";
  const fullName = typeof body?.full_name === "string" ? body.full_name.trim() : "";
  const brandModel = typeof body?.brand_model === "string" ? body.brand_model.trim() : "";

  if (!token) {
    return NextResponse.json({ error: "Yetkisiz istek." }, { status: 401 });
  }
  if (!fullName) {
    return NextResponse.json({ error: "Ad Soyad boş bırakılamaz." }, { status: 400 });
  }

  const { data: existing, error: findErr } = await db
    .from("customers")
    .select("id")
    .eq("access_token", token)
    .maybeSingle();

  if (findErr || !existing) {
    return NextResponse.json({ error: "Müşteri doğrulanamadı." }, { status: 401 });
  }

  const { data: updated, error: updateErr } = await db
    .from("customers")
    .update({
      full_name: fullName,
      brand_model: brandModel || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", existing.id)
    .select("id, full_name, phone, has_whatsapp, brand_model, plate, initial_km, last_km, status, notes, access_token, created_at")
    .single();

  if (updateErr || !updated) {
    return NextResponse.json({ error: updateErr?.message ?? "Güncelleme başarısız." }, { status: 400 });
  }

  return NextResponse.json({ customer: updated });
}
