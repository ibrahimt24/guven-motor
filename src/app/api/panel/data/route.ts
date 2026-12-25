import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { isAuthed } from "@/lib/panelAuth";
import { supabaseAdmin as db } from "@/lib/supabaseAdmin";
import { parseKm } from "@/lib/utils";

/* eslint-disable @typescript-eslint/no-explicit-any */

const ACTIONS = ["Degisti", "Yeni Parca", "Temizlendi", "Onarildi", "Kontrol Edildi"];
const STATUSES = ["ilk_bakim", "serviste", "bakim_bekliyor", "tamamlandi"];
const TZ = "Europe/Istanbul";

const pick = (o: any, keys: string[]) => Object.fromEntries(keys.filter((k) => o && k in o).map((k) => [k, o[k]]));
const str = (v: any) => (typeof v === "string" ? v.trim() : v ?? null);
const num = (v: any) => (v === "" || v == null || isNaN(Number(v)) ? null : Number(v));
const newToken = () => (randomUUID() + randomUUID()).replace(/-/g, "").slice(0, 32);

const validDate = (v: any): string | null => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);

/** Bakım KM'si müşterinin son KM'sinden büyükse customers.last_km'yi günceller. */
async function syncCustomerKm(customerId: string, km: number | null) {
  if (km == null || !customerId) return;
  const { data: c } = await db.from("customers").select("last_km").eq("id", customerId).maybeSingle();
  if (c && (c.last_km == null || km > c.last_km)) {
    await db.from("customers").update({ last_km: km, updated_at: new Date().toISOString() }).eq("id", customerId);
  }
}

function customerFields(p: any) {
  const c: any = {};
  if ("full_name" in p) c.full_name = str(p.full_name);
  if ("phone" in p) c.phone = str(p.phone);
  if ("has_whatsapp" in p) c.has_whatsapp = !!p.has_whatsapp;
  if ("brand_model" in p) c.brand_model = str(p.brand_model);
  if ("plate" in p) c.plate = String(p.plate ?? "").replace(/\s/g, "").toUpperCase();
  if ("initial_km" in p) c.initial_km = parseKm(p.initial_km);
  if ("notes" in p) c.notes = str(p.notes) || null;
  if ("status" in p && STATUSES.includes(p.status)) c.status = p.status;
  return c;
}

async function run(action: string, p: any) {
  switch (action) {
    /* ---- Müşteriler ---- */
    case "customers.list":
      return db.from("customers").select("*").order("created_at", { ascending: false });
    case "customers.whatsapp":
      return db.from("customers").select("id,full_name,phone,plate").eq("has_whatsapp", true).order("full_name");
    case "customers.create": {
      const c = customerFields(p);
      if (c.initial_km == null) return { data: null, error: { message: "İlk KM zorunlu." } };
      return db.from("customers").insert({ ...c, last_km: c.initial_km, access_token: newToken() }).select().single();
    }
    case "customers.update": {
      const c = customerFields(p);
      return db.from("customers").update({ ...c, updated_at: new Date().toISOString() }).eq("id", p.id).select().single();
    }
    case "customers.regen_token":
      return db.from("customers").update({ access_token: newToken(), updated_at: new Date().toISOString() }).eq("id", p.id).select().single();

    /* ---- Bakım kayıtları (customers.last_km trigger ile güncellenir) ---- */
    case "logs.list":
      return db.from("maintenance_logs").select("*").eq("customer_id", p.customer_id)
        .order("service_date", { ascending: false }).order("service_time", { ascending: false });
    case "logs.create": {
      const now = new Date();
      const items = (Array.isArray(p.selected_items) ? p.selected_items : []).map((i: any) => ({
        label: String(i.label ?? ""),
        action: ACTIONS.includes(i.action) ? i.action : "Degisti",
        position: String(i.position ?? ""),
        detail: String(i.detail ?? ""),
      }));
      const km = parseKm(p.km);
      const res = await db.from("maintenance_logs").insert({
        customer_id: p.customer_id,
        km,
        service_date: validDate(p.service_date) ?? now.toLocaleDateString("sv-SE", { timeZone: TZ }),
        service_time: now.toLocaleTimeString("sv-SE", { timeZone: TZ, hour12: false }),
        selected_items: items,
        motorcycle_model: str(p.motorcycle_model) || null,
        work_done: str(p.work_done) || null,
        remaining_balance: parseKm(p.remaining_balance) ?? 0,
      }).select().single();
      if (!res.error) {
        await syncCustomerKm(p.customer_id, km);

        // Seçilen aktif hatırlatıcıların son bakım KM'sini güncelle (next_km generated column olduğu için otomatik yenilenir)
        const resetIds = Array.isArray(p.reset_reminder_ids)
          ? p.reset_reminder_ids.filter((id: unknown): id is string => typeof id === "string" && id.trim().length > 0)
          : [];
        if (resetIds.length > 0 && km != null) {
          const { data: rems } = await db
            .from("maintenance_reminders")
            .select("id, last_km")
            .eq("customer_id", p.customer_id)
            .eq("is_active", true)
            .in("id", resetIds);
          for (const r of rems ?? []) {
            if (r.last_km == null || km >= r.last_km) {
              await db
                .from("maintenance_reminders")
                .update({ last_km: km })
                .eq("id", r.id)
                .eq("customer_id", p.customer_id);
            }
          }
        }

        // Yeni hatırlatıcı isteği geldiyse aktif olarak oluştur (next_km generated column)
        const nr = p.new_reminder;
        if (nr && typeof nr === "object" && km != null) {
          const nrTitle = str(nr.title);
          const nrInterval = parseKm(nr.interval_km);
          if (nrTitle && nrInterval != null && nrInterval > 0) {
            await db.from("maintenance_reminders").insert({
              customer_id: p.customer_id,
              reminder_type: str(nr.reminder_type) || "diger",
              title: nrTitle,
              last_km: km,
              interval_km: nrInterval,
              is_active: true,
            });
          }
        }
      }
      return res;
    }
    case "logs.update": {
      const km = parseKm(p.km);
      const res = await db.from("maintenance_logs").update({
        km,
        ...(validDate(p.service_date) ? { service_date: validDate(p.service_date) } : {}),
        motorcycle_model: str(p.motorcycle_model) || null,
        work_done: str(p.work_done) || null,
        remaining_balance: parseKm(p.remaining_balance) ?? 0,
        updated_at: new Date().toISOString(),
      }).eq("id", p.id).select().single();
      if (!res.error && res.data) await syncCustomerKm((res.data as any).customer_id, km);
      return res;
    }
    case "logs.delete":
      return db.from("maintenance_logs").delete().eq("id", p.id);

    /* ---- Hızlı seçimler ---- */
    case "quick.list":
      return db.from("quick_maintenance_items").select("*").eq("is_active", true).order("sort_order");
    case "quick.create": {
      const { data: last } = await db.from("quick_maintenance_items").select("sort_order").order("sort_order", { ascending: false }).limit(1);
      return db.from("quick_maintenance_items").insert({
        category: str(p.category) || "Genel",
        label: str(p.label),
        default_action: ACTIONS.includes(p.default_action) ? p.default_action : "Degisti",
        has_detail_input: !!p.has_detail_input,
        detail_placeholder: str(p.detail_placeholder) || null,
        sort_order: ((last?.[0]?.sort_order as number) ?? 0) + 1,
        is_active: true,
      }).select().single();
    }
    case "quick.delete":
      return db.from("quick_maintenance_items").delete().eq("id", p.id);

    /* ---- Hatırlatıcılar (next_km generated: gönderme!) ---- */
    case "reminders.list":
      return db.from("maintenance_reminders").select("*").eq("customer_id", p.customer_id).order("created_at", { ascending: false });
    case "reminders.create":
      return db.from("maintenance_reminders").insert({
        customer_id: p.customer_id,
        reminder_type: str(p.reminder_type) || "diger",
        title: str(p.title),
        last_km: parseKm(p.last_km),
        interval_km: parseKm(p.interval_km),
        is_active: true,
      }).select().single();
    case "reminders.update": {
      const patch = pick(p.patch, ["title", "last_km", "interval_km", "is_active"]);
      if ("last_km" in patch) patch.last_km = parseKm(patch.last_km);
      if ("interval_km" in patch) patch.interval_km = parseKm(patch.interval_km);
      return db.from("maintenance_reminders").update(patch).eq("id", p.id);
    }
    case "reminders.delete":
      return db.from("maintenance_reminders").delete().eq("id", p.id);

    /* ---- Kampanyalar ---- */
    case "campaigns.list":
      return db.from("campaigns").select("*").order("sort_order").order("created_at", { ascending: false });
    case "campaigns.save": {
      const row = {
        title: str(p.title), description: str(p.description) || null, badge_text: String(str(p.badge_text) ?? "").trim(),
        image_url: str(p.image_url) || null, is_active: !!p.is_active, sort_order: num(p.sort_order) ?? 0,
      };
      if (row.is_active) {
        let q = db.from("campaigns").select("id", { count: "exact", head: true }).eq("is_active", true);
        if (p.id) q = q.neq("id", p.id);
        const { count } = await q;
        if ((count ?? 0) >= 5) return { data: null, error: { message: "En fazla 5 aktif kampanya olabilir." } };
      }
      return p.id ? db.from("campaigns").update(row).eq("id", p.id) : db.from("campaigns").insert(row);
    }
    case "campaigns.delete":
      return db.from("campaigns").delete().eq("id", p.id);

    /* ---- Dükkan ---- */
    case "shop.get":
      return db.from("shop_settings").select("*").eq("id", 1).maybeSingle();
    case "shop.save":
      return db.from("shop_settings").upsert({
        id: 1, ...pick(p, ["shop_name", "phone", "whatsapp", "address", "maps_url", "working_hours"]),
        updated_at: new Date().toISOString(),
      });
  }
  return { data: null, error: { message: "Bilinmeyen işlem." } };
}

export async function POST(req: Request) {
  if (!isAuthed(req)) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body?.action) return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });
  const { data, error } = (await run(body.action, body.payload ?? {})) as { data: unknown; error: { message: string } | null };
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ data: data ?? null });
}
