import { NextResponse } from "next/server";
import { supabaseAdmin as db } from "@/lib/supabaseAdmin";
import { parseKm } from "@/lib/utils";

/** Müşteri kendi profil bilgilerini (Ad Soyad, Telefon, Marka/Model, Plaka, Güncel KM) günceller. */
export async function PATCH(req: Request) {
  const body = (await req.json().catch(() => null)) as {
    token?: string;
    full_name?: string;
    phone?: string;
    brand_model?: string;
    plate?: string;
    last_km?: unknown;
  } | null;

  const token = typeof body?.token === "string" ? body.token.trim() : "";
  const fullName = typeof body?.full_name === "string" ? body.full_name.trim() : "";
  const phone = typeof body?.phone === "string" ? body.phone.trim() : "";
  const brandModel = typeof body?.brand_model === "string" ? body.brand_model.trim() : "";
  const plate = typeof body?.plate === "string" ? body.plate.replace(/\s+/g, "").toUpperCase() : "";
  const parsedLastKm = parseKm(body?.last_km);

  if (!token) {
    return NextResponse.json({ error: "Yetkisiz istek." }, { status: 401 });
  }
  if (!fullName) {
    return NextResponse.json({ error: "Ad Soyad boş bırakılamaz." }, { status: 400 });
  }
  if (!phone) {
    return NextResponse.json({ error: "Telefon numarası boş bırakılamaz." }, { status: 400 });
  }
  if (!plate) {
    return NextResponse.json({ error: "Plaka boş bırakılamaz." }, { status: 400 });
  }
  if (body?.last_km !== undefined && body?.last_km !== "" && body?.last_km !== null && parsedLastKm == null) {
    return NextResponse.json({ error: "Geçerli bir Güncel KM girin (ör. 149.000)." }, { status: 400 });
  }

  const { data: existing, error: findErr } = await db
    .from("customers")
    .select("id")
    .eq("access_token", token)
    .maybeSingle();

  if (findErr || !existing) {
    return NextResponse.json({ error: "Müşteri doğrulanamadı." }, { status: 401 });
  }

  // Başka bir müşteride aynı plaka var mı kontrol et
  const { data: duplicatePlate } = await db
    .from("customers")
    .select("id")
    .eq("plate", plate)
    .neq("id", existing.id)
    .maybeSingle();

  if (duplicatePlate) {
    return NextResponse.json({ error: "Bu plaka başka bir müşteriye kayıtlı." }, { status: 409 });
  }

  const patch: Record<string, unknown> = {
    full_name: fullName,
    phone,
    brand_model: brandModel || null,
    plate,
    updated_at: new Date().toISOString(),
  };
  if (parsedLastKm != null) {
    patch.last_km = parsedLastKm;
  }

  const { data: updated, error: updateErr } = await db
    .from("customers")
    .update(patch)
    .eq("id", existing.id)
    .select("id, full_name, phone, has_whatsapp, brand_model, plate, initial_km, last_km, status, notes, access_token, created_at")
    .single();

  if (updateErr || !updated) {
    if (updateErr?.code === "23505") {
      return NextResponse.json({ error: "Bu plaka veya telefon başka bir müşteriye kayıtlı." }, { status: 409 });
    }
    return NextResponse.json({ error: updateErr?.message ?? "Güncelleme başarısız." }, { status: 400 });
  }

  return NextResponse.json({ customer: updated });
}
