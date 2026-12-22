"use client";

import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { sessionChanged } from "@/lib/auth/use-signed-in";
import { useReady } from "@/lib/use-ready";
import { cn } from "@/lib/utils";
import { NeedsJavaScript } from "@/components/needs-javascript";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";

type Mode = "in" | "new" | "reset";

const WORDS: Record<Mode, { title: string; button: string; busy: string }> = {
  in: { title: "Sign in", button: "Sign in", busy: "Signing you in…" },
  new: { title: "Create an account", button: "Create account", busy: "Creating your account…" },
  reset: { title: "Reset your password", button: "Send me a link", busy: "Sending…" },
};

/** Google refuses to open inside other apps' built-in browsers, so don't offer it there. */
const insideAnApp = () => /Instagram|FBAN|FBAV|FB_IAB|Line\//.test(navigator.userAgent);
const never = () => () => {};

const link = "tap underline underline-offset-4 hover:text-navy-700";

export function SignInPanel({ redirectTo }: { redirectTo?: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("in");
  const [email, setEmail] = useState("");
  const [visible, setVisible] = useState(false);
  const [working, setWorking] = useState<"" | "google" | "form">("");
  const [problem, setProblem] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [leaving, startLeaving] = useTransition();
  const google = !useSyncExternalStore(never, insideAnApp, () => false);
  const busy = working !== "" || leaving;
  const ready = useReady();

  // Fetched as soon as the form appears: Google's window has to open the
  // moment it's asked for, or the browser blocks it.
  useEffect(() => void import("@/lib/auth/client"), []);

  const change = (next: Mode) => {
    setMode(next);
    setProblem("");
    setSentTo("");
    setVisible(false);
  };

  async function run(kind: "google" | "form", form?: FormData) {
    const auth = await import("@/lib/auth/client");
    setWorking(kind);
    setProblem("");
    try {
      const value = (name: string) => String(form?.get(name) ?? "").trim();
      if (kind === "google") await auth.withGoogle();
      else if (mode === "reset") {
        await auth.sendReset(value("email"));
        setEmail(value("email"));
        return setSentTo(value("email"));
      } else if (mode === "new") await auth.createAccount(value("name"), value("email"), String(form?.get("password")));
      else await auth.withPassword(value("email"), String(form?.get("password")));

      sessionChanged();
      startLeaving(() => {
        if (redirectTo) router.replace(redirectTo);
        router.refresh();
      });
    } catch (error) {
      setProblem(auth.explain(error));
    } finally {
      setWorking("");
    }
  }

  const words = WORDS[mode];

  if (sentTo) {
    return (
      <div>
        <h2 className="font-display text-3xl leading-tight">Check your email</h2>
        <p className="mt-4 leading-relaxed text-ink-soft">
          If {sentTo} has an account with us, a link to choose a new password is on its way. It can take a minute,
          and sometimes lands in spam.
        </p>
        <Button variant="outline" size="lg" className="mt-7" onClick={() => change("in")}>
          Back to sign in
        </Button>
      </div>
    );
  }

  return (
    <div>
      <h2 className="font-display text-3xl leading-tight">{words.title}</h2>
      <NeedsJavaScript />

      {google && mode !== "reset" && (
        <>
          <Button variant="outline" size="lg" className="mt-7 w-full" disabled={busy} onClick={() => run("google")}>
            <GoogleMark />
            {working === "google" ? "Waiting for Google…" : "Continue with Google"}
          </Button>
          <div className="mt-6 flex items-center gap-4 text-sm text-ink-faint before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
            or
          </div>
        </>
      )}

      {/* Sent before we're listening, a form without a method would put the password in the address. */}
      <form
        method="post"
        className="mt-6 space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          void run("form", new FormData(event.currentTarget));
        }}
      >
        {mode === "new" && <Field label="Your name" name="name" autoComplete="name" required minLength={2} maxLength={80} />}
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          // Not `value`: that would rub out what was typed, or filled in for them, before we were ready.
          defaultValue={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        {mode !== "reset" && (
          <Field
            label="Password"
            name="password"
            type={visible ? "text" : "password"}
            autoComplete={mode === "new" ? "new-password" : "current-password"}
            required
            minLength={mode === "new" ? 8 : undefined}
            hint={mode === "new" ? "At least 8 characters." : undefined}
            aside={
              <button type="button" className="tap text-sm text-ink-faint hover:text-ink" onClick={() => setVisible((v) => !v)}>
                {visible ? "Hide" : "Show"}
              </button>
            }
          />
        )}
        <p role="alert" className="text-sm leading-relaxed text-red-600 empty:hidden">
          {problem}
        </p>
        <Button type="submit" size="lg" className={cn("w-full", !ready && "disabled:opacity-100")} disabled={busy || !ready}>
          {busy && working !== "google" ? words.busy : words.button}
        </Button>
      </form>

      <p className="mt-6 flex flex-wrap justify-between gap-x-6 gap-y-3 text-[15px] text-ink-soft">
        {mode === "in" ? (
          <>
            <span>
              New here?{" "}
              <button type="button" className={link} onClick={() => change("new")}>
                Create an account
              </button>
            </span>
            <button type="button" className={link} onClick={() => change("reset")}>
              Forgot your password?
            </button>
          </>
        ) : (
          <span>
            {mode === "new" && "Already have an account? "}
            <button type="button" className={link} onClick={() => change("in")}>
              {mode === "new" ? "Sign in" : "Back to sign in"}
            </button>
            {mode === "new" && (
              <span className="mt-3 block text-sm text-ink-faint">
                <Link href="/privacy" className="tap underline underline-offset-4 hover:text-ink">
                  What we keep, and why
                </Link>
              </span>
            )}
          </span>
        )}
      </p>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 18 18" className="h-4.5 w-4.5" aria-hidden>
      <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62Z" />
      <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.33-1.58-5.04-3.71H.96v2.33A9 9 0 0 0 9 18Z" />
      <path fill="#FBBC05" d="M3.96 10.71a5.41 5.41 0 0 1 0-3.42V4.96H.96a9 9 0 0 0 0 8.08l3-2.33Z" />
      <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A9 9 0 0 0 .96 4.96l3 2.33C4.67 5.16 6.66 3.58 9 3.58Z" />
    </svg>
  );
}
