"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { TriangleAlert } from "lucide-react";
import { ApiError, loginAdmin } from "@/lib/api";
import { getToken, setToken } from "@/lib/auth";
import AuroraLayer from "@/components/layout/AuroraLayer";
import { BrandMark } from "@/components/ui/BrandMark";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormFields";
import { GlassCard } from "@/components/ui/Glass";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    router.prefetch("/dashboard");
    if (getToken()) {
      router.replace("/dashboard");
    }
  }, [router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("Enter your email and password.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const response = await loginAdmin(trimmedEmail, password);
      setToken(response.token);
      router.replace("/dashboard");
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Unable to sign in. Please try again.",
      );
      setSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <AuroraLayer lower opacity={0.4} />

      <GlassCard
        variant="elevated"
        padding="none"
        rise
        className="login-card"
      >
        <section className="login-visual" aria-label="Lead Capture Engine">
          <Image
            src="/images/login-campus.jpg"
            alt="Students together on a university campus"
            fill
            priority
            sizes="(max-width: 767px) 100vw, 52vw"
            className="login-visual-image"
          />
          <div className="login-visual-shade" aria-hidden="true" />
          <div className="login-visual-content">
            <div className="login-visual-brand">
              <BrandMark size={22} />
              <div>
                <p className="eyebrow">LEAD CAPTURE ENGINE</p>
                <p className="login-visual-subtitle">Admissions workspace</p>
              </div>
            </div>
            <div className="login-visual-copy">
              <p>Monitor live arrivals and manage your event campaigns.</p>
            </div>
          </div>
        </section>

        <section className="login-form-panel" aria-labelledby="login-title">
          <div className="login-form-inner">
            <p className="eyebrow">ADMIN ACCESS</p>
            <h1 id="login-title" className="page-title login-title">
              Sign in
            </h1>
            <p className="login-form-intro">
              Enter your administrator details to continue.
            </p>

            <form className="login-form" onSubmit={handleSubmit} noValidate>
              <Input
                id="login-email"
                name="email"
                type="email"
                label="Email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (error) setError(null);
                }}
                placeholder="you@organisation.com"
                autoComplete="username"
                autoFocus
                disabled={submitting}
                aria-invalid={error ? "true" : "false"}
                aria-describedby={error ? "login-error" : undefined}
                required
              />

              <Input
                id="login-password"
                name="password"
                type="password"
                label="Password"
                fieldClassName="mt-4"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (error) setError(null);
                }}
                placeholder="Enter your password"
                autoComplete="current-password"
                disabled={submitting}
                aria-invalid={error ? "true" : "false"}
                aria-describedby={error ? "login-error" : undefined}
                required
              />

              {error ? (
                <div
                  id="login-error"
                  role="alert"
                  className="glass error-card mt-4 flex items-start gap-2.5 px-3.5 py-3 text-[13px] leading-[19px] font-medium text-[var(--text)]"
                >
                  <TriangleAlert
                    size={16}
                    strokeWidth={2}
                    className="mt-0.5 shrink-0 text-[#ff9aae]"
                    aria-hidden="true"
                  />
                  <span className="min-w-0 break-words">{error}</span>
                </div>
              ) : null}

              <Button
                type="submit"
                fullWidth
                className="login-submit"
                loading={submitting}
              >
                {submitting ? "Signing in…" : "Sign in"}
              </Button>
            </form>
          </div>
        </section>
      </GlassCard>
    </main>
  );
}
