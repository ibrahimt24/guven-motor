import { NextResponse } from "next/server";
import { supabaseAdmin as db } from "@/lib/supabaseAdmin";

function resolveOrigin(req: Request): string {
  const fwdHost = req.headers.get("x-forwarded-host");
  const fwdProto = req.headers.get("x-forwarded-proto") ?? "https";
  if (fwdHost) return `${fwdProto}://${fwdHost}`;
  return new URL(req.url).origin;
}

/** Müşteri arıza fotoğrafı yükleme: geçerli access_token şart. */
export async function POST(req: Request) {
  const form = await req.formData();
  const token = String(form.get("token") ?? "").trim();
  const file = form.get("file");
  if (!token || !(file instanceof File) || !file.type.startsWith("image/")) {
    return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });
  }

  const { data: c } = await db.from("customers").select("id").eq("access_token", token).maybeSingle();
  if (!c) {
    return NextResponse.json({ error: "Oturum doğrulanamadı." }, { status: 401 });
  }

  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const path = `${c.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await db.storage.from("fault-images").upload(path, file, { contentType: file.type });
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const shortUrl = `${resolveOrigin(req)}/f/${path}`;
  return NextResponse.json({ url: shortUrl, path });
}
