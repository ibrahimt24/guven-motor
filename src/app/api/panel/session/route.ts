import { NextResponse } from "next/server";
import { isAuthed, PANEL_COOKIE, sessionHash } from "@/lib/panelAuth";

function cookieOptions() {
  return { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30 };
}

/** PIN doğrula ve oturum çerezi koy. */
export async function POST(req: Request) {
  const { pin } = (await req.json().catch(() => ({}))) as { pin?: string };
  const real = process.env.ADMIN_PANEL_PIN;
  if (!real || !pin || pin !== real) return NextResponse.json({ ok: false }, { status: 401 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(PANEL_COOKIE, sessionHash(real), cookieOptions());
  return res;
}

export async function GET(req: Request) {
  return NextResponse.json({ ok: isAuthed(req) });
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(PANEL_COOKIE, "", { ...cookieOptions(), maxAge: 0 });
  return res;
}
