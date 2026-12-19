import { NextResponse } from "next/server";
import { supabaseAdmin as db } from "@/lib/supabaseAdmin";

/** Müşteri arıza fotoğrafı yükleme: geçerli access_token şart. */
export async function POST(req: Request) {
  const form = await req.formData();
  const token = String(form.get("token") ?? "");
  const file = form.get("file");
  if (!token || !(file instanceof File) || !file.type.startsWith("image/"))
    return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });

  const { data: c } = await db.from("customers").select("id").eq("access_token", token).maybeSingle();
  if (!c) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });

  const path = `${c.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${(file.name.split(".").pop() || "jpg").toLowerCase()}`;
  const { error } = await db.storage.from("fault-images").upload(path, file, { contentType: file.type });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ url: db.storage.from("fault-images").getPublicUrl(path).data.publicUrl });
}
