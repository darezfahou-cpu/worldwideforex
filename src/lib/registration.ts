import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";

export const PENDING_PROFILE_KEY = "pending-registration-details";

export const registrationSchema = z.object({
  full_name: z.string().trim().min(2, "Please enter your full name.").max(100, "Full name must be under 100 characters."),
  phone: z.string().trim().regex(/^\+?[\d\s()-]{7,20}$/, "Please enter a valid phone number."),
  country: z.string().trim().min(2, "Please enter your country.").max(80, "Country must be under 80 characters."),
});

// Details typed on Register are saved to the new customer's own profile after sign-in completes.
export async function savePendingRegistration(userId: string) {
  if (typeof window === "undefined") return;
  const raw = localStorage.getItem(PENDING_PROFILE_KEY);
  if (!raw) return;
  let parsed;
  try { parsed = registrationSchema.safeParse(JSON.parse(raw)); } catch { parsed = null; }
  if (!parsed?.success) { localStorage.removeItem(PENDING_PROFILE_KEY); return; }
  const { error } = await supabase.from("profiles").update(parsed.data).eq("id", userId);
  if (!error) localStorage.removeItem(PENDING_PROFILE_KEY);
}
