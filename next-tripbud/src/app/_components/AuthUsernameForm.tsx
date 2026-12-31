"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { usernameSchema } from "@/contracts/auth";
import { StatusMessage } from "./StatusMessage";

interface AuthUsernameFormProps {
  mode: "login" | "signup";
}

interface FormStatus {
  kind: "error" | "success";
  message: string;
  linkHref?: string;
  linkLabel?: string;
}

export function AuthUsernameForm({ mode }: AuthUsernameFormProps) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<FormStatus | null>(null);

  const isLogin = mode === "login";
  const inputId = isLogin ? "login-username" : "signup-username";
  const heading = isLogin ? "Log In" : "Sign Up!";
  const endpoint = isLogin ? "/api/auth/login" : "/api/auth/signup";
  const buttonLabel = isLogin ? "Log In" : "Sign Up";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus(null);

    const parsed = usernameSchema.safeParse(username);
    if (!parsed.success) {
      setStatus({
        kind: "error",
        message: parsed.error.issues[0]?.message ?? "Invalid username.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: parsed.data }),
      });

      if (response.ok) {
        setStatus({ kind: "success", message: "Success!" });
        router.push("/dashboard");
        router.refresh();
        return;
      }

      const payload = (await response.json().catch(() => null)) as {
        error?: { code?: string; message?: string };
      } | null;

      if (isLogin && response.status === 404) {
        setStatus({
          kind: "error",
          message: "Username not found.",
          linkHref: "/signup",
          linkLabel: "Sign up",
        });
        return;
      }

      if (!isLogin && response.status === 409) {
        setStatus({
          kind: "error",
          message: "Username taken:",
          linkHref: "/login",
          linkLabel: "Login",
        });
        return;
      }

      setStatus({
        kind: "error",
        message: payload?.error?.message ?? "Authentication failed.",
      });
    } catch {
      setStatus({
        kind: "error",
        message: "Network error. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center px-4">
      <h1 className="mt-[10vh] text-center text-5xl font-semibold text-[var(--third-color)] md:text-6xl">
        {heading}
      </h1>

      <form
        onSubmit={handleSubmit}
        className="mt-12 flex w-full max-w-md flex-col items-center"
        noValidate
      >
        <input
          id={inputId}
          name="username"
          type="text"
          autoComplete="username"
          placeholder="Press 'Enter' when done"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          disabled={submitting}
          className="tb-input h-12 w-full px-1 text-lg"
        />
        <label htmlFor={inputId} className="mt-1 w-full text-left text-sm">
          Name
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="tb-btn-primary mt-6 w-full rounded-[20px] py-2.5 text-base font-medium"
        >
          {submitting ? "Please wait..." : buttonLabel}
        </button>

        <div id="status-msg" className="min-h-6 w-full text-center">
          {status ? (
            <StatusMessage
              kind={status.kind}
              message={status.message}
              linkHref={status.linkHref}
              linkLabel={status.linkLabel}
            />
          ) : null}
        </div>
      </form>
    </main>
  );
}
