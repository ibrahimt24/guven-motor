import { NextResponse } from "next/server";
import { isAuthed } from "@/lib/panelAuth";
import { PRODUCT_BUCKET, removeProductImages } from "@/lib/productStorage";
import { supabaseAdmin as db } from "@/lib/supabaseAdmin";

/** Ürün görseli yükleme (PIN gerekli, en fazla 3 görsel istemcide kontrol edilir). */
export async function POST(req: Request) {
  if (!isAuthed(req)) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File) || !file.type.startsWith("image/")) {
    return NextResponse.json({ error: "Geçerli bir görsel seçin." }, { status: 400 });
  }

  const ext = file.type === "image/webp" ? "webp" : (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await db.storage.from(PRODUCT_BUCKET).upload(path, file, {
    contentType: file.type,
    cacheControl: "31536000",
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  const { data } = db.storage.from(PRODUCT_BUCKET).getPublicUrl(path);
  return NextResponse.json({ url: data.publicUrl, path });
}

/** Yüklenmiş ama vazgeçilen/kaldırılan ürün görselini Storage'dan siler. */
export async function DELETE(req: Request) {
  if (!isAuthed(req)) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { url?: string; path?: string } | null;
  const target = body?.url ?? body?.path ?? "";
  if (!target) return NextResponse.json({ error: "Görsel yolu gerekli." }, { status: 400 });
  await removeProductImages([target]);
  return NextResponse.json({ ok: true });
}
