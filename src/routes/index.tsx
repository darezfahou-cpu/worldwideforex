import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/components/home-page";
const description =
  "Trade the global markets with confidence. Open a personal account, manage your wallet and practise forex trading on a simulated platform.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Worldwide Forex Trading Company — Trade the Global Markets With Confidence" },
      { name: "description", content: description },
      { property: "og:title", content: "Worldwide Forex Trading Company" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

