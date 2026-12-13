import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageTitle, Panel } from "@/components/panel";
import { StatusBadge } from "@/components/status-badge";
import { supabase } from "@/integrations/supabase/client";
import { accountId } from "@/lib/account";
import { dateTime } from "@/lib/format";
import { profileQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({ meta: [{ title: "Profile settings — Worldwide Forex Trading Company" }] }),
  component: ProfilePage,
});

function ProfilePage() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const { data: profile } = useQuery(profileQuery(user.id));
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name);
      setPhone(profile.phone);
    }
  }, [profile]);

  const save = useMutation({
    mutationFn: async () => {
      if (fullName.trim().length < 2) throw new Error("Please enter your full name.");
      if (phone.replace(/\D/g, "").length < 7) throw new Error("Please enter a valid phone number.");
      const { error } = await supabase
        .from("profiles")
        .update({ full_name: fullName.trim().slice(0, 100), phone: phone.trim().slice(0, 30) })
        .eq("id", user.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Profile updated");
      void queryClient.invalidateQueries({ queryKey: ["profile", user.id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const changePassword = useMutation({
    mutationFn: async () => {
      if (next.length < 8) throw new Error("Your new password needs at least 8 characters.");
      const { error } = await supabase.auth.updateUser({ password: next, current_password: current });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Password changed");
      setCurrent("");
      setNext("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <>
      <PageTitle title="Profile settings" subtitle="Your personal details and password." />
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Account">
          <dl className="space-y-3 text-sm">
            <Detail label="Account ID" value={profile ? accountId(profile.account_no) : "—"} />
            <Detail label="User ID" value={user.id} mono />
            <Detail label="Email address" value={profile?.email ?? "—"} />
            <Detail label="Member since" value={dateTime(profile?.created_at)} />
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Status</dt>
              <dd>{profile && <StatusBadge status={profile.status} />}</dd>
            </div>
          </dl>
        </Panel>

        <Panel title="Personal details">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate();
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="fullName">Full name</Label>
              <Input id="fullName" value={fullName} maxLength={100} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="phone">Phone number</Label>
              <Input id="phone" type="tel" value={phone} maxLength={30} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "Saving…" : "Save changes"}
            </Button>
          </form>
        </Panel>

        <Panel title="Change password">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              changePassword.mutate();
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="current">Current password</Label>
              <Input id="current" type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="next">New password</Label>
              <Input id="next" type="password" autoComplete="new-password" required maxLength={72} value={next} onChange={(e) => setNext(e.target.value)} />
            </div>
            <Button type="submit" variant="outline" disabled={changePassword.isPending}>
              {changePassword.isPending ? "Updating…" : "Update password"}
            </Button>
          </form>
        </Panel>
      </div>
    </>
  );
}

function Detail({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={mono ? "truncate text-right font-mono text-xs" : "truncate text-right font-medium"}>{value}</dd>
    </div>
  );
}
