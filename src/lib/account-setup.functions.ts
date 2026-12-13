import { createServerFn } from "@tanstack/react-start";

/** Creates the signed-in user's profile, demo credit and roles if the sign-in hook has not yet (older sessions). */
export const ensureAccount = createServerFn({ method: "POST" }).handler(async () => {
  const { getRequest } = await import("@tanstack/react-start/server");
  const { lovable } = await import("@/integrations/lovable.server");
  const request = getRequest();
  const session = request ? await lovable.auth.getClientSession({ request }) : null;
  if (!session) throw new Error("Sign in required");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.rpc("provision_user", {
    _uid: session.user.id,
    _email: session.user.email ?? "",
    _name: session.user.name ?? "",
  });
  if (error) throw new Error("Your account could not be prepared. Please try again.");
  return { ok: true };
});
