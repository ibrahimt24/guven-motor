import { NextResponse } from "next/server";
import { supabaseAdmin as db } from "@/lib/supabaseAdmin";

const SHORT_SIGNED_TTL_SECONDS = 60 * 60; // 1 saat

/**
 * Kısa fotoğraf yönlendirme rotası: `/f/<customerId>/<dosya>`
 * Her istekte taze 1 saatlik imzalı URL üretip 307 ile yönlendirir.
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path: parts } = await params;
  if (!parts?.length || parts.some((p) => !p || p === "." || p === ".." || p.includes("\\"))) {
    return NextResponse.json({ error: "Geçersiz dosya yolu." }, { status: 400 });
  }

  const storagePath = parts.join("/");
  const { data, error } = await db.storage
    .from("fault-images")
    .createSignedUrl(storagePath, SHORT_SIGNED_TTL_SECONDS);

  if (error || !data?.signedUrl) {
    return NextResponse.json({ error: "Fotoğraf bulunamadı." }, { status: 404 });
  }

  return NextResponse.redirect(data.signedUrl, 307);
}
