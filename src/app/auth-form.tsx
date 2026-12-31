"use client";

import { ArrowRight, Eye, EyeOff, LockKeyhole, LogOut, Mail } from "lucide-react";
import { useState, type FormEvent } from "react";

function useAuthRequest() {
  const [isPending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(path: string, body: object, failure: string) {
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/auth/" + path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15000),
      });
      if (response.ok) return window.location.replace("/");
      if (response.status === 429) setError("Too many attempts. Try again in a minute.");
      else if (response.status >= 500) setError("The service is unavailable. Please try again.");
      else setError(failure);
    } catch {
      setError("Could not reach EnLoop. Check your connection and try again.");
    }
    setPending(false);
  }
  return { submit, isPending, error, clearError: () => setError("") };
}

function Password({ isNew }: { isNew: boolean }) {
  const [isVisible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor="password">Password</label>
      <span className="field">
        <LockKeyhole aria-hidden="true" />
        <input id="password" name="password" placeholder={isNew ? "At least 12 characters" : "Your password"}
          type={isVisible ? "text" : "password"} minLength={isNew ? 12 : 1} maxLength={128}
          autoComplete={isNew ? "new-password" : "current-password"} required />
        <button type="button" onClick={() => setVisible(!isVisible)}
          aria-label={isVisible ? "Hide password" : "Show password"}>
          {isVisible ? <EyeOff /> : <Eye />}
        </button>
      </span>
    </div>
  );
}

export function AuthForm() {
  const [isNew, setNew] = useState(false);
  const { submit, isPending, error, clearError } = useAuthRequest();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const email = String(fields.get("email")).trim();
    const password = fields.get("password");
    if (!isNew) return submit("sign-in/email", { email, password }, "Check your email and password.");
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return submit("sign-up/email", { email, password, name: email.split("@")[0], timeZone },
      "Could not create an account. Check your details or try signing in.");
  }

  function switchMode() {
    clearError();
    setNew(!isNew);
  }

  return (
    <section className="content">
      <h1>{isNew ? "Create your account" : "Welcome back"}</h1>
      <p>{isNew ? "Start your English practice routine." : "Sign in to your EnLoop account."}</p>
      <form method="post" onSubmit={handleSubmit}>
        <label>Email
          <span className="field">
            <Mail aria-hidden="true" />
            <input name="email" type="email" autoComplete="email" placeholder="you@example.com" required />
          </span>
        </label>
        <Password key={String(isNew)} isNew={isNew} />
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={isPending}>
          {isPending ? "Please wait…" : isNew ? "Create account" : "Sign in"} <ArrowRight />
        </button>
      </form>
      <p className="switch">{isNew ? "Already have an account?" : "New to EnLoop?"}{" "}
        <button disabled={isPending} onClick={switchMode}>{isNew ? "Sign in" : "Create account"}</button>
      </p>
    </section>
  );
}

export function SignOut() {
  const { submit, isPending, error } = useAuthRequest();
  return (
    <>
      {error && <p role="alert">{error}</p>}
      <button className="primary" disabled={isPending}
        onClick={() => submit("sign-out", {}, "Unable to sign out. Try again.")}>
        <LogOut /> {isPending ? "Signing out…" : "Sign out"}
      </button>
    </>
  );
}
