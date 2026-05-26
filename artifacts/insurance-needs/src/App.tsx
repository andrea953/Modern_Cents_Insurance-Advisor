import { useEffect, useRef } from "react";
import {
  ClerkProvider,
  SignIn,
  SignUp,
  Show,
  useClerk,
  useAuth,
  useUser,
  RedirectToSignIn,
} from "@clerk/react";
import { Button } from "@/components/ui/button";
import { publishableKeyFromHost } from "@clerk/react/internal";
import { shadcn } from "@clerk/themes";
import {
  Switch,
  Route,
  Redirect,
  useLocation,
  Router as WouterRouter,
} from "wouter";
import { QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { CurrencyProvider } from "@/components/currency-provider";
import { LandingPage } from "@/pages/LandingPage";
import { ClientsPage } from "@/pages/ClientsPage";
import { ClientEditorPage } from "@/pages/ClientEditorPage";
import NotFound from "@/pages/not-found";

const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);

const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

if (!clerkPubKey) {
  throw new Error("Missing VITE_CLERK_PUBLISHABLE_KEY");
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: "clerk",
  options: {
    logoPlacement: "inside" as const,
    logoLinkUrl: basePath || "/",
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: "hsl(252 75% 65%)",
    colorForeground: "hsl(245 35% 14%)",
    colorMutedForeground: "hsl(245 15% 45%)",
    colorDanger: "hsl(348 75% 55%)",
    colorBackground: "hsl(0 0% 100%)",
    colorInput: "hsl(0 0% 100%)",
    colorInputForeground: "hsl(245 35% 14%)",
    colorNeutral: "hsl(240 25% 90%)",
    fontFamily: "'Inter', system-ui, sans-serif",
    borderRadius: "0.625rem",
  },
  elements: {
    rootBox: "w-full flex justify-center",
    cardBox:
      "bg-white rounded-2xl w-[440px] max-w-full overflow-hidden shadow-xl border border-[hsl(240_25%_90%)]",
    card: "!shadow-none !border-0 !bg-transparent !rounded-none",
    footer: "!shadow-none !border-0 !bg-transparent !rounded-none",
    headerTitle: "text-[hsl(245_35%_14%)] font-semibold",
    headerSubtitle: "text-[hsl(245_15%_45%)]",
    socialButtonsBlockButtonText: "text-[hsl(245_35%_14%)] font-medium",
    formFieldLabel: "text-[hsl(245_35%_14%)] font-medium",
    formFieldInput: "bg-white",
    formButtonPrimary:
      "bg-[hsl(252_75%_65%)] hover:bg-[hsl(252_75%_60%)] text-white font-medium",
    socialButtonsBlockButton:
      "bg-white border border-[hsl(240_25%_90%)] hover:bg-[hsl(230_40%_96%)]",
    footerActionLink: "text-[hsl(252_75%_55%)] hover:text-[hsl(252_75%_45%)] font-medium",
    footerActionText: "text-[hsl(245_15%_45%)]",
    dividerText: "text-[hsl(245_15%_45%)]",
    dividerLine: "bg-[hsl(240_25%_90%)]",
    identityPreviewEditButton: "text-[hsl(252_75%_55%)]",
    formFieldSuccessText: "text-[hsl(160_60%_40%)]",
    alertText: "text-[hsl(245_35%_14%)]",
    alert: "bg-[hsl(230_40%_96%)] border border-[hsl(240_25%_90%)]",
    logoBox: "flex justify-center",
    logoImage: "h-12 w-12 rounded-lg",
    footerAction: "py-2",
    otpCodeFieldInput: "bg-white border border-[hsl(240_25%_90%)]",
    formFieldRow: "",
    main: "",
  },
};

function SignInPage() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4">
      <SignIn
        routing="path"
        path={`${basePath}/sign-in`}
        signUpUrl={`${basePath}/sign-up`}
        forceRedirectUrl={`${basePath}/clients`}
      />
    </div>
  );
}

function SignUpPage() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4">
      <SignUp
        routing="path"
        path={`${basePath}/sign-up`}
        signInUrl={`${basePath}/sign-in`}
        forceRedirectUrl={`${basePath}/clients`}
      />
    </div>
  );
}

function AuthLoading() {
  return (
    <div className="min-h-[100dvh] flex items-center justify-center bg-background text-muted-foreground text-sm">
      Loading…
    </div>
  );
}

function HomeRedirect() {
  const { isLoaded } = useAuth();
  if (!isLoaded) return <AuthLoading />;
  return (
    <>
      <Show when="signed-in">
        <Redirect to="/clients" />
      </Show>
      <Show when="signed-out">
        <LandingPage />
      </Show>
    </>
  );
}

const ALLOWED_EMAIL_DOMAINS = (
  import.meta.env.VITE_ALLOWED_EMAIL_DOMAINS || "moderncents.ca"
)
  .split(",")
  .map((d: string) => d.trim().toLowerCase().replace(/^@/, ""))
  .filter(Boolean);

function emailIsAllowed(email: string | null | undefined): boolean {
  if (!email) return false;
  const at = email.lastIndexOf("@");
  if (at < 0) return false;
  const host = email.slice(at + 1).toLowerCase();
  return ALLOWED_EMAIL_DOMAINS.some(
    (d: string) => host === d || host.endsWith(`.${d}`),
  );
}

function AccessRestricted() {
  const { signOut } = useClerk();
  const { user } = useUser();
  const email = user?.primaryEmailAddress?.emailAddress;
  return (
    <div className="min-h-[100dvh] flex items-center justify-center bg-background px-4">
      <div className="max-w-md w-full bg-white rounded-2xl border border-border shadow-xl p-8 text-center">
        <h1 className="font-display text-2xl font-semibold mb-2">
          Access restricted
        </h1>
        <p className="text-sm text-muted-foreground mb-1">
          This workspace is only available to authorized email addresses.
        </p>
        {email && (
          <p className="text-xs text-muted-foreground mb-6">
            You are signed in as <span className="font-medium">{email}</span>.
          </p>
        )}
        <p className="text-xs text-muted-foreground mb-6">
          Allowed: {ALLOWED_EMAIL_DOMAINS.map((d: string) => `@${d}`).join(", ")}
        </p>
        <Button onClick={() => signOut({ redirectUrl: basePath || "/" })}>
          Sign out
        </Button>
      </div>
    </div>
  );
}

function AllowlistGate({ children }: { children: React.ReactNode }) {
  const { isLoaded, user } = useUser();
  if (!isLoaded) return <AuthLoading />;
  const email = user?.primaryEmailAddress?.emailAddress;
  if (!emailIsAllowed(email)) return <AccessRestricted />;
  return <>{children}</>;
}

function Protected({ children }: { children: React.ReactNode }) {
  const { isLoaded } = useAuth();
  if (!isLoaded) return <AuthLoading />;
  return (
    <>
      <Show when="signed-in">
        <AllowlistGate>{children}</AllowlistGate>
      </Show>
      <Show when="signed-out">
        <RedirectToSignIn />
      </Show>
    </>
  );
}

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const qc = useQueryClient();
  const prev = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const unsubscribe = addListener(({ user }) => {
      const uid = user?.id ?? null;
      if (prev.current !== undefined && prev.current !== uid) qc.clear();
      prev.current = uid;
    });
    return unsubscribe;
  }, [addListener, qc]);
  return null;
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();
  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      localization={{
        signIn: {
          start: {
            title: "Welcome back",
            subtitle: "Sign in to Modern CENTS",
          },
        },
        signUp: {
          start: {
            title: "Create your account",
            subtitle: "Start analyzing insurance needs in minutes",
          },
        },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <ClerkQueryClientCacheInvalidator />
        <ThemeProvider defaultTheme="light">
          <CurrencyProvider>
            <TooltipProvider>
              <Switch>
                <Route path="/" component={HomeRedirect} />
                <Route path="/sign-in/*?" component={SignInPage} />
                <Route path="/sign-up/*?" component={SignUpPage} />
                <Route path="/clients">
                  <Protected>
                    <ClientsPage />
                  </Protected>
                </Route>
                <Route path="/clients/:id">
                  <Protected>
                    <ClientEditorPage />
                  </Protected>
                </Route>
                <Route component={NotFound} />
              </Switch>
              <Toaster />
            </TooltipProvider>
          </CurrencyProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

function App() {
  return (
    <WouterRouter base={basePath}>
      <ClerkProviderWithRoutes />
    </WouterRouter>
  );
}

export default App;
