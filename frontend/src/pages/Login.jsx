import { useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MoonStars, Sparkle, ShieldCheck, Warning } from "@phosphor-icons/react";
import { api } from "@/lib/api";

const Login = () => {
  const { user, isAdmin, loading, signIn, signUp, resetPassword, refreshClaims } = useAuth();
  const location = useLocation();
  const [mode, setMode] = useState("signin"); // signin | signup | forgot | bootstrap
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false);

  if (loading) return <SplashLoader />;
  if (user && isAdmin) return <Navigate to={location.state?.from || "/dashboard"} replace />;
  if (user && !isAdmin) return <NotAdminScreen email={user.email} onBootstrap={() => setMode("bootstrap")} bootstrapMode={mode === "bootstrap"} email0={email} setEmail={setEmail} secret={secret} setSecret={setSecret} refreshClaims={refreshClaims} />;

  const doSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      if (mode === "signin") {
        await signIn(email.trim(), password);
        toast.success("Signed in");
      } else if (mode === "signup") {
        await signUp(email.trim(), password);
        toast.success("Account created — please contact the admin to grant you access.");
      } else if (mode === "forgot") {
        await resetPassword(email.trim());
        toast.success("Password reset email sent (if the account exists).");
        setMode("signin");
      }
    } catch (err) {
      toast.error(err?.message || "Authentication failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-6" data-testid="login-page">
      <div className="w-full max-w-md">
        <div className="flex items-center gap-3 mb-8 justify-center">
          <div className="h-11 w-11 rounded-lg bg-primary/20 border border-primary/40 flex items-center justify-center">
            <MoonStars size={22} weight="duotone" className="text-primary" />
          </div>
          <div>
            <div className="text-lg font-semibold">Astro<span className="text-primary">Admin</span></div>
            <div className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Control Center</div>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-6 space-y-5">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Reset password"}
            </h1>
            <p className="text-xs text-muted-foreground mt-1">
              {mode === "signin"
                ? "Enter your admin credentials to continue."
                : mode === "signup"
                ? "New here? Create an account and ask an existing admin to grant you access."
                : "We'll email you a password reset link."}
            </p>
          </div>

          <form onSubmit={doSubmit} className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Email</Label>
              <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" data-testid="login-email" />
            </div>
            {mode !== "forgot" && (
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Password</Label>
                <Input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" data-testid="login-password" />
              </div>
            )}
            <Button type="submit" disabled={busy} className="w-full bg-primary hover:bg-primary/90" data-testid="login-submit">
              {busy ? "Please wait…" :
                mode === "signin" ? "Sign in" :
                mode === "signup" ? "Create account" : "Send reset email"}
            </Button>
          </form>

          <div className="text-xs text-muted-foreground text-center space-x-3">
            {mode !== "signin" && (
              <button type="button" onClick={() => setMode("signin")} className="underline hover:text-foreground" data-testid="login-goto-signin">Sign in</button>
            )}
            {mode !== "signup" && (
              <button type="button" onClick={() => setMode("signup")} className="underline hover:text-foreground" data-testid="login-goto-signup">Create account</button>
            )}
            {mode !== "forgot" && (
              <button type="button" onClick={() => setMode("forgot")} className="underline hover:text-foreground" data-testid="login-goto-forgot">Forgot password</button>
            )}
          </div>

          <div className="text-[11px] text-muted-foreground border-t border-border pt-4 flex items-start gap-2">
            <ShieldCheck size={14} className="text-primary flex-shrink-0 mt-0.5" />
            <div>
              Authentication is powered by Firebase. Only users with the <b>admin</b> role can access the panel.
              Contact an existing admin to be granted access after signing up.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const NotAdminScreen = ({ email, onBootstrap, bootstrapMode, email0, setEmail, secret, setSecret, refreshClaims }) => {
  const { signOut } = useAuth();
  const [busy, setBusy] = useState(false);

  const doBootstrap = async () => {
    setBusy(true);
    try {
      const body = { email };
      if (secret) body.secret = secret;
      await api.post("/auth/bootstrap-admin", body);
      toast.success("Admin claim granted! Refreshing session…");
      // token must refresh to pick up new claim
      await refreshClaims();
      window.location.reload();
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Failed to bootstrap admin");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-6" data-testid="not-admin-page">
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center">
            <Warning size={22} weight="duotone" className="text-amber-400" />
          </div>
          <div>
            <h1 className="text-lg font-semibold">Not an admin</h1>
            <p className="text-xs text-muted-foreground">Signed in as <b>{email}</b>, but this account has no admin access.</p>
          </div>
        </div>

        {!bootstrapMode ? (
          <>
            <p className="text-sm text-muted-foreground">
              Ask an existing admin to grant you access. If you're the very first admin, use the bootstrap flow.
            </p>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => signOut()} className="flex-1 border-border" data-testid="not-admin-signout">Sign out</Button>
              <Button onClick={onBootstrap} className="flex-1 bg-primary hover:bg-primary/90" data-testid="not-admin-bootstrap">Bootstrap first admin</Button>
            </div>
          </>
        ) : (
          <>
            <div className="space-y-2 text-sm">
              <p className="text-muted-foreground">The backend can grant you admin if <b>either</b> of these is true:</p>
              <ul className="list-disc pl-5 text-muted-foreground space-y-1 text-xs">
                <li>Your email matches <code className="text-foreground">FIREBASE_BOOTSTRAP_ADMIN_EMAIL</code> and no admin exists yet.</li>
                <li>You provide the <code className="text-foreground">BOOTSTRAP_ADMIN_SECRET</code> value.</li>
              </ul>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Bootstrap secret (optional)</Label>
              <Input type="password" value={secret} onChange={(e) => setSecret(e.target.value)} placeholder="BOOTSTRAP_ADMIN_SECRET" data-testid="bootstrap-secret" />
            </div>
            <Button onClick={doBootstrap} disabled={busy} className="w-full bg-primary hover:bg-primary/90" data-testid="bootstrap-submit">
              {busy ? "Granting…" : "Grant me admin"}
            </Button>
          </>
        )}
      </div>
    </div>
  );
};

const SplashLoader = () => (
  <div className="min-h-screen bg-background text-foreground flex items-center justify-center" data-testid="splash-loader">
    <div className="flex items-center gap-3 text-muted-foreground">
      <Sparkle size={20} weight="duotone" className="text-primary animate-pulse" />
      <span className="text-sm">Loading…</span>
    </div>
  </div>
);

export default Login;
export { SplashLoader };
