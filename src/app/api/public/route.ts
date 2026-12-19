import { NextResponse } from "next/server";
import { supabaseAdmin as db } from "@/lib/supabaseAdmin";

/** Herkese açık veriler: dükkan bilgisi ve aktif kampanyalar (RLS'ten bağımsız, yalnızca bu alanlar). */
export async function GET() {
  const [shop, camps] = await Promise.all([
    db.from("shop_settings").select("shop_name,phone,whatsapp,address,maps_url,working_hours").eq("id", 1).maybeSingle(),
    db.from("campaigns").select("id,title,description,badge_text,image_url,is_active,sort_order,created_at")
      .eq("is_active", true).order("sort_order").limit(5),
  ]);
  return NextResponse.json({ shop: shop.data ?? null, campaigns: camps.data ?? [] });
}
