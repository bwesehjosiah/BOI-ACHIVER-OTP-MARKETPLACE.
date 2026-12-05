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
