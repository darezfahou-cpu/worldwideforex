// Created by the Lovable Auth integration. Edit to tune SDK options; it is
// only re-created when deleted.
import { createAuthServer, type AuthServer } from "@lovable.dev/lovable-auth-js/server";

import { AUTH_SETUP } from "@/integrations/auth/setup";

let instance: AuthServer | null = null;

export function getAuth(): AuthServer {
  if (!instance) {
    instance = createAuthServer({
      setup: AUTH_SETUP,
      trustRequestOrigin: true,
      errorURL: "/auth",
      hooks: {
        session: {
          create: {
            // Creates the customer's profile, demo balance and roles on first sign-in (idempotent).
            before: async ({ user }) => {
              if (!user.email) return;
              const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
              const { error } = await supabaseAdmin.rpc("provision_user", {
                _uid: user.id,
                _email: user.email,
                _name: user.name ?? "",
              });
              if (error) throw new Error(`Could not prepare the account: ${error.message}`);
            },
          },
        },
      },
    });
  }
  return instance;
}
