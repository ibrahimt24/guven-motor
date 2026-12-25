import { NextResponse } from "next/server";
import { isAuthed } from "@/lib/panelAuth";
import { removeProductImages } from "@/lib/productStorage";
import { supabaseAdmin as db } from "@/lib/supabaseAdmin";
import { parseKm } from "@/lib/utils";

const CATEGORIES = ["accessory", "spare_part"] as const;

function sanitizeImages(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((u): u is string => typeof u === "string" && u.trim().length > 0)
    .map((u) => u.trim())
    .slice(0, 3);
}

/** Panel: tüm ürünleri listeler. */
export async function GET(req: Request) {
  if (!isAuthed(req)) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  const category = new URL(req.url).searchParams.get("category");
  let query = db.from("products").select("*").order("created_at", { ascending: false });
  if (category && (CATEGORIES as readonly string[]).includes(category)) {
    query = query.eq("category", category);
  }
  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ data: data ?? [] });
}

/** Panel: yeni ürün ekler. */
export async function POST(req: Request) {
  if (!isAuthed(req)) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const category = typeof body?.category === "string" ? body.category : "";
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  const description = typeof body?.description === "string" ? body.description.trim() : "";
  const price = parseKm(body?.price) ?? 0;
  const images = sanitizeImages(body?.images);
  const isActive = body?.is_active !== false;

  if (!(CATEGORIES as readonly string[]).includes(category)) {
    return NextResponse.json({ error: "Geçersiz kategori." }, { status: 400 });
  }
  if (!title) {
    return NextResponse.json({ error: "Ürün adı gerekli." }, { status: 400 });
  }

  const { data, error } = await db
    .from("products")
    .insert({ category, title, description: description || null, price, images, is_active: isActive })
    .select()
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ data });
}

/** Panel: ürün günceller; kaldırılan eski görselleri Storage'dan siler. */
export async function PATCH(req: Request) {
  if (!isAuthed(req)) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const id = typeof body?.id === "string" ? body.id.trim() : "";
  if (!id) return NextResponse.json({ error: "Ürün ID gerekli." }, { status: 400 });

  const { data: existing, error: findErr } = await db
    .from("products")
    .select("images")
    .eq("id", id)
    .maybeSingle();
  if (findErr || !existing) return NextResponse.json({ error: "Ürün bulunamadı." }, { status: 404 });

  const patch: Record<string, unknown> = {};
  if (typeof body?.category === "string" && (CATEGORIES as readonly string[]).includes(body.category)) {
    patch.category = body.category;
  }
  if (typeof body?.title === "string") {
    const t = body.title.trim();
    if (!t) return NextResponse.json({ error: "Ürün adı boş olamaz." }, { status: 400 });
    patch.title = t;
  }
  if ("description" in (body ?? {})) {
    patch.description = typeof body?.description === "string" ? body.description.trim() || null : null;
  }
  if ("price" in (body ?? {})) {
    patch.price = parseKm(body?.price) ?? 0;
  }
  if ("is_active" in (body ?? {})) {
    patch.is_active = Boolean(body?.is_active);
  }
  let removedImages: string[] = [];
  if ("images" in (body ?? {})) {
    const nextImages = sanitizeImages(body?.images);
    patch.images = nextImages;
    const oldImages = Array.isArray(existing.images) ? (existing.images as string[]) : [];
    removedImages = oldImages.filter((u) => !nextImages.includes(u));
  }

  const { data, error } = await db.from("products").update(patch).eq("id", id).select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  if (removedImages.length > 0) await removeProductImages(removedImages);
  return NextResponse.json({ data });
}

/** Panel: ürünü ve tüm Storage görsellerini siler. */
export async function DELETE(req: Request) {
  if (!isAuthed(req)) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { id?: string } | null;
  const id = new URL(req.url).searchParams.get("id") ?? body?.id?.trim() ?? "";
  if (!id) return NextResponse.json({ error: "Ürün ID gerekli." }, { status: 400 });

  const { data: existing } = await db.from("products").select("images").eq("id", id).maybeSingle();
  const { error } = await db.from("products").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  const imgs = Array.isArray(existing?.images) ? (existing.images as string[]) : [];
  if (imgs.length > 0) await removeProductImages(imgs);
  return NextResponse.json({ ok: true });
}
