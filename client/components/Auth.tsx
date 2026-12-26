import { useState, type FormEvent, type ReactNode } from "react";
import { Link, Navigate, useLocation } from "react-router";
import { api, ApiError } from "../api";
import { useSession } from "../context";
import { Icon } from "../art/Icon";
import { Brand, ErrorBox, useAction } from "./UI";
import { Scenery } from "./Hero";

type Mode = "signin" | "signup" | "forgot" | "reset";
const titles = {
  signin: "Welcome back",
  signup: "Create an account",
  forgot: "Forgot password?",
  reset: "Choose a new password",
};
const actions = {
  signin: "Sign in",
  signup: "Create account",
  forgot: "Email reset link",
  reset: "Save password",
};

function ProviderIcon({ provider }: { provider: "google" | "apple" }) {
  if (provider === "google")
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M22.6 12.2c0-.8-.1-1.6-.2-2.2H12v4.3h6a5.1 5.1 0 0 1-2.2 3.3v2.8h3.6a11 11 0 0 0 3.2-8.2z"
        />
        <path
          fill="#34A853"
          d="M12 23c3 0 5.5-1 7.4-2.6l-3.6-2.8a6.6 6.6 0 0 1-10-3.5H2.1v2.8A11 11 0 0 0 12 23z"
        />
        <path fill="#FBBC05" d="M5.8 14.1a6.5 6.5 0 0 1 0-4.2V7.1H2.1a11 11 0 0 0 0 9.8z" />
        <path
          fill="#EA4335"
          d="M12 5.4c1.7 0 3.1.6 4.3 1.7L19.5 4A10.7 10.7 0 0 0 12 1a11 11 0 0 0-9.9 6.1l3.7 2.8A6.6 6.6 0 0 1 12 5.4z"
        />
      </svg>
    );
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M16.9 1a5 5 0 0 1-4.8 5.5A5.2 5.2 0 0 1 16.9 1ZM20.8 8.3c-3.9 2.6-3 7.1.6 8.7-1 2.8-3.1 6-5.3 6-1.3 0-2.1-.9-3.9-.9-1.6 0-2.4.9-3.8.9C5.7 23 2 17.1 2 12.6 2 9.1 4.3 6 7.8 6c1.7 0 3.3 1.2 4.5 1.2 1.1 0 2.9-1.3 4.7-1.3 1.5 0 2.9.7 3.8 2.4Z" />
    </svg>
  );
}

export function AccountLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="account-page">
      <Brand />
      <section className="panel account-panel">
        <div className="account-banner">
          <Scenery />
        </div>
        <div className="account-body stack">
          <h1>{title}</h1>
          {children}
        </div>
      </section>
    </main>
  );
}

function redirectPath(pathname: string, params: URLSearchParams) {
  const dest = pathname.startsWith("/teams/") ? pathname : (params.get("next") ?? "");
  return /^\/(?:join\/[a-zA-Z0-9_-]{22}|teams\/[\da-f-]{36}(?:\/(?:activity|team|history))?)$/.test(dest)
    ? dest
    : "/";
}

export function AuthPage({ mode }: { mode: Mode }) {
  const session = useSession();
  const { search, pathname } = useLocation();
  const params = new URLSearchParams(search);
  const next = redirectPath(pathname, params);
  const suffix = next === "/" ? "" : "?next=" + encodeURIComponent(next);
  const token = params.get("token");
  const passwordIssue = mode === "reset" && (!token || params.has("error"));
  const [sent, setSent] = useState(false);
  const { busy, run, error, setError } = useAction();
  const [showPassword, setShowPassword] = useState(false);
  if (session.user && mode !== "reset") return <Navigate to={next} replace />;
  const normal = mode === "signup" || mode === "signin";
  const social = (provider: "google" | "apple") =>
    run(async () => {
      const { url } = await api<{ url: string }>("/auth/sign-in/social", "POST", {
        provider,
        callbackURL: next,
        errorCallbackURL: "/signin?error=oauth&next=" + encodeURIComponent(next),
      });
      window.location.assign(url);
    });
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const email = String(data.get("email") || "").trim();
    const password = String(data.get("password") || "");
    const name = String(data.get("name") || "").trim();
    void run(async () => {
      if (mode === "forgot") {
        await api("/auth/request-password-reset", "POST", { email, redirectTo: "/reset" });
        setSent(true);
      } else if (mode === "reset") {
        await api("/auth/reset-password", "POST", { token, newPassword: password });
        window.location.replace("/signin?updated=1");
      } else {
        if (mode === "signup" && !name) return setError("Enter a display name.");
        try {
          const result = await api<{ token: string | null }>(
            "/auth/" + (mode === "signin" ? "sign-in" : "sign-up") + "/email",
            "POST",
            { email, password, name, callbackURL: next },
          );
          if (!result.token && session.mail) setSent(true);
          else window.location.replace(next);
        } catch (e) {
          if (e instanceof ApiError && e.code === "EMAIL_NOT_VERIFIED") setSent(true);
          else throw e;
        }
      }
    });
  };

  if (sent)
    return (
      <AccountLayout title="Check your email">
        <p>
          {mode === "forgot"
            ? "If the address belongs to an account, you’ll receive a password reset link."
            : "Use the verification link in your inbox to continue."}
        </p>
        <a className="btn yellow" href={"/signin" + suffix}>
          Back to sign in
        </a>
      </AccountLayout>
    );
  if (passwordIssue || ((mode === "forgot" || mode === "reset") && !session.mail))
    return (
      <AccountLayout title="Reset password">
        <p>
          {session.mail
            ? "Your password link is invalid or has expired."
            : "Email recovery is not configured for this server."}
        </p>
        <Link className="btn paper" to={session.mail ? "/forgot" : "/signin"}>
          {session.mail ? "Request another link" : "Back to sign in"}
        </Link>
      </AccountLayout>
    );
  return (
    <AccountLayout title={titles[mode]}>
      {next.startsWith("/join/") && (
        <p className="callout">
          Your team invite will be waiting after you {mode === "signup" ? "sign up" : "sign in"}.
        </p>
      )}
      {params.has("updated") && (
        <div className="callout">Password saved. Sign in with your new password.</div>
      )}
      {normal && (
        <>
          <div className="social">
            {(["google", "apple"] as const).map((provider) => (
              <button
                type="button"
                className="btn paper"
                key={provider}
                disabled={busy || !session[provider]}
                title={session[provider] ? undefined : "Sign-in provider not configured on this server"}
                onClick={() => void social(provider)}
              >
                <ProviderIcon provider={provider} />
                {provider === "apple" ? "Apple" : "Google"}
              </button>
            ))}
          </div>
          {(!session.google || !session.apple) && (
            <small className="provider-note">
              {!session.google && !session.apple
                ? "Google and Apple sign-in aren’t configured on this server."
                : (!session.google ? "Google" : "Apple") + " sign-in isn’t configured on this server."}
            </small>
          )}
          <div className="separator">or use email</div>
        </>
      )}
      <form className="stack" onSubmit={submit} key={mode}>
        {mode === "signup" && (
          <label>
            Display name
            <input name="name" autoComplete="nickname" required maxLength={40} placeholder="Your name" />
          </label>
        )}
        {mode !== "reset" && (
          <label>
            Email address
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              placeholder="you@team.com"
            />
          </label>
        )}
        {mode !== "forgot" && (
          <div>
            <label htmlFor="password">{mode === "reset" ? "New password" : "Password"}</label>
            <div className="password-field">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                name="password"
                required
                minLength={mode === "signin" ? 1 : 10}
                maxLength={128}
                placeholder={mode === "signin" ? "Enter password" : "At least 10 characters"}
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
              />
              <button type="button" onClick={() => setShowPassword(!showPassword)}>
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>
        )}
        {mode === "signin" && session.mail && (
          <Link className="link" to="/forgot">
            Forgot password?
          </Link>
        )}
        <ErrorBox
          error={
            error ||
            (params.has("error")
              ? "Sign-in didn’t finish. Try again or use another sign-in method."
              : null)
          }
        />
        <button className="btn primary" disabled={busy}>
          {busy ? "Please wait…" : actions[mode]} <Icon name="arrow" />
        </button>
      </form>
      <p className="account-hint">
        {mode === "signin" ? "New here? " : mode === "signup" ? "Already registered? " : ""}
        <Link to={(mode === "signin" ? "/signup" : "/signin") + suffix} className="link">
          {mode === "signin" ? "Create an account" : "Sign in"}
        </Link>
      </p>
    </AccountLayout>
  );
}
