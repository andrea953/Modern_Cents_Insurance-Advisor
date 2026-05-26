import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Shield, TrendingUp, FileText, ArrowRight } from "lucide-react";
import logoUrl from "@assets/Big_logo_1779807447253.png";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

export function LandingPage() {
  const [, setLocation] = useLocation();
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="border-b border-border">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src={logoUrl} alt="Modern CENTS" className="w-10 h-10 rounded-lg object-cover shadow-sm" />
            <div>
              <p className="font-display font-semibold leading-tight">Modern <span className="text-primary">CENTS</span></p>
              <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-medium">Insurance needs analysis</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" onClick={() => setLocation("/sign-in")}>Sign in</Button>
            <Button onClick={() => setLocation("/sign-up")}>Get started</Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="max-w-5xl mx-auto px-6 pt-20 pb-16 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary text-secondary-foreground px-3 py-1 text-xs font-mono uppercase tracking-wider">
            Capital needs methodology
          </span>
          <h1 className="font-display text-5xl md:text-6xl font-semibold tracking-tight mt-6">
            Insurance planning,{" "}
            <span className="bg-gradient-to-br from-primary via-chart-4 to-accent bg-clip-text text-transparent">
              for every client
            </span>
          </h1>
          <p className="text-lg text-muted-foreground mt-6 max-w-2xl mx-auto">
            Calculate life, disability, and critical illness coverage gaps with a clean, advisor-grade workflow.
            Save individual client files, revisit anytime, and print a polished one-pager.
          </p>
          <div className="flex items-center justify-center gap-3 mt-8">
            <Button size="lg" onClick={() => setLocation("/sign-up")}>
              Create your account <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
            <Button size="lg" variant="outline" onClick={() => setLocation("/sign-in")}>
              I already have one
            </Button>
          </div>
        </section>

        <section className="max-w-5xl mx-auto px-6 pb-24">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { icon: Shield, title: "Life coverage gap", body: "Capital needs minus existing assets and policies, in one number." },
              { icon: TrendingUp, title: "Disability & CI", body: "Monthly income protection and critical illness lump-sum recommendations." },
              { icon: FileText, title: "Save per client", body: "Sign in with Google to keep every analysis organized in one place." },
            ].map(({ icon: Icon, title, body }) => (
              <div key={title} className="rounded-2xl border border-card-border bg-card p-6">
                <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-display text-lg font-semibold">{title}</h3>
                <p className="text-sm text-muted-foreground mt-1.5">{body}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground">
        Modern CENTS — illustrative analysis only. Not a substitute for licensed advice.
      </footer>
    </div>
  );
}
