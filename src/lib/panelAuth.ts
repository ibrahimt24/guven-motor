import { createHash, timingSafeEqual } from "node:crypto";

export const PANEL_COOKIE = "panel_session";

export const sessionHash = (pin: string) =>
  createHash("sha256").update(`guven-motor:${pin}`).digest("hex");

/** İstekteki PIN çerezini doğrular. */
export function isAuthed(req: Request): boolean {
  const real = process.env.ADMIN_PANEL_PIN;
  if (!real) return false;
  const m = /(?:^|;\s*)panel_session=([^;]+)/.exec(req.headers.get("cookie") ?? "");
  if (!m) return false;
  const a = Buffer.from(m[1]);
  const b = Buffer.from(sessionHash(real));
  return a.length === b.length && timingSafeEqual(a, b);
}
