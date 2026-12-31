"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signupCredentialsSchema } from "@/contracts/auth";
import { authClient } from "@/infrastructure/auth/auth-client";
import { StatusMessage } from "./StatusMessage";

interface FormStatus {
  kind: "error" | "success";
  message: string;
  linkHref?: string;
  linkLabel?: string;
}

export function SignupForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<FormStatus | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus(null);

    const parsed = signupCredentialsSchema.safeParse({
      username,
      email,
      password,
    });
    if (!parsed.success) {
      setStatus({
        kind: "error",
        message: parsed.error.issues[0]?.message ?? "Invalid registration input.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const result = await authClient.signUp.email({
        name: parsed.data.username,
        username: parsed.data.username,
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (!result.error) {
        setStatus({ kind: "success", message: "Success!" });
        router.push("/dashboard");
        router.refresh();
        return;
      }

      const code = result.error.code ?? "";
      const message = result.error.message ?? "Registration failed.";
      const isDuplicate =
        /taken|already|exist/i.test(message) ||
        /TAKEN|EXISTS/i.test(code);

      if (result.error.status === 429) {
        setStatus({
          kind: "error",
          message: "Too many sign-up attempts. Please wait and try again.",
        });
        return;
      }

      setStatus({
        kind: "error",
        message: isDuplicate ? "Username or email already taken:" : message,
        ...(isDuplicate ? { linkHref: "/login", linkLabel: "Login" } : {}),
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
        Sign Up!
      </h1>

      <form
        onSubmit={handleSubmit}
        className="mt-10 flex w-full max-w-md flex-col gap-5"
        noValidate
      >
        <div>
          <label
            htmlFor="signup-username"
            className="block text-sm font-medium text-[var(--second-color)]"
          >
            Username
          </label>
          <input
            id="signup-username"
            name="username"
            type="text"
            autoComplete="username"
            placeholder="Letters, numbers, and underscores"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            disabled={submitting}
            className="tb-input mt-1 h-11 w-full px-1 text-base"
          />
        </div>

        <div>
          <label
            htmlFor="signup-email"
            className="block text-sm font-medium text-[var(--second-color)]"
          >
            Email
          </label>
          <input
            id="signup-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={submitting}
            className="tb-input mt-1 h-11 w-full px-1 text-base"
          />
        </div>

        <div>
          <label
            htmlFor="signup-password"
            className="block text-sm font-medium text-[var(--second-color)]"
          >
            Password
          </label>
          <input
            id="signup-password"
            name="password"
            type="password"
            autoComplete="new-password"
            placeholder="At least 12 characters"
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
          {submitting ? "Creating account..." : "Sign Up"}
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
          Already have an account?{" "}
          <Link href="/login" className="underline font-semibold">
            Log In
          </Link>
        </p>
      </form>
    </main>
  );
}
