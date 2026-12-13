import { useWebsite } from "@/components/website-provider";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/brand";
import { useSessionUser } from "@/hooks/use-platform";
import { SUPPORT_EMAIL, SUPPORT_WHATSAPP, SUPPORT_WHATSAPP_URL } from "@/lib/support";

export function SiteHeader() {
  const {content}=useWebsite();
  const { data: user } = useSessionUser();
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur-md">
      <div className="mx-auto grid h-16 max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-10">
          <Logo />
          <nav className="hidden items-center gap-6 text-sm text-muted-foreground lg:flex" aria-label="Main">
            <a href="/#services" className="hover:text-foreground">{content.nav_services || "Services"}</a>
            <a href="/#markets" className="hover:text-foreground">{content.nav_markets || "Market insights"}</a>
            <a href="/#why-us" className="hover:text-foreground">{content.nav_why || "Why choose us"}</a>
            <a href="/#faq" className="hover:text-foreground">{content.nav_faq || "FAQ"}</a>
          </nav>
        </div>
        <div className="hidden items-center gap-2 sm:flex">
          {user ? (
            <Button asChild size="sm">
              <Link to="/dashboard">My dashboard</Link>
            </Button>
          ) : (
            <>
              <Button asChild size="sm" variant="ghost">
                <Link to="/auth">Login</Link>
              </Button>
              <Button asChild size="sm">
                <Link to="/auth" search={{ mode: "register" }}>
                  Get Started
                </Link>
              </Button>
            </>
          )}
        </div>
        <Button type="button" variant="outline" size="icon" className="size-11 sm:hidden" aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen} aria-controls="mobile-site-menu" onClick={() => setMenuOpen(open => !open)}>
          {menuOpen ? <X /> : <Menu />}
        </Button>
      </div>
      {menuOpen && (
        <nav id="mobile-site-menu" aria-label="Mobile main" className="space-y-3 border-t px-4 py-4 sm:hidden">
          <div className="grid grid-cols-2 gap-2">
            {user ? <Button asChild className="col-span-2 min-h-11"><Link to="/dashboard" onClick={() => setMenuOpen(false)}>My dashboard</Link></Button> : <>
              <Button asChild variant="outline" className="min-h-11"><Link to="/auth" onClick={() => setMenuOpen(false)}>Login</Link></Button>
              <Button asChild className="min-h-11"><Link to="/auth" search={{ mode: "register" }} onClick={() => setMenuOpen(false)}>Get Started</Link></Button>
            </>}
          </div>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <a href="/#services" className="rounded-md px-3 py-3 hover:bg-accent" onClick={() => setMenuOpen(false)}>{content.nav_services || "Services"}</a>
            <a href="/#markets" className="rounded-md px-3 py-3 hover:bg-accent" onClick={() => setMenuOpen(false)}>{content.nav_markets || "Market insights"}</a>
            <a href="/#why-us" className="rounded-md px-3 py-3 hover:bg-accent" onClick={() => setMenuOpen(false)}>{content.nav_why || "Why choose us"}</a>
            <a href="/#faq" className="rounded-md px-3 py-3 hover:bg-accent" onClick={() => setMenuOpen(false)}>{content.nav_faq || "FAQ"}</a>
          </div>
        </nav>
      )}
    </header>
  );
}

export function SiteFooter() {
  const {content}=useWebsite();
  const email=content.support_email || SUPPORT_EMAIL, whatsapp=content.support_whatsapp || SUPPORT_WHATSAPP;
  const whatsappUrl=content.support_whatsapp ? `https://wa.me/${whatsapp.replace(/\D/g,"")}` : SUPPORT_WHATSAPP_URL;
  return (
    <footer className="border-t bg-card/40">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <Logo />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted-foreground">
            {content.footer_text || "A forex trading platform with personal client accounts, a wallet and a market dashboard. This version runs on simulated balances and sample market data."}
          </p>
        </div>
        <div>
          <h3 className="text-sm font-semibold">Contact</h3>
          <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
            <li>
              Email:{" "}
              <a href={`mailto:${email}`} className="break-all hover:text-foreground">
                {email}
              </a>
            </li>
            <li>
              WhatsApp:{" "}
              <a href={whatsappUrl} target="_blank" rel="noreferrer" className="hover:text-foreground">
                {whatsapp}
              </a>
            </li>
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold">Legal</h3>
          <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
            <li><Link to="/risk-disclosure" className="hover:text-foreground">Risk disclosure</Link></li>
            <li><Link to="/terms" className="hover:text-foreground">Terms of use</Link></li>
            <li><Link to="/privacy" className="hover:text-foreground">Privacy policy</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t">
        <div className="mx-auto max-w-6xl space-y-3 px-4 py-6 text-xs leading-relaxed text-muted-foreground sm:px-6">
          <p>
            <span className="font-semibold text-foreground">Risk disclosure: </span>
            Trading foreign exchange on margin carries a high level of risk and may not be suitable for
            everyone. You can lose more than you put in. Nothing on this website is investment advice.
          </p>
          <p>
            <span className="font-semibold text-foreground">Simulation notice: </span>
            Account balances, deposits, withdrawals, trades and market prices on this platform are simulated
            for demonstration. No real money is held, traded or paid out, and no licence or regulatory
            authorisation is claimed.
          </p>
          <p>© {new Date().getFullYear()} Worldwide Forex Trading Company.</p>
        </div>
      </div>
    </footer>
  );
}

export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-semibold sm:text-4xl">{title}</h1>
        <div className="mt-6 space-y-4 text-sm leading-relaxed text-muted-foreground [&_h2]:pt-4 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-foreground">
          {children}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
