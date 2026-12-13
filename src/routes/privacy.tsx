import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/site-chrome";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy policy — Worldwide Forex Trading Company" },
      { name: "description", content: "How Worldwide Forex Trading Company handles the information you provide." },
      { property: "og:title", content: "Privacy policy — Worldwide Forex Trading Company" },
      { property: "og:description", content: "How Worldwide Forex Trading Company handles the information you provide." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <LegalPage title="Privacy policy">
      <p>This policy is a starting draft and should be reviewed by a qualified legal adviser before the platform is offered to the public.</p>
      <h2>What we collect</h2>
      <p>When you register we store your full name, email address and phone number, together with the simulated transactions and trades on your account.</p>
      <h2>Who can see it</h2>
      <p>Your information is visible to you and to platform administrators. Other clients cannot access it. Passwords are stored in hashed form and are never visible to anyone.</p>
      <h2>Your choices</h2>
      <p>You can update your name and phone number from your profile settings, and you can contact us to request removal of your account.</p>
    </LegalPage>
  );
}
