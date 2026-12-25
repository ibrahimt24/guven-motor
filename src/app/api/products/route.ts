import { NextResponse } from "next/server";
import { supabaseAdmin as db } from "@/lib/supabaseAdmin";

/** Müşteri tarafı: aktif aksesuar ve yedek parça ürünlerini en yeniden eskiye döndürür. */
export async function GET(req: Request) {
  const category = new URL(req.url).searchParams.get("category");
  let query = db
    .from("products")
    .select("id, category, title, description, price, images, is_active, created_at")
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  if (category === "accessory" || category === "spare_part") {
    query = query.eq("category", category);
  }

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ products: data ?? [] });
}
