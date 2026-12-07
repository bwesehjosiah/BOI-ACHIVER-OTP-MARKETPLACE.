"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function requireAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=%2Fadmin");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "admin") redirect("/account?access=denied");
  return supabase;
}

function readService(formData: FormData) {
  const provider_code = String(formData.get("provider_code") ?? "").trim().toLowerCase();
  const provider_service_id = String(formData.get("provider_service_id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const country_code = String(formData.get("country_code") ?? "").trim().toUpperCase();
  const priceText = String(formData.get("price_naira") ?? "").trim();
  const price = Number(priceText);

  if (!/^[a-z0-9_-]{2,40}$/.test(provider_code)) throw new Error("Enter a valid provider code.");
  if (!provider_service_id || provider_service_id.length > 120) throw new Error("Enter a valid provider service ID.");
  if (name.length < 2 || name.length > 100) throw new Error("Service name must be 2–100 characters.");
  if (!/^[A-Z]{2}$/.test(country_code)) throw new Error("Use a two-letter ISO country code, such as NG or US.");
  if (!Number.isFinite(price) || price < 0 || price > 100000000 || !/^\d+(\.\d{1,2})?$/.test(priceText)) {
    throw new Error("Enter a valid NGN price with no more than two decimal places.");
  }

  return {
    provider_code,
    provider_service_id,
    name,
    country_code,
    price_kobo: Math.round(price * 100),
  };
}

export async function createService(formData: FormData) {
  const supabase = await requireAdmin();
  let service: ReturnType<typeof readService>;
  try {
    service = readService(formData);
  } catch {
    redirect("/admin?service_error=invalid#services");
  }

  const { error } = await supabase.from("services").insert({ ...service, is_active: false });
  if (error) redirect("/admin?service_error=save#services");
  revalidatePath("/admin");
  redirect("/admin?service=created#services");
}

export async function updateService(formData: FormData) {
  const supabase = await requireAdmin();
  const id = String(formData.get("service_id") ?? "");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    redirect("/admin?service_error=invalid#services");
  }

  let service;
  try {
    service = readService(formData);
  } catch {
    redirect("/admin?service_error=invalid#services");
  }

  const is_active = String(formData.get("is_active") ?? "false") === "true";
  const { error } = await supabase.from("services").update({ ...service, is_active }).eq("id", id);
  if (error) redirect("/admin?service_error=save#services");
  revalidatePath("/admin");
  redirect("/admin?service=updated#services");
}


export async function saveDefaultMarkup(formData: FormData) {
  const supabase = await requireAdmin();
  const value = String(formData.get("default_markup_percent") ?? "").trim();
  const markup = Number(value);
  if (!/^\\d+(\\.\\d{1,2})?$/.test(value) || !Number.isFinite(markup) || markup < 0 || markup > 1000) {
    redirect("/admin?pricing=invalid#pricing");
  }
  const { data: { user } } = await supabase.auth.getUser();
  const { error } = await supabase.from("marketplace_settings").upsert({
    singleton: true,
    default_markup_percent: markup,
    updated_at: new Date().toISOString(),
    updated_by: user?.id ?? null,
  }, { onConflict: "singleton" });
  if (error) redirect("/admin?pricing=error#pricing");
  revalidatePath("/admin");
  revalidatePath("/");
  redirect("/admin?pricing=saved#pricing");
}

export async function saveProviderPriceRule(formData: FormData) {
  const supabase = await requireAdmin();
  const provider_code = String(formData.get("provider_code") ?? "bypassservice").trim().toLowerCase();
  const provider_service_id = String(formData.get("provider_service_id") ?? "").trim();
  const catalogue_type = String(formData.get("catalogue_type") ?? "");
  const country_name = String(formData.get("country_name") ?? "").trim();
  const service_name = String(formData.get("service_name") ?? "").trim();
  const markupText = String(formData.get("markup_percent") ?? "").trim();
  const fixedText = String(formData.get("customer_price_naira") ?? "").trim();
  const markup = markupText === "" ? null : Number(markupText);
  const fixed = fixedText === "" ? null : Number(fixedText);
  if (!/^[a-z0-9_-]{2,40}$/.test(provider_code) || !provider_service_id || provider_service_id.length > 120 ||
      !["global", "usa1", "usa2", "usa3"].includes(catalogue_type) ||
      !country_name || country_name.length > 100 || service_name.length < 2 || service_name.length > 100 ||
      (markup !== null && (!Number.isFinite(markup) || markup < 0 || markup > 1000 || !/^\\d+(\\.\\d{1,2})?$/.test(markupText))) ||
      (fixed !== null && (!Number.isFinite(fixed) || fixed < 0 || fixed > 100000000 || !/^\\d+(\\.\\d{1,2})?$/.test(fixedText))) ||
      (markup !== null && fixed !== null)) {
    redirect("/admin?pricing=invalid#pricing");
  }
  const { error } = await supabase.from("provider_price_rules").upsert({
    provider_code, provider_service_id, catalogue_type, country_name, service_name,
    markup_percent: markup,
    customer_price_kobo: fixed === null ? null : Math.round(fixed * 100),
    is_active: true,
    updated_at: new Date().toISOString(),
  }, { onConflict: "provider_code,provider_service_id,catalogue_type,country_name" });
  if (error) redirect("/admin?pricing=error#pricing");
  revalidatePath("/admin");
  revalidatePath("/");
  redirect("/admin?pricing=rule_saved#pricing");
}

export async function toggleProviderPriceRule(formData: FormData) {
  const supabase = await requireAdmin();
  const id = String(formData.get("rule_id") ?? "");
  const is_active = String(formData.get("is_active") ?? "") === "true";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    redirect("/admin?pricing=invalid#pricing");
  }
  const { error } = await supabase.from("provider_price_rules").update({ is_active, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) redirect("/admin?pricing=error#pricing");
  revalidatePath("/admin");
  revalidatePath("/");
  redirect("/admin?pricing=rule_saved#pricing");
}
