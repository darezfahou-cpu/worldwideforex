// Created by the Lovable Auth integration. Edit to tune SDK options; it is
// only re-created when deleted.
import { newAuthClient, type AuthClient } from "@lovable.dev/lovable-auth-js";

import { AUTH_SETUP } from "@/integrations/auth/setup";

export const authClient: AuthClient = newAuthClient({
  setup: AUTH_SETUP,
  rpInitiatedLogout: true,
});
