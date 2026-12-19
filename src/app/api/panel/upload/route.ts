import { NextResponse } from "next/server";
import { isAuthed } from "@/lib/panelAuth";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

/** Kampanya görseli yükleme (PIN gerekli, service role ile). */
export async function POST(req: Request) {
  if (!isAuthed(req)) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  const file = (await req.formData()).get("file");
  if (!(file instanceof File) || !file.type.startsWith("image/"))
    return NextResponse.json({ error: "Geçerli bir görsel seçin." }, { status: 400 });
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${(file.name.split(".").pop() || "jpg").toLowerCase()}`;
  const { error } = await supabaseAdmin.storage.from("campaign-images").upload(path, file, { contentType: file.type });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ url: supabaseAdmin.storage.from("campaign-images").getPublicUrl(path).data.publicUrl });
}
