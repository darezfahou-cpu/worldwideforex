import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { publicWebsiteSchema } from "./control-center";

const BUCKET = "deposit-instructions";

function imageExtension(type: string): "png" | "jpg" | "webp" | null {
  if (type === "image/png") return "png";
  if (type === "image/jpeg") return "jpg";
  if (type === "image/webp") return "webp";
  return null;
}

export const getDepositInstructions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({}))
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("public_website");
    if (error) throw new Error("Deposit instructions are unavailable right now.");
    const website = publicWebsiteSchema.parse(data);
    const path = website.content.deposit_image_path;
    if (!path) return { imageUrl: null };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: signed, error: signingError } = await supabaseAdmin.storage
      .from(BUCKET)
      .createSignedUrl(path, 300);
    if (signingError) throw new Error("The deposit image is unavailable right now.");
    return { imageUrl: signed.signedUrl };
  });

export const uploadDepositImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: FormData) => {
    if (!(input instanceof FormData)) throw new Error("Choose an image to upload.");
    const file = input.get("file");
    if (!(file instanceof File)) throw new Error("Choose an image to upload.");
    return { file };
  })
  .handler(async ({ context, data }) => {
    const { data: allowed, error: roleError } = await context.supabase.rpc("is_super_admin");
    if (roleError || !allowed) throw new Error("Super Admin permission required");
    const extension = imageExtension(data.file.type);
    if (!extension) throw new Error("Use a PNG, JPEG or WebP image.");
    if (data.file.size <= 0 || data.file.size > 5 * 1024 * 1024) {
      throw new Error("The image must be smaller than 5 MB.");
    }
    const path = `current.${extension}`;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: uploadError } = await supabaseAdmin.storage.from(BUCKET).upload(path, data.file, {
      contentType: data.file.type,
      upsert: true,
    });
    if (uploadError) throw new Error("The image could not be uploaded. Please try again.");
    const { data: signed, error: signingError } = await supabaseAdmin.storage
      .from(BUCKET)
      .createSignedUrl(path, 300);
    if (signingError) throw new Error("The image was uploaded but its preview is unavailable.");
    return { path, previewUrl: signed.signedUrl };
  });
