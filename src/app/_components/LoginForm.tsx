"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { loginCredentialsSchema } from "@/contracts/auth";
import { authClient } from "@/infrastructure/auth/auth-client";
import { StatusMessage } from "./StatusMessage";

interface FormStatus {
  kind: "error" | "success";
  message: string;
  linkHref?: string;
  linkLabel?: string;
}

export function LoginForm() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<FormStatus | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus(null);

    const parsed = loginCredentialsSchema.safeParse({ identifier, password });
    if (!parsed.success) {
      setStatus({
        kind: "error",
        message: parsed.error.issues[0]?.message ?? "Please enter your credentials.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const isEmail = parsed.data.identifier.includes("@");
      const result = isEmail
        ? await authClient.signIn.email({
            email: parsed.data.identifier.toLowerCase(),
            password: parsed.data.password,
          })
        : await authClient.signIn.username({
            username: parsed.data.identifier,
            password: parsed.data.password,
          });

      if (!result.error) {
        setStatus({ kind: "success", message: "Success!" });
        router.push("/dashboard");
        router.refresh();
        return;
      }

      if (result.error.status === 429) {
        setStatus({
          kind: "error",
          message: "Too many sign-in attempts. Please wait and try again.",
        });
        return;
      }

      setStatus({
        kind: "error",
        message: "Invalid username/email or password.",
        linkHref: "/signup",
        linkLabel: "Sign up",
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
    <main className="flex min-h-screen flex-col items-center px-4 pb-12">
      <h1 className="mt-[8vh] text-center text-5xl font-semibold text-[var(--third-color)] md:text-6xl">
        Log In
      </h1>

      <form
        onSubmit={handleSubmit}
        className="mt-10 flex w-full max-w-md flex-col gap-5"
        noValidate
      >
        <div>
          <label
            htmlFor="login-identifier"
            className="block text-sm font-medium text-[var(--second-color)]"
          >
            Username or Email
          </label>
          <input
            id="login-identifier"
            name="identifier"
            type="text"
            autoComplete="username"
            placeholder="Username or email"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            disabled={submitting}
            className="tb-input mt-1 h-11 w-full px-1 text-base"
          />
        </div>

        <div>
          <label
            htmlFor="login-password"
            className="block text-sm font-medium text-[var(--second-color)]"
          >
            Password
          </label>
          <input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            placeholder="Your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={submitting}
            className="tb-input mt-1 h-11 w-full px-1 text-base"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="tb-btn-primary mt-2 w-full rounded-[20px] py-2.5 text-base font-medium"
        >
          {submitting ? "Signing in..." : "Log In"}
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

        <p className="text-center text-sm text-[var(--second-color)]">
          Need an account?{" "}
          <Link href="/signup" className="underline font-semibold">
            Sign Up
          </Link>
        </p>
      </form>
    </main>
  );
}
